import type { ThemaRoutesConfig } from '../../../universal/types/thema-types.ts';
import { isEnabled } from '../../apps/bob/config/feature-toggles.ts';

export const themaId = 'BUURT' as const;

export const featureToggle = {
  active: isEnabled('MIJN_BUURT.thema'),
  // Meldingen dataset op de kaart
  meldingenBuurtActive: true,
  wiorDatasetActive: true,
  wiorMeldingen: true,
  bekendmakingenDatasetActive: false,
  evenementenDatasetActive: false,
  sportDatasetsActive: true,
} as const;

export const themaTitle = 'Mijn buurt' as const;

export const routeConfig = {
  themaPage: {
    path: '/buurt',
    documentTitle: `${themaTitle} | Mijn Amsterdam`,
    trackingUrl: null,
  },
} as const satisfies ThemaRoutesConfig;
