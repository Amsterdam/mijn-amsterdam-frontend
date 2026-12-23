import { promisify } from 'node:util';

import type { Request, Response } from 'express';
import * as jose from 'jose';
import type { ParsedQs } from 'qs';

import { ZAAK_STATUS_ROUTE } from '../../client/apps/bob/pages/ZaakStatus/ZaakStatus-config.ts';
import { FeatureToggle } from '../../universal/config/feature-toggles.ts';
import { PROFILE_TYPES } from '../../universal/types/App.types.ts';
import { ONE_SECOND_MS } from '../config/app.ts';
import { logger } from '../logging.ts';
import { generateMaFrontendUrl } from '../routing/route-helpers.ts';
import { captureException } from '../services/monitoring.ts';
import { getReturnToUrl } from './auth-after-redirect-returnto.ts';
import {
  OIDC_SESSION_COOKIE_NAME,
  OIDC_TOKEN_ID_ATTRIBUTE,
  oidcSessionStore,
} from './auth-config.ts';
import type {
  AuthenticatedRequest,
  AuthProfile,
  AuthProfileAndToken,
  MaSession,
  TokenData,
} from './auth-types.ts';

export function getZaakStatusQueryParams(
  queryParams?: ParsedQs
): `?${string}` | string {
  const params =
    queryParams?.id && queryParams?.thema
      ? `?id=${queryParams.id}&thema=${queryParams.thema}${queryParams.payment ? '&payment=true' : ''}`
      : '';
  return params;
}
export function getReturnToUrlZaakStatus(queryParams?: ParsedQs) {
  const params = getZaakStatusQueryParams(queryParams);
  const redirectUrl = generateMaFrontendUrl(`${ZAAK_STATUS_ROUTE}${params}`);
  return redirectUrl;
}

// https://www.kvk.nl/over-het-handelsregister/vestigingsnummer/
const VESTIGINGSNUMMER_PATTERN = /^\d{12}$/;

function getEHerkenningVestigingRestriction(tokenData: TokenData) {
  const restriction =
    tokenData['urn:etoegang:1.9:ServiceRestriction:Vestigingsnr'];
  if (restriction == null) {
    return {};
  }
  if (
    typeof restriction !== 'string' ||
    !VESTIGINGSNUMMER_PATTERN.test(restriction)
  ) {
    throw new Error('Invalid eHerkenning vestiging restriction');
  }
  return { vestigingsnummer: restriction };
}

export function getAuthProfile(
  maSession: MaSession,
  tokenData: TokenData
): AuthProfile {
  const idAttr = OIDC_TOKEN_ID_ATTRIBUTE[maSession.authMethod](tokenData);
  const profile = {
    id: String(tokenData[idAttr]),
    sid: maSession.sid,
  };

  if (maSession.authMethod === 'eherkenning') {
    return {
      ...profile,
      authMethod: maSession.authMethod,
      profileType: maSession.profileType,
      ...getEHerkenningVestigingRestriction(tokenData),
    };
  }

  return {
    ...profile,
    authMethod: maSession.authMethod,
    profileType: maSession.profileType,
  };
}

function getSessionData(req: Request): MaSession | null {
  const reqWithSession = req as Request &
    Record<typeof OIDC_SESSION_COOKIE_NAME, MaSession>;
  return reqWithSession?.[OIDC_SESSION_COOKIE_NAME] ?? null;
}

export function getAuth(req: Request): AuthProfileAndToken | null {
  const tokenData = (req.oidc?.user as TokenData | null) ?? null;
  const accessTokenData = req.oidc?.accessToken;
  const accessToken = accessTokenData?.access_token ?? '';
  const maSession = getSessionData(req);
  const accessTokenExpiresInSeconds = accessTokenData?.expires_in;

  const expiresAtMilliseconds = accessTokenExpiresInSeconds
    ? // Take Access token expiry time if available
      Date.now() + accessTokenExpiresInSeconds * ONE_SECOND_MS
    : 0;

  if (
    !maSession?.authMethod ||
    !tokenData ||
    !(maSession.authMethod in OIDC_TOKEN_ID_ATTRIBUTE)
  ) {
    return null;
  }

  const profile = getAuthProfile(maSession, tokenData);

  return {
    token: accessToken,
    profile,
    expiresAtMilliseconds,
  };
}

export async function getSessionExpiresAt(sessionToken: string) {
  const session = await promisify(oidcSessionStore.get.bind(oidcSessionStore))(
    sessionToken
  );
  return session ? session.header.exp * ONE_SECOND_MS : null;
}

export function isSessionCookieName(cookieName: string) {
  return cookieName === OIDC_SESSION_COOKIE_NAME;
}

export function hasSessionCookie(req: Request) {
  return Object.keys(req.cookies).some((cookieName) =>
    isSessionCookieName(cookieName)
  );
}

export async function isRequestAuthenticated(
  req: Request,
  authMethod: AuthMethod
) {
  try {
    if (req.oidc.isAuthenticated()) {
      const auth = getAuth(req);
      if (auth) {
        return auth.profile.authMethod === authMethod;
      }
    }
  } catch (error) {
    logger.error(error);
    captureException(error);
  }
  return false;
}

export function decodeToken<T extends Record<string, string>>(
  jwtToken: string
): T {
  return jose.decodeJwt(jwtToken) as unknown as T;
}

export function destroySession(req: AuthenticatedRequest, res: Response) {
  req[OIDC_SESSION_COOKIE_NAME] = undefined;
  res.clearCookie(OIDC_SESSION_COOKIE_NAME, {
    path: '/',
    secure: true,
    sameSite: 'lax',
    httpOnly: true,
  });
}

export function createLogoutHandler(
  postLogoutRedirectUrl: string,
  doIDPLogout: boolean = true
) {
  return async (req: AuthenticatedRequest, res: Response) => {
    const returnTo = getReturnToUrl(req.query, postLogoutRedirectUrl);
    const auth = getAuth(req);

    if (
      doIDPLogout &&
      auth?.token &&
      req.oidc.accessToken?.isExpired?.() === false
    ) {
      return res.oidc.logout({
        returnTo,
        logoutParams: {
          id_token_hint: !FeatureToggle.oidcLogoutHintActive
            ? auth.token
            : null,
          logout_hint: FeatureToggle.oidcLogoutHintActive
            ? req[OIDC_SESSION_COOKIE_NAME]?.TMASessionID
            : null,
        },
      });
    }

    if (hasSessionCookie(req)) {
      destroySession(req, res);
    }

    return res.redirect(returnTo);
  };
}

export function isValidProfileType(profileType: unknown) {
  return PROFILE_TYPES.includes(profileType as ProfileType);
}
