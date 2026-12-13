import { createHash } from 'node:crypto';

import {
  type ApiResponse,
  apiErrorResult,
  apiSuccessResult,
  getFailedDependencies,
} from '../../../universal/helpers/api.ts';
import type { AuthProfileAndToken } from '../../auth/auth-types.ts';
import { ONE_MINUTE_MS } from '../../config/app.ts';
import { isEnabled } from '../../config/azure-appconfiguration.ts';
import type { DataRequestConfig } from '../../config/source-api.ts';
import { encryptPayloadAndSessionID } from '../../helpers/encrypt-decrypt.ts';
import { getFromEnv } from '../../helpers/env.ts';
import {
  createSessionBasedCacheKey,
  getApiConfig,
} from '../../helpers/source-api-helpers.ts';
import { requestData } from '../../helpers/source-api-request.ts';
import { fetchVestigingen } from '../hr-kvk/hr-kvk.ts';
import { fetchAuthTokenHeader } from '../iam-oauth/oauth-token.ts';
import { fetchAfisFacturenOverview } from './afis-facturen.ts';
import { formatBusinessPartnerId, getAfisApiConfig } from './afis-helpers.ts';
import type {
  AfisBusinessPartnerCommercialResponseSource,
  AfisBusinessPartnerPrivateResponseSource,
  AfisThemaResponse,
} from './afis-types.ts';
import {
  type AfisAuthorizedAccount,
  encryptFacturenScope,
  fetchAfisVestiging,
  groupAfisAccounts,
} from './afis-vestigingen.ts';

export async function fetchAfisTokenHeader() {
  const tokenHeaderResponse = await fetchAuthTokenHeader(
    'IAM_MS_OAUTH',
    {
      url: `${getApiConfig('AFIS').url}/OAuthServer`,
      sourceApiName: 'AFIS',
      tokenValidityMS: ONE_MINUTE_MS * 55, // Token is valid for 1 hour, expire it 5 minutes before.
    },
    {
      clientID: getFromEnv('BFF_AFIS_CLIENT_ID') ?? '',
      clientSecret: getFromEnv('BFF_AFIS_CLIENT_SECRET') ?? '',
    }
  );

  if (tokenHeaderResponse.status === 'ERROR') {
    throw new Error('AFIS: Could not fetch token');
  }

  return tokenHeaderResponse.content;
}

function getBusinessPartnerRecords(
  response:
    | AfisBusinessPartnerPrivateResponseSource
    | AfisBusinessPartnerCommercialResponseSource
) {
  if ('Record' in response) {
    return Array.isArray(response.Record) ? response.Record : [response.Record];
  }
  if ('BSN' in response) {
    return [response];
  }
  return [];
}

function transformBusinessPartnerAccounts(
  response:
    | AfisBusinessPartnerPrivateResponseSource
    | AfisBusinessPartnerCommercialResponseSource
    | string,
  auth: AuthProfileAndToken
): AfisAuthorizedAccount[] | null {
  if (!response || typeof response === 'string') {
    return null;
  }

  const isCommercial = auth.profile.profileType === 'commercial';
  const restrictedVestigingsnummer = auth.profile.vestigingsnummer;
  const records = getBusinessPartnerRecords(response);

  return records
    .filter((record) => {
      if (record.Gevonden !== 'Ja' || !record.Zakenpartnernummer) {
        return false;
      }
      if (!isCommercial) {
        return true;
      }
      // A login restricted to a vestiging (eHerkenning service restriction) may only see that vestiging.
      return (
        record.Blokkade !== 'Ja' &&
        (!restrictedVestigingsnummer ||
          ('Vestigingsnummer' in record &&
            record.Vestigingsnummer === restrictedVestigingsnummer))
      );
    })
    .map((record) => ({
      businessPartnerId: formatBusinessPartnerId(record.Zakenpartnernummer),
      vestigingsnummer:
        'Vestigingsnummer' in record ? record.Vestigingsnummer || null : null,
    }));
}

/**
 * Returns the AFIS accounts the current login is authorized for.
 * An error result means discovery failed and must never be interpreted as "no accounts".
 */
export async function fetchAfisAccounts(
  authProfileAndToken: AuthProfileAndToken
): Promise<ApiResponse<AfisAuthorizedAccount[]>> {
  const profileIdentifierType =
    authProfileAndToken.profile.profileType === 'commercial' ? 'KVK' : 'BSN';

  const additionalConfig: DataRequestConfig = {
    method: 'post',
    data: {
      [profileIdentifierType]: authProfileAndToken.profile.id,
      ...(profileIdentifierType === 'KVK' &&
      authProfileAndToken.profile.vestigingsnummer
        ? { Vestigingsnummer: authProfileAndToken.profile.vestigingsnummer }
        : {}),
    },
    transformResponse: (response) =>
      transformBusinessPartnerAccounts(response, authProfileAndToken),
    cacheKey_UNSAFE: createSessionBasedCacheKey(
      authProfileAndToken.profile.sid,
      `afis-accounts:${authProfileAndToken.profile.id}:${authProfileAndToken.profile.vestigingsnummer ?? ''}`
    ),
    formatUrl(config) {
      return `${config.url}/businesspartner/${profileIdentifierType}/`;
    },
  };

  const dataRequestConfig = await getAfisApiConfig(additionalConfig);

  const response = await requestData<AfisAuthorizedAccount[] | null>(
    dataRequestConfig,
    authProfileAndToken
  );

  if (response.status === 'OK' && !Array.isArray(response.content)) {
    return apiErrorResult('AFIS: Could not determine accounts', null);
  }

  return response as ApiResponse<AfisAuthorizedAccount[]>;
}

