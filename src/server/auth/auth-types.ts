import type { Request } from 'express';
import type { Session } from 'express-openid-connect';

import type { EH_ATTR_VESTIGING_RESTRICTION } from './auth-config.ts';

interface AuthProfileBase {
  id: string; // User id (bsn/kvknr)
  sid: SessionID;
}

interface AuthProfileEHerkenning extends AuthProfileBase {
  authMethod: 'eherkenning';
  profileType: 'commercial';
  vestigingsnummer?: string;
}

interface AuthProfileDigiD extends AuthProfileBase {
  authMethod: 'digid';
  profileType: 'private' | 'private-attributes';
  vestigingsnummer?: never;
}

export type AuthProfile = AuthProfileEHerkenning | AuthProfileDigiD;

type SessionProfileKey = 'sid' | 'authMethod' | 'profileType';

export type MaSession = Session & {
  TMASessionID: string;
} & (
    | Pick<AuthProfileEHerkenning, SessionProfileKey>
    | Pick<AuthProfileDigiD, SessionProfileKey>
  );

export interface AuthProfileAndToken {
  token: string;
  profile: AuthProfile;
  expiresAtMilliseconds: number;
}

export interface TokenData {
  sub: string;
  aud: string;
  sid: string;
  id: string;
  [EH_ATTR_VESTIGING_RESTRICTION]?: string;
  [key: string]: unknown;
}

export interface AuthenticatedRequest extends Request {
  // [OIDC_SESSION_COOKIE_NAME]?: MaSession;
  '__MA-appSession'?: MaSession;
}
