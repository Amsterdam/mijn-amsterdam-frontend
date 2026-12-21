import { createPublicKey, X509Certificate } from 'node:crypto';

import type { NextFunction, Request, Response } from 'express';
import { decodeProtectedHeader, jwtVerify } from 'jose';
import jwksClient from 'jwks-rsa';
import uid from 'uid-safe';

import { OTAP_ENV } from '../../universal/config/env.ts';
import { apiSuccessResult } from '../../universal/helpers/api.ts';
import {
  destroySession,
  getAuth,
  hasSessionCookie,
  isRequestAuthenticated,
} from '../auth/auth-helpers.ts';
import type { AuthenticatedRequest } from '../auth/auth-types.ts';
import { RELEASE_VERSION } from '../config/app.ts';
import { getFromEnv } from '../helpers/env.ts';
import { logger } from '../logging.ts';
import { IS_DB_ENABLED } from '../services/db/config.ts';
import { captureException } from '../services/monitoring.ts';
import {
  type ResponseAuthenticated,
  sendServiceUnavailable,
  sendUnauthorized,
} from './route-helpers.ts';

const gitSHA = getFromEnv('MA_GIT_SHA', false) ?? -1;
const BFF_INTEGRATIONS_CERTIFICATES_ALLOWED_DER =
  getFromEnv('BFF_INTEGRATIONS_PUBLIC_CERTS_ALLOWED')?.split(',')
      .map((certificate) => certificate.trim())
      .filter(Boolean).map((certificate) =>
      getCertificateDer(Buffer.from(certificate, 'base64').toString('utf8'))) || [];

export function healthStatusHandler(_req: Request, res: Response) {
  return res.json({
    status: 'OK',
    otapEnv: OTAP_ENV,
    release: RELEASE_VERSION,
    gitSha: gitSHA,
    gitShaUrl: `https://github.com/Amsterdam/mijn-amsterdam-frontend/commit/${gitSHA}`,
    buildId: process.env.MA_BUILD_ID ?? 'unknown',
    instanceId: process.env.WEBSITE_INSTANCE_ID ?? 'unknown',
  });
}

export async function handleIsAuthenticated(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authProfileAndToken = getAuth(req);
  if (hasSessionCookie(req) && authProfileAndToken) {
    // Assigns locals for use in later route handlers.
    // We cast to ResponseAuthenticated here, as we know authProfileAndToken exists.
    const resAuthenticated = res as ResponseAuthenticated;
    resAuthenticated.locals.authProfileAndToken = authProfileAndToken;
    resAuthenticated.locals.userID = authProfileAndToken.profile.id;
    return next();
  }
  return sendUnauthorized(res);
}

export function verifyAuthenticated(
  authMethod: AuthMethod,
  profileType: ProfileType
) {
  return async (req: AuthenticatedRequest, res: Response) => {
    if (await isRequestAuthenticated(req, authMethod)) {
      const auth = getAuth(req);
      if (auth) {
        return res.send(
          apiSuccessResult({
            isAuthenticated: true,
            profileType,
            authMethod,
            expiresAtMilliseconds: auth.expiresAtMilliseconds,
          })
        );
      }
    }
    destroySession(req, res);
    return sendUnauthorized(res);
  };
}

export function apiKeyVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const apiKey = req.headers['x-api-key'] as string | undefined;

  const externalKeys: Array<string | undefined> = [
    getFromEnv('BFF_EXTERNAL_CONSUMER_API_KEY_1'),
    getFromEnv('BFF_EXTERNAL_CONSUMER_API_KEY_2'),
  ];

  if (!externalKeys.every(Boolean)) {
    return sendServiceUnavailable(res, 'API key is not configured');
  }

  if (!apiKey || !externalKeys.includes(apiKey)) {
    return sendUnauthorized(res, 'Api key is invalid');
  }

  return next();
}

function getCertificateDer(pem: string): Buffer {
  const [, certificate] =
    pem
      .trim()
      .match(
        /^-----BEGIN CERTIFICATE-----([A-Za-z0-9+/=\s]+)-----END CERTIFICATE-----$/
      ) ?? [];
  if (!certificate) {
    throw new Error('Expected a PEM certificate');
  }

  // Forwarded PEM headers can have their line breaks removed or replaced by whitespace.
  const normalizedPem = `-----BEGIN CERTIFICATE-----\n${certificate.replace(/\s/g, '')}\n-----END CERTIFICATE-----`;
  return new X509Certificate(normalizedPem).raw;
}