/**
 * Verifies that (every) business partner id in a decrypted payload belongs to the current commercial login.
 * Private payloads are bound to the session by encryption and contain the single account of the user.
 */
export async function authorizeAfisAccount(
  auth: AuthProfileAndToken,
  businessPartnerIds: unknown
) {
  if (auth.profile.profileType !== 'commercial') {
    return apiSuccessResult(true);
  }
  const ids = Array.isArray(businessPartnerIds)
    ? businessPartnerIds
    : [businessPartnerIds];
  if (!ids.length || ids.some((id) => typeof id !== 'string')) {
    return apiErrorResult('Not authorized for this AFIS account', null, 403);
  }
  const accounts = await fetchAfisAccounts(auth);
  if (accounts.status !== 'OK') {
    return accounts;
  }
  const authorizedIds = new Set(
    accounts.content.map((account) => account.businessPartnerId)
  );
  if (!ids.every((id) => authorizedIds.has(id))) {
    return apiErrorResult('Not authorized for this AFIS account', null, 403);
  }
  return apiSuccessResult(true);
}

function getSelectionKey(authProfileAndToken: AuthProfileAndToken) {
  const { sid, id, vestigingsnummer } = authProfileAndToken.profile;
  return createHash('sha256')
    .update(`${sid}:${id}:${vestigingsnummer ?? ''}`)
    .digest('hex');
}

async function fetchAfisThemaPrivate(
  authProfileAndToken: AuthProfileAndToken,
  account: AfisAuthorizedAccount
): Promise<ApiResponse<AfisThemaResponse>> {
  const facturenResponse = await fetchAfisFacturenOverview(
    authProfileAndToken.profile.sid,
    {
      businessPartnerID: account.businessPartnerId,
    }
  );

  const failedDependencies = getFailedDependencies({
    facturenoverview: facturenResponse,
    ...('failedDependencies' in facturenResponse
      ? facturenResponse.failedDependencies
      : null),
  });

  return apiSuccessResult(
    {
      isKnown: true,
      businessPartnerIdEncrypted: encryptPayloadAndSessionID(
        authProfileAndToken.profile.sid,
        { businessPartnerId: account.businessPartnerId }
      ),
      facturen: facturenResponse.content,
    },
    failedDependencies
  );
}

async function fetchAfisThemaCommercial(
  authProfileAndToken: AuthProfileAndToken,
  accounts: AfisAuthorizedAccount[]
): Promise<ApiResponse<AfisThemaResponse>> {
  const sessionID = authProfileAndToken.profile.sid;
  const groups = groupAfisAccounts(accounts);
  const vestigingen = await Promise.all(
    groups.map((group) => fetchAfisVestiging(sessionID, group))
  );

  return apiSuccessResult({
    isKnown: true,
    businessPartnerIdEncrypted: null,
    facturen: null,
    vestigingen,
    facturenScopeEncrypted: encryptFacturenScope(sessionID, {
      businessPartnerIds: groups
        .flatMap((group) => group.businessPartnerIds)
        .toSorted(),
    }),
    selectionKey: getSelectionKey(authProfileAndToken),
  });
}

async function fetchAfisThemaCommercialWithoutVestigingen(
  authProfileAndToken: AuthProfileAndToken,
  accounts: AfisAuthorizedAccount[]
): Promise<ApiResponse<AfisThemaResponse>> {
  const kvkVestigingen = await fetchVestigingen(authProfileAndToken);
  if (kvkVestigingen.status !== 'OK' || kvkVestigingen.content.length > 1) {
    return apiSuccessResult(
      {
        isKnown: true,
        businessPartnerIdEncrypted: null,
        facturen: null,
        showMultipleVestigingenDisclaimer: true,
      },
      getFailedDependencies(kvkVestigingen)
    );
  }
  return fetchAfisThemaPrivate(authProfileAndToken, accounts[0]);
}

/** Returns if the person logging in is known in the AFIS source API, and the invoices of their account(s). */
export async function fetchIsKnownInAFIS(
  authProfileAndToken: AuthProfileAndToken
): Promise<ApiResponse<AfisThemaResponse>> {
  const response = await fetchAfisAccounts(authProfileAndToken);
  if (response.status !== 'OK') {
    return response;
  }

  const accounts = response.content;
  if (!accounts.length) {
    return apiSuccessResult({
      isKnown: false,
      businessPartnerIdEncrypted: null,
      facturen: null,
    });
  }

  if (authProfileAndToken.profile.profileType !== 'commercial') {
    return fetchAfisThemaPrivate(authProfileAndToken, accounts[0]);
  }

  if (!isEnabled('AFIS.vestigingen')) {
    return fetchAfisThemaCommercialWithoutVestigingen(
      authProfileAndToken,
      accounts
    );
  }

  return fetchAfisThemaCommercial(authProfileAndToken, accounts);
}
