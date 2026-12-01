import type {
  GenericDocument,
  ZaakAanvraagDetail,
} from '../../../../universal/types/App.types.ts';
import type {
  LeveringsVormTransformed,
  LeveringsVormUitgeschreven,
  ProductSoortCode,
} from '../../zorgned/zorgned-types.ts';
import type { VoorzieningActiePropsFrontend } from '../jzd-types.ts';
import type { STATUSES } from './wmo-config.ts';

export type WMOVoorzieningFrontend = ZaakAanvraagDetail &
  VoorzieningActiePropsFrontend & {
    dateDecision: string;
    dateDecisionFormatted: string;
    decision: string;
    documents: GenericDocument[];
    isActual: boolean; // Indicates if this item is designated Current or Previous
    itemTypeCode: ProductSoortCode;
    statusDate: string;
    statusDateFormatted: string;
    disclaimer?: string;
    leveringsvorm: LeveringsVormTransformed;
    leveringsvormUitgeschreven: LeveringsVormUitgeschreven;
  };

export type DisplayStatus =
  | typeof STATUSES.ONTVANGEN
  | typeof STATUSES.IN_BEHANDELING
  | typeof STATUSES.MEER_INFORMATIE_NODIG
  | typeof STATUSES.MEER_INFORMATIE_ONTVANGEN
  | typeof STATUSES.BESLUIT_GENOMEN
  | typeof STATUSES.EINDE_RECHT;