export function integrationsClientCertificateVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const reqCertificate_ = req.headers['x-client-certificate'];
  if (!reqCertificate_ || typeof reqCertificate_ !== 'string') {
    return sendUnauthorized(res, 'Client certificate is missing');
  }

  let reqCertificate: Buffer;
  try {
    reqCertificate = getCertificateDer(reqCertificate_);
  } catch {
    return sendUnauthorized(res, 'Client certificate is invalid');
  }

  const reqCertificateMatchesAllowed = BFF_INTEGRATIONS_CERTIFICATES_ALLOWED_DER.some(
    (certificate) => certificate.equals(reqCertificate)
  );
  if (!reqCertificateMatchesAllowed) {
    return sendUnauthorized(res, 'Client certificate is invalid');
  }

  return next();
}

export function enableUToMamsApiKeyVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const apiKey = req.headers['x-api-key'];
  const expectedApiKey = getFromEnv('BFF_ENABLEU_INCOMING_API_KEY');

  if (!expectedApiKey) {
    return sendServiceUnavailable(res, 'API key is not configured');
  }

  if (typeof apiKey !== 'string' || apiKey !== expectedApiKey) {
    return sendUnauthorized(res, 'Api key is invalid');
  }

  return next();
}

export function OAuthVerificationHandler(role?: string) {
  return async function OAuthVerificationHandler(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    const authHeader = req.headers?.authorization;
    if (!authHeader) {
      return sendUnauthorized(res, 'Missing Authorization header');
    }
    if (!authHeader.toLowerCase().startsWith('bearer ')) {
      return sendUnauthorized(res, 'Malformed Authorization header');
    }
    const token = authHeader.split(' ')[1]; // Removes bearer/Bearer prefix
    const tenantId = getFromEnv('BFF_OAUTH_TENANT');
    const audience = getFromEnv('BFF_OAUTH_MIJNADAM_CLIENT_ID');

    if (!token || !tenantId || !audience) {
      const missing: string[] = [];
      if (!token) {
        missing.push('token missing from auth header');
      }
      if (!tenantId) {
        missing.push('tenantId missing in env');
      }
      if (!audience) {
        missing.push('audience missing in env');
      }
      return sendServiceUnavailable(
        res,
        `OAuth configuration incomplete - ${missing.join('; ')}`
      );
    }
    const issuer = `https://sts.windows.net/${tenantId}`;
    const client = jwksClient({
      jwksUri: `${issuer}/discovery/keys`,
    });

    const getSigningKey = async (kid: string): Promise<string> => {
      return new Promise((resolve, reject) => {
        client.getSigningKey(kid, (err, key) => {
          if (err || !key) {
            return reject(err || new Error('Signing key not found'));
          }
          resolve(key.getPublicKey());
        });
      });
    };

    try {
      const { kid } = decodeProtectedHeader(token);
      if (!kid) {
        throw new Error('No kid found in token header');
      }

      const signingKey = await getSigningKey(kid);
      const publicKey = createPublicKey(signingKey);

      const { payload } = await jwtVerify<{ roles?: string[] }>(
        token,
        publicKey,
        {
          audience,
          issuer: `${issuer}/`,
          algorithms: ['RS256'],
        }
      );

      if (role && !payload.roles?.includes?.(role)) {
        return sendUnauthorized(
          res,
          `Unauthorized`,
          `Required role '${role}' not present in token`
        );
      }

      return next();
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      captureException(error);
      return sendUnauthorized(
        res,
        `Unauthorized`,
        `OAuth token verification error: ${error.message}`
      );
    }
  };
}

export function nocache(_req: Request, res: Response, next: NextFunction) {
  res.header('Cache-Control', 'private, no-cache, no-store, must-revalidate');
  res.header('Expires', '-1');
  res.header('Pragma', 'no-cache');
  next();
}

export function requestID(_req: Request, res: Response, next: NextFunction) {
  const REQUEST_ID_BYTE_LENGTH = 18;
  res.locals.requestID = uid.sync(REQUEST_ID_BYTE_LENGTH);
  next();
}

export function handleIsDBEnabled(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  if (!IS_DB_ENABLED) {
    return sendServiceUnavailable(res, 'Database is disabled');
  }
  return next();
}
