import {
  type ApiResponse,
  apiSuccessResult,
  getFailedDependencies,
} from '../../../universal/helpers/api.ts';
import { omit } from '../../../universal/helpers/utils.ts';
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

function transformBusinessPartnerisKnownResponse(
  response:
    | AfisBusinessPartnerPrivateResponseSource
    | AfisBusinessPartnerCommercialResponseSource
    | string,
  sessionID: SessionID
) {
  if (!response || typeof response === 'string') {
    return null;
  }

  let isKnown: boolean = false;
  let isBlocked: boolean = false;
  let businessPartnerId: string | null = null;
  let businessPartnerIdEncrypted: string | null = null;

  if ('Record' in response) {
    // Responses can include multiple records or just one, for clarity we treat the response as always having an array of Records here.
    const records = !Array.isArray(response.Record)
      ? [response.Record]
      : response.Record;

    const record = records.find((record) => record.Gevonden === 'Ja');

    if (record) {
      isKnown = true;
      businessPartnerId = record.Zakenpartnernummer ?? null;
    }
  } else if ('BSN' in response) {
    isKnown = response.Gevonden === 'Ja';
    isBlocked = response.Blokkade === 'Ja';
    businessPartnerId = isBlocked
      ? null
      : (response.Zakenpartnernummer ?? null);
  }

  businessPartnerId = businessPartnerId
    ? formatBusinessPartnerId(businessPartnerId)
    : null;

  if (businessPartnerId) {
    businessPartnerIdEncrypted = encryptPayloadAndSessionID(sessionID, {
      businessPartnerId,
    });
  }

  const themaResponseContent: Omit<AfisThemaResponse, 'facturen'> = {
    isKnown,
    businessPartnerIdEncrypted,
  };

  if (isKnown) {
    themaResponseContent.businessPartnerId = businessPartnerId;
  }

  if (isBlocked) {
    themaResponseContent.isBlocked = true;
  }

  return themaResponseContent;
}

/** Returns if the person logging in, is known in the AFIS source API */
export async function fetchIsKnownInAFIS(
  authProfileAndToken: AuthProfileAndToken
): Promise<ApiResponse<AfisThemaResponse>> {
  const profileIdentifierType =
    authProfileAndToken.profile.profileType === 'commercial' ? 'KVK' : 'BSN';

  const additionalConfig: DataRequestConfig = {
    method: 'post',
    data: {
      [profileIdentifierType]: authProfileAndToken.profile.id,
    },
    transformResponse: (response) =>
      transformBusinessPartnerisKnownResponse(
        response,
        authProfileAndToken.profile.sid
      ),
    cacheKey_UNSAFE: createSessionBasedCacheKey(
      authProfileAndToken.profile.sid,
      `afis-is-known`
    ),
    formatUrl(config) {
      return `${config.url}/businesspartner/${profileIdentifierType}/`;
    },
  };

  const dataRequestConfig = await getAfisApiConfig(additionalConfig);

  const response = await requestData<AfisThemaResponse>(
    dataRequestConfig,
    authProfileAndToken
  );

  if (
    response.status !== 'OK' ||
    !response.content ||
    !response.content.isKnown ||
    !response.content.businessPartnerId
  ) {
    return response;
  }

  // MIJN-13618: Hide facturen data for businesses when it is not possible to determine which vestiging is logged in. This is currently the case when there is more than one vestiging associated with the KVK number.
  if (
    isEnabled('AFIS.blockDataForMultipleKvKVestigingen') &&
    profileIdentifierType === 'KVK'
  ) {
    const kvkVestigingen = await fetchVestigingen(authProfileAndToken);
    if (kvkVestigingen.status !== 'OK' || kvkVestigingen.content.length > 1) {
      return apiSuccessResult(
        {
          ...response.content,
          businessPartnerId: null,
          businessPartnerIdEncrypted: null,
          facturen: null,
          showMultipleVestigingenDisclaimer: true,
        },
        getFailedDependencies(kvkVestigingen)
      );
    }
  }

  const facturenResponse = await fetchAfisFacturenOverview(
    authProfileAndToken.profile.sid,
    {
      businessPartnerID: response.content.businessPartnerId,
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
      ...omit(response.content, ['businessPartnerId']),
      facturen: facturenResponse.content,
    },
    failedDependencies
  );
}
