import { generatePath } from 'react-router';
import slug from 'slugme';

import { themaConfig } from '../../../../client/apps/bob/pages/Thema/Jeugd/Jeugd-thema-config.ts';
import { IS_PRODUCTION } from '../../../../universal/config/env.ts';
import type { ApiResponse } from '../../../../universal/helpers/api.ts';
import { apiSuccessResult } from '../../../../universal/helpers/api.ts';
import {
  dateSort,
  defaultDateFormat,
} from '../../../../universal/helpers/date.ts';
import { capitalizeFirstLetter } from '../../../../universal/helpers/text.ts';
import type {
  GenericDocument,
  ZaakAanvraagDetail,
} from '../../../../universal/types/App.types.ts';
import type { AuthProfileAndToken } from '../../../auth/auth-types.ts';
import {
  getLatestStatus,
  getLatestStatusDate,
} from '../../../helpers/zaken.ts';
import { fetchAanvragen } from '../../zorgned/zorgned-service.ts';
import { getStatusLineItems } from '../../zorgned/zorgned-status-line-items.ts';
import type {
  BSN,
  ProductIdentificatie,
  ProductSoortCode,
  ZorgnedAanvraagTransformed,
} from '../../zorgned/zorgned-types.ts';
import { featureToggle, routes } from '../jzd-service-config.ts';
import type {
  VoorzieningActiePropsFrontend,
  ZorgnedAanvraagTransformedWithMaApiProps,
} from '../jzd-types.ts';
import { transformVoorzieningForFrontendWithMaApiProps } from '../jzd-voorzieningen-api-service.ts';
import { hasDecision } from '../wmo/status-line-items/wmo-generic.ts';
import { getDocuments } from '../wmo/wmo.ts';
import {
  transformDisplayStatus,
  WMO_DISPLAY_STATUS,
} from '../wmo/wmo-config.ts';
import { jeugdStatusLineItemsConfig } from './status-line-items.ts';

export async function fetchZorgnedAanvragenJeugd(
  bsn: BSN
): Promise<ApiResponse<ZorgnedAanvraagTransformed[]>> {
  return fetchAanvragen(bsn, {
    zorgnedApiConfigKey: 'ZORGNED_LEERLINGENVERVOER',
    includeAanvragenWithoutBeschiktProduct: true,
  });
}

export async function fetchLeerlingenvervoer(
  authProfileAndToken: AuthProfileAndToken
): Promise<ApiResponse<LeerlingenvervoerVoorzieningFrontend[]>> {
  const aanvragenResponse = await fetchZorgnedAanvragenJeugd(
    authProfileAndToken.profile.id
  );
  if (aanvragenResponse.status !== 'OK') {
    return aanvragenResponse;
  }

  const aanvragen = featureToggle.service.llvInBehandeling
    ? transformVoorzieningForFrontendWithMaApiProps(aanvragenResponse.content)
    : transformVoorzieningForFrontendWithMaApiProps(
        aanvragenResponse.content.filter((aanvraag) => !!aanvraag.resultaat)
      );

  const voorzieningen = transformVoorzieningenForFrontend(
    authProfileAndToken.profile.sid,
    aanvragen,
    new Date()
  );

  return apiSuccessResult(voorzieningen);
}

export type LeerlingenvervoerVoorzieningFrontend = ZaakAanvraagDetail &
  VoorzieningActiePropsFrontend & {
    dateDecision: string;
    dateDecisionFormatted: string;
    decision: string;
    documents: GenericDocument[];
    isActual: boolean;
    itemTypeCode: ProductSoortCode;
    productIdentificatie?: ProductIdentificatie;
    displayStatus:
      | typeof WMO_DISPLAY_STATUS.ONTVANGEN
      | typeof WMO_DISPLAY_STATUS.IN_BEHANDELING
      | typeof WMO_DISPLAY_STATUS.MEER_INFORMATIE_NODIG
      | typeof WMO_DISPLAY_STATUS.MEER_INFORMATIE_ONTVANGEN
      | typeof WMO_DISPLAY_STATUS.BESLUIT_GENOMEN
      | typeof WMO_DISPLAY_STATUS.EINDE_RECHT;
    statusDate: string;
    statusDateFormatted: string;
  };

function transformVoorzieningenForFrontend(
  sessionID: SessionID,
  aanvragen: ZorgnedAanvraagTransformedWithMaApiProps[],
  now: Date
): LeerlingenvervoerVoorzieningFrontend[] {
  const voorzieningenFrontend: LeerlingenvervoerVoorzieningFrontend[] = [];

  for (const aanvraag of aanvragen) {
    const lineItems = getStatusLineItems(
      'LLV',
      jeugdStatusLineItemsConfig,
      aanvraag,
      aanvragen,
      now
    );

    if (lineItems?.length) {
      const dateDecision =
        lineItems.find(
          (step) => step.status === WMO_DISPLAY_STATUS.BESLUIT_GENOMEN
        )?.datePublished ?? '';
      const id = aanvraag.prettyID;
      const statusDate = getLatestStatusDate(lineItems);
      const latestStatus = getLatestStatus(
        lineItems
      ) as LeerlingenvervoerVoorzieningFrontend['displayStatus'];

      const displayStatus = transformDisplayStatus(latestStatus);

      const voorzieningFrontend: LeerlingenvervoerVoorzieningFrontend = {
        id,
        title: capitalizeFirstLetter(aanvraag.titel),
        isActual: aanvraag.isActueel,
        link: {
          title: 'Meer informatie',
          to: generatePath(themaConfig.detailPage.route.path, {
            voorziening: hasDecision(aanvraag)
              ? slug(aanvraag.titel)
              : 'in-behandeling',
            id,
          }),
        },
        steps: lineItems,
        // NOTE: Keep! This field is added specifically for the Tips api.
        itemTypeCode: aanvraag.productsoortCode ?? '',
        productIdentificatie: IS_PRODUCTION
          ? undefined
          : aanvraag.productIdentificatie,
        decision:
          hasDecision(aanvraag) && aanvraag.resultaat
            ? capitalizeFirstLetter(aanvraag.resultaat)
            : '',
        dateDecision,
        dateDecisionFormatted: dateDecision
          ? defaultDateFormat(dateDecision)
          : '',
        documents: getDocuments(
          sessionID,
          aanvraag,
          routes.protected.LLV_DOCUMENT_DOWNLOAD
        ),
        displayStatus,
        statusDate,
        statusDateFormatted: defaultDateFormat(statusDate),
        maActieUrls: (aanvraag.maActieUrls as Record<string, string>) ?? {},
        maActies: aanvraag.maActies ?? [],
        maCategorie: aanvraag.maCategorie ?? [],
        leverancier: aanvraag.leverancier,
      };

      voorzieningenFrontend.push(voorzieningFrontend);
    }
  }

  voorzieningenFrontend.sort(dateSort('statusDate', 'desc'));

  return voorzieningenFrontend;
}
