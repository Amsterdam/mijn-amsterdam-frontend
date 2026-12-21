import { createPrivateKey, X509Certificate } from 'node:crypto';

import { SignJWT } from 'jose';
import nock from 'nock';

import { HttpStatusCode } from '../../client/hooks/api/useBffApi.ts';
import {
  getAuthProfileAndToken,
  getReqMockWithOidc,
  RequestMock,
  ResponseMock,
} from '../../testing/utils.ts';
import { OIDC_SESSION_COOKIE_NAME } from '../auth/auth-config.ts';
import {
  enableUToMamsApiKeyVerificationHandler,
  handleIsAuthenticated,
  healthStatusHandler,
  integrationsClientCertificateVerificationHandler,
  OAuthVerificationHandler,
  requestID,
} from './route-handlers.ts';
import { getAllowedIntegrationCertificates } from './route-handlers-config.ts';

vi.mock('./route-handlers-config.ts');

// Dummy private key only used for testing - can not be smaller
// To generate: openssl genrsa -out private.pem 2048
const dummyPrivateKey = `
-----BEGIN PRIVATE KEY-----
MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDyHYGIAxyz/mbp
57crK6R543u+bCm3D8xPT/CEJHJtpI7T+SmbHn37SbQH8Q6Ac9sZS8vytpqWVPrI
3h4bdIsaexfzbDdrBphRhP7do/hTYV8G/0bdVM+NPaX+tSBQIAKzBZqtxMzzCPDU
KqpHPtpGB+PAhjfU5iqTj7HwwSBlsjFZcjDVQfR6cytKmsIn8kkL/NjOAc1DEhgl
JPz2pdw23WLJTpKPm/zVXzPacXbzWmzWx5kCqy6aBxS60YYDIgAgESUTg7uE22sV
3VQSgG79ocDD2V7Flf6BY/28uhHCaUWKK9C45OhhET+ykJc7KCegMGo/hK5FEVEV
Krz+TJ61AgMBAAECggEAEs+DjZFuVLaugLxJwR8kKXso1U/agthFn6DelymswUOA
fEwWtTBOiew9QkOyhHzb2DCJISuaQZVLIbmOHcR1fUJ0hytQd+58fZLnaUlwxOuj
AixpsU8CTB8uyyX/43HFO+ryzE7mvHgkm9tPvPbPZxL8WSwkYNRcGPhYUxPyJCxo
EViiHfZ6DI1EWwPSJK0OUJFMvsGDl3Eg1dxDok1/wa2PGcJf3SMgiuFVgO3p5RQv
MsDUQSx5Dq/wlzFRPw0ntQ1EXIWGwKoRW+4rB4dNgvpG+PJwp8+K8KB8fKthAsyH
zlF2BYZjMfLInn1CAZDFNmeBI3pm7wbICAW4EF7g8QKBgQD/9JjH5ssN8wt9qDZ1
nhuKbvRfLmviEr6kFnyYIufMMUFMskZMw9lsQiXgSjDVn0IkfeA5p6PgbMVcawEs
D3H52Ug2UZe3fAXINepGv5JwfJ7jG61NuLFjz96XsO8Mhhve47h4AEe7baZ0uI33
mFKC9YDNdUJ8IjcNXxNpJtvp5QKBgQDyKErmgc9tBQHYlQv9x25k7/wt2j8PQKFE
0nu5AC5UPU0ckoPPhIri1Bz2llpOPtYKbwyz/CGNF0Xndx90EKb/0Wnf/8gHSv78
/A2ZvSYtWTCFLrtAYvIEB1X0xpsCT35g43LjufA10gvtt5ZgZV57/wC7n6JEkP/k
7FC2/yZUkQKBgQChaS2j+r6YqGnZr2fQmomBrmD7WTn9kpaYwfmGs5R8J5+nb1F3
/ZYyeDCMlhzfypQakSsDEN3+nHmFw5E0qPTWfBjW8HN96X9399ArF4qQ13YXgI+0
0MFFUYRtIs5NlpEi6XaebobOAuMS/oPA3VVDcvDsIINx5t3S199U04WhpQKBgQCv
OCKCSjmJ/A6K5cZIek7R8Kh7kSkB41UN1HO7uHrNb5Hlc8q2lIRefvb6Im7zoRoF
cLczYOPyEH3/bz2uIQKFpsTCVXUqecSpz8QTkz8Vnyyxoc/SVgYijiBPPooZEOY0
Oz/9saQzfWouNyIzXAYTGMAyAt9KV9UhkzEQSO02UQKBgGQ9lQXMWlzr4Z9q4d6j
JNXV99hEO7/b2TmZeT3FXHI+WuSVSvrIH1TmLBrAAwyz74kpXzk16dVgWQPGa0f5
/bsImhyoFAStKXnjnJoO/ElrUq57vLAD1tYvge0D41WgQgprfSU965CB0rquJl0A
lAPKRoEPqQMWs8QgzHSDhxu7
-----END PRIVATE KEY-----
`;
// These values can be generated from privateKey:
// openssl rsa -in private.pem -pubout -out public.pem
// node -p "require('crypto').createPublicKey(require('fs').readFileSync('public.pem')).export({format:'jwk'})"
const DEFAULT_KEY_ID = 'test_key_id';
const oauthKeysResponse = {
  keys: [
    {
      kid: DEFAULT_KEY_ID,
      kty: 'RSA',
      n: '8h2BiAMcs_5m6ee3KyukeeN7vmwptw_MT0_whCRybaSO0_kpmx59-0m0B_EOgHPbGUvL8raallT6yN4eG3SLGnsX82w3awaYUYT-3aP4U2FfBv9G3VTPjT2l_rUgUCACswWarcTM8wjw1CqqRz7aRgfjwIY31OYqk4-x8MEgZbIxWXIw1UH0enMrSprCJ_JJC_zYzgHNQxIYJST89qXcNt1iyU6Sj5v81V8z2nF281ps1seZAqsumgcUutGGAyIAIBElE4O7hNtrFd1UEoBu_aHAw9lexZX-gWP9vLoRwmlFiivQuOToYRE_spCXOygnoDBqP4SuRRFRFSq8_kyetQ',
      e: 'AQAB',
    },
  ],
};

