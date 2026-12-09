import { parseISO } from 'date-fns';
import createDebugger from 'debug';
import thenby from 'thenby';

import { dateSort, toDateFormatted } from '../../../universal/helpers/date.ts';
import type { DataRequestConfig } from '../../config/source-api.ts';
import { getFromEnv } from '../../helpers/env.ts';
import { getApiConfig } from '../../helpers/source-api-helpers.ts';
import { fetchAfisTokenHeader } from './afis.ts';
import {
  EMANDATE_ENDDATE_INDICATOR,
  EMANDATE_STATUS_FRONTEND,
  type EmandateStatusFrontend,
} from './afis-e-mandates-config.ts';
import type {
  AfisApiFeedResponseSource,
  AfisFactuur,
  AfisFactuurState,
  BusinessPartnerId,
} from './afis-types.ts';

export function getFeedEntryProperties<T>(
  response: AfisApiFeedResponseSource<T>
) {
  if (Array.isArray(response?.feed?.entry)) {
    return response.feed.entry
      .map((entry) => {
        return entry?.content?.properties ?? null;
      })
      .filter((entry) => entry !== null);
  }

  return [];
}

export async function getAfisApiConfig(
  additionalConfig?: DataRequestConfig
): Promise<DataRequestConfig> {
  // If Afis EnableU is active, token fetching is taken care of by EnableU Gateway.
  const authHeader =
    getFromEnv('BFF_AFIS_ENABLE_DIRECT_TOKEN_FETCHING') === 'true'
      ? await fetchAfisTokenHeader()
      : { apiKey: getFromEnv('BFF_ENABLEU_API_KEY') };

  const additionalConfigWithHeader: DataRequestConfig = {
    ...(additionalConfig ?? null),
    headers: {
      'Content-Type': 'application/json',
      ...authHeader,
    },
  };
  return getApiConfig('AFIS', additionalConfigWithHeader);
}

export function getEmandateValidityDateFormatted(dateValidTo: string | null) {
  return dateValidTo?.includes(EMANDATE_ENDDATE_INDICATOR)
    ? 'Doorlopend'
    : toDateFormatted(dateValidTo);
}

export function isEmandateActive(dateValidTo: string | null) {
  if (!dateValidTo) {
    return false;
  }
  // Active if date is in the future.
  return parseISO(dateValidTo) > new Date();
}

export function getEmandateStatusFrontend(
  currentStatus: EmandateStatusFrontend,
  dateValidTo: string | null
) {
  return isEmandateActive(dateValidTo) &&
    currentStatus === EMANDATE_STATUS_FRONTEND.ON
    ? EMANDATE_STATUS_FRONTEND.ON
    : EMANDATE_STATUS_FRONTEND.OFF;
}

export function getEmandateDisplayStatus(
  currentStatus: EmandateStatusFrontend,
  dateValidTo: string | null,
  dateValidFromFormatted: string | null
): string {
  if (
    getEmandateStatusFrontend(currentStatus, dateValidTo) ===
    EMANDATE_STATUS_FRONTEND.ON
  ) {
    return `Actief sinds ${dateValidFromFormatted}`;
  }
  return 'Niet actief';
}

export const debugEmandates = createDebugger('afis:emandates');
export const debugBusinesspartner = createDebugger('afis:businesspartner');

export function formatBusinessPartnerId(
  businessPartnerId: BusinessPartnerId
): string {
  return businessPartnerId.padStart(10, '0');
}

/** Sorts invoices in place, in the order used for each invoice category. */
export function sortAfisFacturen(
  state: AfisFactuurState,
  facturen: AfisFactuur[]
): AfisFactuur[] {
  switch (state) {
    case 'open':
      return facturen.sort(
        thenby
          .firstBy((factuur: AfisFactuur) =>
            factuur.status === 'herinnering' ? -1 : 1
          )
          .thenBy((factuur: AfisFactuur) =>
            [
              'gedeeltelijke-betaling',
              'handmatig-betalen',
              'openstaand',
            ].includes(factuur.status)
              ? -1
              : 1
          )
          .thenBy(dateSort('paymentDueDate', 'asc'))
      );
    case 'afgehandeld':
      return facturen.sort(dateSort('debtClearingDate', 'desc'));
    default:
      return facturen.sort(dateSort('paymentDueDate', 'asc'));
  }
}
