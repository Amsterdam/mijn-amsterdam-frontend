import { millisecondsToSeconds } from 'date-fns';
import type { Request } from 'express';
import MockDate from 'mockdate';

import {
  createDevelopmentSessionMock,
  getAuthProfileAndToken,
  getReqMockWithOidc,
  ResponseMock,
} from '../../testing/utils.ts';
import { ONE_MINUTE_SECONDS, ONE_SECOND_MS } from '../config/app.ts';
import {
  getReturnToUrl,
  RETURNTO_AMSAPP_AUTH_CALLBACK,
  RETURNTO_AMSAPP_STADSPAS_ADMINISTRATIENUMMER,
  RETURNTO_AMSAPP_STADSPAS_APP_LANDING,
} from './auth-after-redirect-returnto.ts';
import {
  DIGID_ATTR_PRIMARY,
  EH_ATTR_INTERMEDIATE_PRIMARY_ID,
  EH_ATTR_INTERMEDIATE_SECONDARY_ID,
  EH_ATTR_PRIMARY_ID,
  EH_ATTR_PRIMARY_ID_LEGACY,
  OIDC_SESSION_COOKIE_NAME,
  OIDC_SESSION_MAX_AGE_SECONDS,
} from './auth-config.ts';
import {
  createLogoutHandler,
  getAuthProfile,
  getSessionExpiresAt,
  hasSessionCookie,
  isSessionCookieName,
} from './auth-helpers.ts';
import type { MaSession, TokenData } from './auth-types.ts';