function tamperJwtSignature(token: string): string {
  const [header, payload, signature] = token.split('.');
  const replacementChar = signature.endsWith('a') ? 'b' : 'a';
  return `${header}.${payload}.${signature.slice(0, -1)}${replacementChar}`;
}

const privateKey = createPrivateKey(dummyPrivateKey);

type SignTokenOptions = {
  issuer?: string;
  audience?: string;
  algorithm?: string;
  keyid?: string;
};

async function signToken(
  payload: Record<string, unknown>,
  options: SignTokenOptions
): Promise<string> {
  const signer = new SignJWT(payload)
    .setProtectedHeader({
      alg: options.algorithm ?? 'RS256',
      kid: options.keyid,
    })
    .setIssuer(options.issuer ?? 'https://sts.windows.net/test_tenant/')
    .setAudience(options.audience ?? 'test_audience');

  return signer.sign(privateKey);
}

describe('routing.route-handlers', () => {
  const resMock = ResponseMock.new();

  test('healthStatusHandler returns service and build status', () => {
    const resMock = ResponseMock.new();
    resMock.json = vi.fn().mockReturnThis();
    healthStatusHandler(RequestMock.new().get(), resMock);

    expect(resMock.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'OK',
        otapEnv: expect.any(String),
        release: expect.any(String),
        gitSha: expect.anything(),
        gitShaUrl: expect.stringContaining('/commit/'),
        buildId: expect.any(String),
        instanceId: expect.any(String),
      })
    );
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('enableUToMamsApiKeyVerificationHandler', () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });
    test('accepts the configured EnableU-to-MAMS API key', () => {
      const reqMock = RequestMock.new().get();
      reqMock.headers = {
        ...reqMock.headers,
        'x-api-key': process.env.BFF_ENABLEU_INCOMING_API_KEY,
      };
      const resMock = ResponseMock.new();
      const nextMock = vi.fn();

      enableUToMamsApiKeyVerificationHandler(reqMock, resMock, nextMock);

      expect(nextMock).toHaveBeenCalledOnce();
    });

    test.each([undefined, 'invalid-key'])(
      'rejects a missing or invalid API key',
      (apiKey) => {
        const reqMock = RequestMock.new().get();
        reqMock.headers = {
          ...reqMock.headers,
          'x-api-key': apiKey,
        };
        const resMock = ResponseMock.new();
        const nextMock = vi.fn();

        enableUToMamsApiKeyVerificationHandler(reqMock, resMock, nextMock);

        expect(nextMock).not.toHaveBeenCalled();
        expect(resMock.status).toHaveBeenCalledWith(
          HttpStatusCode.Unauthorized
        );
      }
    );

    test('fails closed when the API key is not configured', () => {
      const configuredApiKey = process.env.BFF_ENABLEU_INCOMING_API_KEY;
      delete process.env.BFF_ENABLEU_INCOMING_API_KEY;

      try {
        const reqMock = RequestMock.new().get();
        reqMock.headers = {
          ...reqMock.headers,
          'x-api-key': 'provided-key',
        };
        const resMock = ResponseMock.new();
        const nextMock = vi.fn();

        enableUToMamsApiKeyVerificationHandler(reqMock, resMock, nextMock);

        expect(nextMock).not.toHaveBeenCalled();
        expect(resMock.send).toHaveBeenCalledWith(
          expect.objectContaining({ code: 503 })
        );
      } finally {
        if (configuredApiKey) {
          process.env.BFF_ENABLEU_INCOMING_API_KEY = configuredApiKey;
        }
      }
    });
  });

  describe('integrationsClientCertificateVerificationHandler', () => {
    const certificate = `-----BEGIN CERTIFICATE-----
MIIBmTCCAT+gAwIBAgIUYtZxezF8y/OWlew5/lNKIu9U/28wCgYIKoZIzj0EAwIw
IjEgMB4GA1UEAwwXaW50ZWdyYXRpb24tY2xpZW50LXRlc3QwHhcNMjYxMjIxMDgx
OTM3WhcNMzYxMjE4MDgxOTM3WjAiMSAwHgYDVQQDDBdpbnRlZ3JhdGlvbi1jbGll
bnQtdGVzdDBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABDxRcw4XX2rtieVochlA
hPeirVLZ6WVS7m3ZG0tIfuSt/Wtjg09jOal1MXKCaEbApQlktt+8r3OAgSwD/HVb
3YujUzBRMB0GA1UdDgQWBBRiGycBTsW5t5QK67lu6jlPcIqavDAfBgNVHSMEGDAW
gBRiGycBTsW5t5QK67lu6jlPcIqavDAPBgNVHRMBAf8EBTADAQH/MAoGCCqGSM49
BAMCA0gAMEUCIDNvjLmK9SeTDIoe2xcfEFqKg3Glo2/OEkhGGDRyUTReAiEAr2g5
8G/j8a32MSbgFdepS4Eq9uKkLuGtKVlEX5mE+PI=
-----END CERTIFICATE-----`;
    const otherCertificate = `-----BEGIN CERTIFICATE-----
MIIBpTCCAUugAwIBAgIUMvLumZREAhkkg9+LV2Vt68U/3+UwCgYIKoZIzj0EAwIw
KDEmMCQGA1UEAwwdb3RoZXItaW50ZWdyYXRpb24tY2xpZW50LXRlc3QwHhcNMjYx
MjIxMDgxOTM2WhcNMzYxMjE4MDgxOTM2WjAoMSYwJAYDVQQDDB1vdGhlci1pbnRl
Z3JhdGlvbi1jbGllbnQtdGVzdDBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABFye
phOBhMt0V7Ge/yNL3/nDe9lBAhnn62gCJSO0FJO880l5HYz9GxrF1RhRNC89dZ9X
Rek7JE6R5mNjMCwIA2+jUzBRMB0GA1UdDgQWBBQ4ES3yuv4wwP7G3Tb/2jzbNoPr
QzAfBgNVHSMEGDAWgBQ4ES3yuv4wwP7G3Tb/2jzbNoPrQzAPBgNVHRMBAf8EBTAD
AQH/MAoGCCqGSM49BAMCA0gAMEUCIQDykys+HXZVGlI6k7E8Li+RgoDWYYlQBwYb
mQim4P7kXwIgSmNpuXI7IkVeX0KINmmc2tTViUSwcIxKA10Pdicls0U=
-----END CERTIFICATE-----`;

    beforeEach(() => {
      vi.mocked(getAllowedIntegrationCertificates).mockReturnValue([
        new X509Certificate(certificate).raw,
      ]);
    });

    test.each([
      ['no allowed certificates', [], false],
      [
        'multiple allowed certificates',
        [
          new X509Certificate(otherCertificate).raw,
          new X509Certificate(certificate).raw,
        ],
        true,
      ],
    ] as const)(
      'handles %s',
      (_description, allowedCertificates, isAllowed) => {
        vi.mocked(getAllowedIntegrationCertificates).mockReturnValue(
          allowedCertificates
        );
        const reqMock = RequestMock.new().get();
        reqMock.headers = {
          ...reqMock.headers,
          'x-client-certificate': encodeURIComponent(certificate),
        };
        const resMock = ResponseMock.new();
        const nextMock = vi.fn();

        integrationsClientCertificateVerificationHandler(
          reqMock,
          resMock,
          nextMock
        );

        if (isAllowed) {
          expect(nextMock).toHaveBeenCalledOnce();
          expect(resMock.status).not.toHaveBeenCalled();
        } else {
          expect(nextMock).not.toHaveBeenCalled();
          expect(resMock.status).toHaveBeenCalledWith(401);
        }
      }
    );

    test.each([
      ['original PEM', certificate],
      ['URL-encoded PEM', encodeURIComponent(certificate)],
      ['CRLF line breaks', certificate.replace(/\n/g, '\r\n')],
      [
        'URL-encoded CRLF line breaks',
        encodeURIComponent(certificate.replace(/\n/g, '\r\n')),
      ],
    ])(
      'accepts the same DER certificate with %s',
      (_format, headerCertificate) => {
        const reqMock = RequestMock.new().get();
        reqMock.headers = {
          ...reqMock.headers,
          'x-client-certificate': headerCertificate,
        };
        const resMock = ResponseMock.new();
        const nextMock = vi.fn();

        integrationsClientCertificateVerificationHandler(
          reqMock,
          resMock,
          nextMock
        );

        expect(nextMock).toHaveBeenCalledOnce();
        expect(resMock.status).not.toHaveBeenCalled();
      }
    );

    test.each([
      undefined,
      '',
      ['duplicate-header', 'duplicate-header'],
      encodeURIComponent(otherCertificate),
    ])(
      'rejects a missing or unlisted client certificate (%j)',
      (headerCertificate) => {
        const reqMock = RequestMock.new().get();
        reqMock.headers = {
          ...reqMock.headers,
          'x-client-certificate': headerCertificate,
        };
        const resMock = ResponseMock.new();
        const nextMock = vi.fn();

        integrationsClientCertificateVerificationHandler(
          reqMock,
          resMock,
          nextMock
        );

        expect(nextMock).not.toHaveBeenCalled();
        expect(resMock.status).toHaveBeenCalledWith(401);
      }
    );

    test.each([
      'invalid-certificate',
      '-----BEGIN CERTIFICATE-----aW52YWxpZA==-----END CERTIFICATE-----',
      '%',
      encodeURIComponent(encodeURIComponent(certificate)),
      certificate.replace(/\n/g, ''),
    ])(
      'throws for a malformed client certificate (%j)',
      (headerCertificate) => {
        const reqMock = RequestMock.new().get();
        reqMock.headers = {
          ...reqMock.headers,
          'x-client-certificate': headerCertificate,
        };
        const resMock = ResponseMock.new();
        const nextMock = vi.fn();

        expect(() =>
          integrationsClientCertificateVerificationHandler(
            reqMock,
            resMock,
            nextMock
          )
        ).toThrow();

        expect(nextMock).not.toHaveBeenCalled();
        expect(resMock.status).not.toHaveBeenCalled();
      }
    );
  });

  describe('OAuthVerificationHandler', () => {
    const defaultTokenOptions = {
      algorithm: 'RS256',
      keyid: DEFAULT_KEY_ID,
      issuer: 'https://sts.windows.net/test_tenant/',
      audience: 'test_audience',
    } as const;
    const defaultRole = 'User';
    let defaultTokenSigned: string;
    beforeAll(async () => {
      vi.stubEnv('BFF_OAUTH_TENANT', 'test_tenant');
      vi.stubEnv('BFF_OAUTH_MIJNADAM_CLIENT_ID', defaultTokenOptions.audience);

      defaultTokenSigned = await signToken(
        { roles: [defaultRole] },
        {
          algorithm: defaultTokenOptions.algorithm,
          keyid: defaultTokenOptions.keyid,
          issuer: defaultTokenOptions.issuer,
          audience: defaultTokenOptions.audience,
        }
      );
    });

    beforeEach(() => {
      nock('https://sts.windows.net')
        .get('/test_tenant/discovery/keys')
        .times(1)
        .reply(200, oauthKeysResponse);
    });

    afterAll(() => {
      vi.unstubAllEnvs();
    });

    test('Correct token', async () => {
      const nextMock = vi.fn();
      const resMock = ResponseMock.new();
      const reqMock = RequestMock.new().get();

      reqMock.headers = {
        ...reqMock.headers,
        authorization: `Bearer ${defaultTokenSigned}`,
      };

      await OAuthVerificationHandler(defaultRole)(reqMock, resMock, nextMock);
      expect(nextMock).toHaveBeenCalled();
    });

    test.each([
      ['audience', 'invalid'],
      ['issuer', 'invalid'],
      ['algorithm', 'PS512'],
    ])(
      'Non matching %s returns unauthorized Token ongeldig of verlopen',
      async (propKey, propVal) => {
        const nextMock = vi.fn();
        const resMock = ResponseMock.new();
        const reqMock = RequestMock.new().get();

        const signOptions = {
          ...defaultTokenOptions,
          [propKey]: propVal,
        } as SignTokenOptions;
        const token = await signToken({ roles: [defaultRole] }, signOptions);

        reqMock.headers = {
          ...reqMock.headers,
          authorization: `Bearer ${token}`,
        };

        await OAuthVerificationHandler(defaultRole)(reqMock, resMock, nextMock);
        expect(resMock.send).toHaveBeenCalledWith({
          code: HttpStatusCode.Unauthorized,
          content: null,
          message: expect.stringContaining('Unauthorized'),
          status: 'ERROR',
        });
      }
    );

    test('Non matching role returns unauthorized', async () => {
      const nextMock = vi.fn();
      const resMock = ResponseMock.new();
      const reqMock = RequestMock.new().get();

      reqMock.headers = {
        ...reqMock.headers,
        authorization: `Bearer ${defaultTokenSigned}`,
      };

      await OAuthVerificationHandler('fake-role')(reqMock, resMock, nextMock);
      expect(resMock.send).toHaveBeenCalledWith({
        code: 401,
        content: null,
        message: expect.stringContaining('Unauthorized'),
        status: 'ERROR',
      });
    });

    test('No token returns unauthorized', async () => {
      const nextMock = vi.fn();
      const resMock = ResponseMock.new();
      const reqMock = RequestMock.new().get();
      await OAuthVerificationHandler(defaultRole)(reqMock, resMock, nextMock);
      expect(resMock.send).toHaveBeenCalledWith({
        code: 401,
        content: null,
        message: expect.stringContaining('Missing Authorization header'),
        status: 'ERROR',
      });
    });

    test('Invalid authorization header returns unauthorized', async () => {
      const nextMock = vi.fn();
      const resMock = ResponseMock.new();
      const reqMock = RequestMock.new().get();
      reqMock.headers = {
        ...reqMock.headers,
        authorization: `ApiKey 123`,
      };
      await OAuthVerificationHandler(defaultRole)(reqMock, resMock, nextMock);
      expect(resMock.send).toHaveBeenCalledWith({
        code: 401,
        content: null,
        message: expect.stringContaining('Malformed Authorization header'),
        status: 'ERROR',
      });
    });

    test('Unknown signing key id returns unauthorized', async () => {
      const nextMock = vi.fn();
      const resMock = ResponseMock.new();
      const reqMock = RequestMock.new().get();

      const tokenWithUnknownKid = await signToken(
        { roles: [defaultRole] },
        {
          ...defaultTokenOptions,
          keyid: 'unknown-key-id',
        }
      );

      reqMock.headers = {
        ...reqMock.headers,
        authorization: `Bearer ${tokenWithUnknownKid}`,
      };

      await OAuthVerificationHandler(defaultRole)(reqMock, resMock, nextMock);
      expect(resMock.send).toHaveBeenCalledWith({
        code: HttpStatusCode.Unauthorized,
        content: null,
        message: expect.stringContaining('Unauthorized'),
        status: 'ERROR',
      });
      expect(nextMock).not.toHaveBeenCalled();
    });

    test('Token with invalid signature returns unauthorized', async () => {
      const nextMock = vi.fn();
      const resMock = ResponseMock.new();
      const reqMock = RequestMock.new().get();

      const validToken = await signToken(
        { roles: [defaultRole] },
        defaultTokenOptions
      );
      const tamperedToken = tamperJwtSignature(validToken);

      reqMock.headers = {
        ...reqMock.headers,
        authorization: `Bearer ${tamperedToken}`,
      };

      await OAuthVerificationHandler(defaultRole)(reqMock, resMock, nextMock);
      expect(resMock.send).toHaveBeenCalledWith({
        code: HttpStatusCode.Unauthorized,
        content: null,
        message: expect.stringContaining('Unauthorized'),
        status: 'ERROR',
      });
      expect(nextMock).not.toHaveBeenCalled();
    });

    test('No role required accepts token without roles claim', async () => {
      const nextMock = vi.fn();
      const resMock = ResponseMock.new();
      const reqMock = RequestMock.new().get();

      const tokenWithoutRoles = await signToken({}, defaultTokenOptions);

      reqMock.headers = {
        ...reqMock.headers,
        authorization: `Bearer ${tokenWithoutRoles}`,
      };

      await OAuthVerificationHandler()(reqMock, resMock, nextMock);
      expect(nextMock).toHaveBeenCalled();
    });

    test('Missing audience env returns service unavailable', async () => {
      vi.stubEnv('BFF_OAUTH_MIJNADAM_CLIENT_ID', undefined);
      const nextMock = vi.fn();
      const resMock = ResponseMock.new();
      const reqMock = RequestMock.new().get();
      reqMock.headers = {
        ...reqMock.headers,
        authorization: `Bearer ${defaultTokenSigned}`,
      };

      await OAuthVerificationHandler(defaultRole)(reqMock, resMock, nextMock);

      expect(resMock.send).toHaveBeenCalledWith({
        code: 503,
        content: null,
        message: expect.stringContaining('Service Unavailable'),
        status: 'ERROR',
      });
      vi.stubEnv('BFF_OAUTH_MIJNADAM_CLIENT_ID', defaultTokenOptions.audience);
    });

    test('Missing BFF_OAUTH_TENANT env returns service unavailable', async () => {
      vi.stubEnv('BFF_OAUTH_TENANT', undefined);
      const nextMock = vi.fn();
      const resMock = ResponseMock.new();
      const reqMock = RequestMock.new().get();
      reqMock.headers = {
        ...reqMock.headers,
        authorization: `Bearer ${defaultTokenSigned}`,
      };
      await OAuthVerificationHandler(defaultRole)(reqMock, resMock, nextMock);
      expect(resMock.send).toHaveBeenCalledWith({
        code: 503,
        content: null,
        message: expect.stringContaining('Service Unavailable'),
        status: 'ERROR',
      });
      vi.stubEnv('BFF_OAUTH_TENANT', 'test_tenant');
    });
  });

  describe('isAuthenticated', () => {
    test('Is authenticated', async () => {
      const nextMock = vi.fn();
      const reqMock = await getReqMockWithOidc(
        getAuthProfileAndToken().profile
      );

      await handleIsAuthenticated(reqMock, resMock, nextMock);

      expect(nextMock).toHaveBeenCalled();
    });

    test('Not authenticated (wrong cookie name)', async () => {
      const nextMock = vi.fn();
      const reqMock = RequestMock.new()
        .setCookies({
          blap: 'test',
        })
        .get();

      await handleIsAuthenticated(reqMock, resMock, nextMock);

      expect(resMock.send).toHaveBeenCalledWith({
        code: 401,
        content: null,
        message: 'Unauthorized',
        status: 'ERROR',
      });

      expect(resMock.status).toHaveBeenCalledWith(401);
    });

    test('isAuthenticated: Not authenticated (no auth data)', async () => {
      const nextMock = vi.fn();
      const reqMock = RequestMock.new()
        .setCookies({
          [OIDC_SESSION_COOKIE_NAME]: 'test',
        })
        .get();

      await handleIsAuthenticated(reqMock, resMock, nextMock);

      expect(resMock.send).toHaveBeenCalledWith({
        code: 401,
        content: null,
        message: 'Unauthorized',
        status: 'ERROR',
      });

      expect(resMock.status).toHaveBeenCalledWith(401);
    });
  });

  test('requestID: Assignment of requestID', () => {
    const mockNext = vi.fn();
    const resMock = ResponseMock.new();
    const reqMock = RequestMock.new().get();

    requestID(reqMock, resMock, mockNext);
    expect(resMock.locals.requestID).toBeDefined();
    expect(typeof resMock.locals.requestID).toBe('string');
    expect(mockNext).toHaveBeenCalled();
  });
});
