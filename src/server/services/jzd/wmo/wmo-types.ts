import type {
  GenericDocument,
  ZaakAanvraagDetail,
} from '../../../../universal/types/App.types.ts';
import type {
  LeveringsVormTransformed,
  LeveringsVormUitgeschreven,
  ProductIdentificatie,
  ProductSoortCode,
} from '../../zorgned/zorgned-types.ts';
import type { VoorzieningActiePropsFrontend } from '../jzd-types.ts';
import type { WMO_DISPLAY_STATUS } from './wmo-config.ts';

export type WMOVoorzieningFrontend = ZaakAanvraagDetail &
  VoorzieningActiePropsFrontend & {
    dateDecision: string;
    dateDecisionFormatted: string;
    decision: string;
    documents: GenericDocument[];
    isActual: boolean; // Indicates if this item is designated Current or Previous
    itemTypeCode: ProductSoortCode;
    productIndentificatie: ProductIdentificatie;
    statusDate: string;
    statusDateFormatted: string;
    disclaimer?: string;
    leveringsvorm: LeveringsVormTransformed;
    leveringsvormUitgeschreven: LeveringsVormUitgeschreven;
  };

export type DisplayStatus =
  | typeof WMO_DISPLAY_STATUS.ONTVANGEN
  | typeof WMO_DISPLAY_STATUS.IN_BEHANDELING
  | typeof WMO_DISPLAY_STATUS.MEER_INFORMATIE_NODIG
  | typeof WMO_DISPLAY_STATUS.MEER_INFORMATIE_ONTVANGEN
  | typeof WMO_DISPLAY_STATUS.BESLUIT_GENOMEN
  | typeof WMO_DISPLAY_STATUS.EINDE_RECHT;