describe('auth-helpers', () => {
  describe('getSessionExpiresAt', () => {
    afterEach(() => MockDate.reset());

    test('returns the stored session expiry in milliseconds', async () => {
      const startedAt = Date.parse('2026-01-01T12:00:00Z');
      MockDate.set(startedAt);
      const sessionToken = await createDevelopmentSessionMock(
        getAuthProfileAndToken('private').profile
      );

      expect(await getSessionExpiresAt(sessionToken)).toBe(
        startedAt + OIDC_SESSION_MAX_AGE_SECONDS * ONE_SECOND_MS
      );
    });

    test('returns null when the session is missing', async () => {
      expect(await getSessionExpiresAt('missing-session-token')).toBeNull();
    });
  });

  test('isSessionCookieName', () => {
    let name = '__MA-appSession';
    expect(isSessionCookieName(name)).toBe(true);
    name = 'MA-appSession';
    expect(isSessionCookieName(name)).toBe(false);
  });

  test('hasSessionCookie', () => {
    const req = {
      cookies: {
        [OIDC_SESSION_COOKIE_NAME]: 'test',
      },
    } as unknown as Request;

    expect(hasSessionCookie(req)).toBe(true);
  });

  test('getAuthProfile', () => {
    {
      const profile = getAuthProfile(
        {
          authMethod: 'eherkenning',
          profileType: 'commercial',
          sid: 'overridden',
        } as MaSession,
        {
          sub: '-unused-',
          aud: 'test1',
          [EH_ATTR_PRIMARY_ID]: 'EHERKENNING-KVK',
          sid: 'test',
          id: 'xx-bsn-xx',
        } as TokenData
      );

      expect(profile).toStrictEqual({
        authMethod: 'eherkenning',
        profileType: 'commercial',
        id: 'EHERKENNING-KVK',
        sid: 'overridden',
      });
    }

    {
      const profile = getAuthProfile(
        {
          authMethod: 'digid',
          profileType: 'private',
          sid: 'overridden',
        } as MaSession,
        {
          aud: 'test2',
          [DIGID_ATTR_PRIMARY]: 'DIGID-BSN',
          sid: 'test2',
        } as TokenData
      );

      expect(profile).toStrictEqual({
        authMethod: 'digid',
        profileType: 'private',
        id: 'DIGID-BSN',
        sid: 'overridden',
      });
    }

    {
      const profile = getAuthProfile(
        {
          authMethod: 'digid',
          profileType: 'private',
          sid: 'overridden',
        } as MaSession,
        {
          aud: 'test_x',
          [DIGID_ATTR_PRIMARY]: 'DIGID-BSN',
          sid: 'test2b',
        } as TokenData
      );

      expect(profile).toStrictEqual({
        authMethod: 'digid',
        profileType: 'private',
        id: 'DIGID-BSN',
        sid: 'overridden',
      });
    }

    {
      const profile = getAuthProfile(
        {
          authMethod: 'eherkenning',
          profileType: 'commercial',
          sid: 'overridden',
        } as MaSession,
        {
          sub: '',
          aud: 'test1',
          [EH_ATTR_PRIMARY_ID]: 'EH-KVK1',
          sid: 'test3',
          id: 'xx-bsn-xx',
        } as TokenData
      );

      expect(profile).toStrictEqual({
        authMethod: 'eherkenning',
        profileType: 'commercial',
        id: 'EH-KVK1',
        sid: 'overridden',
      });
    }

    {
      const profile = getAuthProfile(
        {
          authMethod: 'eherkenning',
          profileType: 'commercial',
          sid: 'overridden',
        } as MaSession,
        {
          sub: '',
          aud: 'test1',
          [EH_ATTR_PRIMARY_ID_LEGACY]: 'EH-KVK1',
          sid: 'test4',
          id: 'xx-bsn-xx',
        } as TokenData
      );

      expect(profile).toStrictEqual({
        authMethod: 'eherkenning',
        profileType: 'commercial',
        id: 'EH-KVK1',
        sid: 'overridden',
      });
    }

    {
      const profile = getAuthProfile(
        {
          authMethod: 'eherkenning',
          profileType: 'commercial',
          sid: 'overridden',
        } as MaSession,
        {
          sub: '',
          aud: 'test1',
          [EH_ATTR_INTERMEDIATE_PRIMARY_ID]: 'EH-KVK1',
          [EH_ATTR_INTERMEDIATE_SECONDARY_ID]: 'EH-KVK2',
          sid: 'test5',
          id: 'xx-bsn-xx',
        } as TokenData
      );

      expect(profile).toStrictEqual({
        authMethod: 'eherkenning',
        profileType: 'commercial',
        id: 'EH-KVK1',
        sid: 'overridden',
      });
    }
  });

  it('retains the eHerkenning vestiging restriction in the authenticated profile', () => {
    const profile = getAuthProfile(
      {
        authMethod: 'eherkenning',
        profileType: 'commercial',
        sid: 'restricted-session',
      } as MaSession,
      {
        [EH_ATTR_PRIMARY_ID]: '69599076',
        'urn:etoegang:1.9:ServiceRestriction:Vestigingsnr': '000038509490',
      } as unknown as TokenData
    );

    expect(profile).toMatchObject({
      id: '69599076',
      vestigingsnummer: '000038509490',
    });
  });

  it.each(['', '12345', '0000385094901', '00003850949a', ['000038509490']])(
    'rejects the invalid eHerkenning vestiging restriction %j',
    (restriction) => {
      expect(() =>
        getAuthProfile(
          { authMethod: 'eherkenning', sid: 'session' } as MaSession,
          {
            [EH_ATTR_PRIMARY_ID]: '69599076',
            'urn:etoegang:1.9:ServiceRestriction:Vestigingsnr': restriction,
          } as unknown as TokenData
        )
      ).toThrow('Invalid eHerkenning vestiging restriction');
    }
  );

  describe('createLogoutHandler', async () => {
    const authProfileAndToken = getAuthProfileAndToken('commercial');
    const resMock = ResponseMock.new();

    beforeEach(() => {
      resMock.oidc.logout.mockClear();
    });

    test('Authenticated IDP logout calls oidc.logout', async () => {
      const handler = createLogoutHandler('http://foo.bar');
      const reqMock = await getReqMockWithOidc(
        authProfileAndToken.profile,
        millisecondsToSeconds(Date.now()) + ONE_MINUTE_SECONDS
      );
      await handler(reqMock, resMock);

      expect(resMock.oidc.logout).toHaveBeenCalledWith({
        logoutParams: {
          id_token_hint: null,
          logout_hint: 'xx-tma-sid-xx',
        },
        returnTo: 'http://foo.bar',
      });
    });

    test('Expired authenticated IDP logout should not call oidc.logout', async () => {
      const handler = createLogoutHandler('http://foo.bar');
      const reqMock = await getReqMockWithOidc(
        authProfileAndToken.profile,
        -ONE_MINUTE_SECONDS
      );

      await handler(reqMock, resMock);

      expect(reqMock[OIDC_SESSION_COOKIE_NAME]).toBeUndefined();
      expect(resMock.clearCookie).toHaveBeenCalledWith(
        OIDC_SESSION_COOKIE_NAME,
        {
          path: '/',
          secure: true,
          sameSite: 'lax',
          httpOnly: true,
        }
      );

      expect(resMock.oidc.logout).not.toHaveBeenCalled();
    });

    test('Local logout should not call oidc.logout', async () => {
      const handler2 = createLogoutHandler('http://foo.bar', false);
      const reqMock = await getReqMockWithOidc(
        authProfileAndToken.profile,
        ONE_MINUTE_SECONDS
      );
      await handler2(reqMock, resMock);

      expect(resMock.clearCookie).toHaveBeenCalledWith(
        OIDC_SESSION_COOKIE_NAME,
        {
          path: '/',
          secure: true,
          sameSite: 'lax',
          httpOnly: true,
        }
      );
      expect(resMock.redirect).toHaveBeenCalledWith('http://foo.bar');
    });
  });

  describe('getReturnToUrl', () => {
    test('getReturnToUrl should return the corrent zaak-status url', () => {
      const url = getReturnToUrl({
        returnTo: '/zaak-status',
        id: 'Z%2F000%2F000001',
        thema: 'vergunningen',
      });

      expect(url).toBe(
        'http://frontend-host/zaak-status?id=Z%2F000%2F000001&thema=vergunningen'
      );
    });

    test('getReturnToUrl should return the correct RETURNTO_AMSAPP_STADSPAS_ADMINISTRATIENUMMER url', () => {
      const url = getReturnToUrl({
        returnTo: RETURNTO_AMSAPP_STADSPAS_ADMINISTRATIENUMMER,
        'amsapp-session-token': 'foo-bar',
      });

      expect(url).toBe(
        'http://bff-api-host/api/v1/services/amsapp/stadspas/administratienummer/foo-bar'
      );
    });

    test('getReturnToUrl should return the correct RETURNTO_AMSAPP_STADSPAS_APP_LANDING url', () => {
      const url = getReturnToUrl({
        returnTo: RETURNTO_AMSAPP_STADSPAS_APP_LANDING,
        appHref:
          'amsterdam://stadspas/mislukt?errorCode=001&errorMessage=foo-bar',
      });

      expect(url).toBe(
        'http://bff-api-host/api/v1/services/amsapp/stadspas/app-landing'
      );
    });

    test('getReturnToUrl should return the correct RETURNTO_AMSAPP_AUTH_CALLBACK url', () => {
      const url = getReturnToUrl({
        returnTo: RETURNTO_AMSAPP_AUTH_CALLBACK,
        'amsapp-login-id': 'login-id-123',
      });

      expect(url).toBe(
        'http://bff-api-host/api/v1/services/amsapp/auth/callback/login-id-123'
      );
    });

    test('getReturnUrl should return the landingpage when no returnTo is provided', () => {
      const url = getReturnToUrl({});

      expect(url).toBe('http://bff-api-host/api/v1/auth/digid/login/landing');
    });
  });
});
