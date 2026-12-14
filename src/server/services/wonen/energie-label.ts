import { IS_PRODUCTION } from '../../../universal/config/env.ts';
import type { ApiResponse } from '../../../universal/helpers/api.ts';
import { defaultDateFormat } from '../../../universal/helpers/date.ts';
import type { AuthProfileAndToken } from '../../auth/auth-types.ts';
import type { DataRequestConfig } from '../../config/source-api.ts';
import { getValueFromEnvByKey } from '../../helpers/env.ts';
import { getCustomApiConfig } from '../../helpers/source-api-helpers.ts';
import { requestData } from '../../helpers/source-api-request.ts';
import { logger } from '../../logging.ts';
import { fetchBrp } from '../brp/brp.ts';
import type { Adres } from '../brp/brp-types.ts';
import type {
  EnergieLabelFrontend,
  EnergieLabelSourceData,
} from './energie-label.types.ts';
import { EnergieLabelRequestConfig } from './wonen-service-config.ts';

type EnergieLabelAddress = Pick<
  Adres,
  'postcode' | 'huisnummer' | 'huisletter' | 'huisnummertoevoeging'
>;

function getEnergieLabelAddressOverride(
  bsn: string
): EnergieLabelAddress | null {
  if (IS_PRODUCTION) {
    return null;
  }

  const addressOverride = getValueFromEnvByKey(
    'BFF_ENERGIE_LABEL_OVERRIDES',
    bsn
  );

  if (!addressOverride) {
    return null;
  }

  const addressParts = addressOverride.split(':').map((part) => part.trim());
  const [postcode, huisnummer] = addressParts;

  if (addressParts.length !== 2 || !postcode || !huisnummer) {
    logger.warn(
      'Invalid BFF_ENERGIE_LABEL_OVERRIDES address; expected postcode:huisnummer'
    );
    return null;
  }

  return {
    postcode,
    huisnummer,
    huisletter: null,
    huisnummertoevoeging: null,
  };
}

async function fetchEnergieLabel_<T>(
  dataRequestConfigSpecific: DataRequestConfig
) {
  const dataRequestConfigBase = getCustomApiConfig(
    EnergieLabelRequestConfig,
    dataRequestConfigSpecific
  );
  return requestData<T>(dataRequestConfigBase);
}

export async function fetchEnergieLabel(
  authProfileAndToken: AuthProfileAndToken
) {
  const addressOverride = getEnergieLabelAddressOverride(
    authProfileAndToken.profile.id
  );

  if (addressOverride) {
    return fetchEnergieLabelForAddress(addressOverride);
  }

  const BrpResponse = await fetchBrp(authProfileAndToken);

  if (BrpResponse.status !== 'OK') {
    return BrpResponse;
  }

  if (
    !BrpResponse.content.adres ||
    !BrpResponse.content.adres.postcode ||
    !BrpResponse.content.adres.huisnummer
  ) {
    const emptyResponse: ApiResponse<EnergieLabelFrontend> = {
      status: 'OK',
      content: {
        energieklasse: null,
        geldigTotDatum: null,
      },
    };

    return emptyResponse;
  }

  return fetchEnergieLabelForAddress(BrpResponse.content.adres);
}

async function fetchEnergieLabelForAddress(adress: EnergieLabelAddress) {
  const params = {
    postcode: adress.postcode,
    huisnummer: adress.huisnummer,
    ...(adress.huisletter !== null && {
      huisletter: adress.huisletter,
    }),
    ...(adress.huisnummertoevoeging !== null && {
      huisnummertoevoeging: adress.huisnummertoevoeging,
    }),
  };

  const requestConfig: DataRequestConfig = {
    params,
    transformResponse: transformEnergieLabelDataResponse,
  };

  return fetchEnergieLabel_<EnergieLabelFrontend>(requestConfig);
}

function transformEnergieLabelDataResponse(
  energieLabelSourceData: EnergieLabelSourceData
): EnergieLabelFrontend {
  const energieLabelFractions =
    energieLabelSourceData._embedded?.energielabel ?? [];

  const firstFractionData = energieLabelFractions[0];
  return {
    energieklasse: firstFractionData?.energieklasse ?? null,
    geldigTotDatum: firstFractionData?.metingGeldigTot
      ? defaultDateFormat(firstFractionData.metingGeldigTot)
      : null,
  };
}

export const forTesting = {
  fetchEnergieLabelForAddress,
  transformEnergieLabelDataResponse,
};
