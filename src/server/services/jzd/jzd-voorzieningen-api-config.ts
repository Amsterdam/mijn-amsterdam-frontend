import { parseISO } from 'date-fns/parseISO';
import type z from 'zod';

import { IS_PRODUCTION } from '../../../universal/config/env.ts';
import { entries } from '../../../universal/helpers/utils.ts';
import type { ZorgnedAanvraagTransformed } from '../zorgned/zorgned-types.ts';
// biome-ignore lint/style/useImportType: Preserve the existing lint exception.
import { voorzieningenRequestInput } from './jzd-service-config.ts';
import type {
  JzdApiConfig,
  JzdVoorzieningActiesConfig,
  ZorgnedAanvraagTransformedWithMaApiProps,
} from './jzd-types.ts';
import { jzdVoorzieningActiesConfig } from './jzd-voorzieningen-acties-config.ts';
import {
  productGroep,
  wmoStatusLineItemsConfig,
} from './wmo/wmo-status-line-items.ts';

export type FetchWmoVoorzieningenApiOptions = Omit<
  z.infer<typeof voorzieningenRequestInput>,
  'bsn'
>;

// This list should be kept in sync with the list of productIdentificaties given to us by JZD - Zorgned FB
const PRODUCT_IDS_EXCLUDED_FROM_ACTIONS = [
  '13W13',
  '13XW15',
  '13W15',
  '13W37',
  '13W32',
  '13W33',
  '13W34',
  '13W49',
  '13W50',
  '13W55',
  '13W57',
  '13W85',
  '13W86',
  '13W94',
  '13W95',
  '13W98',
  '13W99',
  '13W44',
  '13W45',
  '13W46',
  '13W53',
  '13W54',
  '13W52',
  '13W73',
  '13W74',
  '13W82',
  '13W83',
];

const FORMULIEREN_BASE_URL = IS_PRODUCTION
  ? 'https://formulieren.amsterdam.nl/TriplEforms/DirectRegelen/formulier/nl-NL/evAmsterdam'
  : 'https://formulieren.acc.amsterdam.nl/TriplEforms/DirectRegelen/formulier/nl-NL/evAmsterdam';

function maActieUrlsReparatieverzoek(
  zorgnedAanvraag: ZorgnedAanvraagTransformed
) {
  const guid = encodeURIComponent(`ID:${zorgnedAanvraag.id}`);
  return `${FORMULIEREN_BASE_URL}/reparatieverzoeken.aspx?GUID=${guid}`;
}

function maActieUrlsStopzetten(zorgnedAanvraag: ZorgnedAanvraagTransformed) {
  const guid = encodeURIComponent(`ID:${zorgnedAanvraag.id}`);
  return `${FORMULIEREN_BASE_URL}/stopzettenvoorzieningen.aspx?GUID=${guid}`;
}

export function transformStopzettenConfig(
  voorziening: JzdVoorzieningActiesConfig
): JzdApiConfig {
  return {
    'include.every': {
      isActueel: true,
      productIdentificatie: voorziening.productIdentificatie,
      productsoortCode: voorziening.voorzieningsoortCode,
      leveringsVorm: voorziening.leveringsVorm,
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
    assign: {
      maCategorie: [voorziening.maCategorie],
      maActies: voorziening.maActies,
      ...(voorziening.maActies.includes('stopzetten') && {
        maActieUrls: { stopzetten: maActieUrlsStopzetten },
      }),
    },
  };
}

const REPARATIEVERZOEK_ACTIE_CONFIG: JzdApiConfig = {
  'include.every': {
    isActueel: true,
    productsoortCode: ['WRA', 'WRA1', 'WRA2', 'WRA3', 'WRA4', 'WRA5'],
    datumBeginLevering: (voorziening) => {
      // Only show the reparatieverzoek action for WRA products that have a datumBeginLevering in the past (i.e. the product has been delivered).
      return (
        voorziening.datumBeginLevering !== null &&
        parseISO(voorziening.datumBeginLevering) <= new Date()
      );
    },
  },
  'exclude.some': {
    productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    leveringsVorm: ['PGB'], // Exclude PGB products from the reparatieverzoek action, as these are not handled by the Gemeente.
  },
  assign: {
    maActies: ['reparatieverzoek'],
    maActieUrls: {
      reparatieverzoek: maActieUrlsReparatieverzoek,
    },
    maProductgroep: productGroep.WRA,
  },
};

const REPARATIEVERZOEK_ACTIE_CONFIG_PGB: JzdApiConfig = {
  'include.every': {
    productsoortCode:
      REPARATIEVERZOEK_ACTIE_CONFIG['include.every']?.productsoortCode,
    leveringsVorm: ['PGB'],
    isActueel: true,
  },
  assign: {
    maActies: ['pgb-reparatieverzoek'],
    maProductgroep: productGroep.vergoeding,
  },
};

const test = [
  {
    productIdentificatie: '2816',
    voorzieningsoortCode: 'A01',
    leveringsVorm: 'PGB',
    maActies: ['stopzetten'],
    maCategorie: 'C-02',
  },
];

const STOPZETTEN_ACTIE_CONFIG: JzdApiConfig[] = [
  {
    assign: {
      maCategorie: ['A-LLV'],
      maActies: ['stopzetten', 'stopzetten-tijdelijk'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      isActueel: true,
      productIdentificatie: [
        'LLVFV',
        'LLVOVA',
        'LLVOVV',
        'LLVEV',
        'LLVAV',
        'LLVAVG',
      ],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  //////////////////////////////////////////////////////
  // Stopzetten via content pagina verwijzingen ////////
  //////////////////////////////////////////////////////
  {
    assign: {
      maCategorie: ['B-WMO'],
      maActies: ['stopzetten-niet-via-formulier'],
    },
    'include.every': {
      leveringsVorm: (voorziening) => voorziening.leveringsVorm !== 'PGB',
      isActueel: true,
      productsoortCode: [
        'AO1',
        'AO2',
        'AO3',
        'AO4',
        'AO5',
        'AO6',
        'AO7',
        'AO8',
        'AWBG',
        'BSW',
        'DBA',
        'DBH',
        'DBL',
        'DBS',
        'DT',
        'KVB',
        'LGO',
        'MAO',
        'WMH',
      ],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  /////////////////////////////
  // PGB HBH //////////////////
  /////////////////////////////
  {
    assign: {
      maCategorie: ['C-01'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      leveringsVorm: 'PGB',
      isActueel: true,
      productsoortCode: ['WMH'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  /////////////////////////////
  // Pgb DB/LO/BV/AIO /////////
  /////////////////////////////
  {
    assign: {
      maCategorie: ['C-02'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      leveringsVorm: 'PGB',
      isActueel: true,
      productsoortCode: [
        'AO1',
        'AO2',
        'AO3',
        'AO4',
        'AO5',
        'AO6',
        'AO7',
        'AO8',
        'AWBG',
        'BSW',
        'DBA',
        'DBH',
        'DBL',
        'DBS',
        'DT',
        'KVB',
        'LGO',
        'MAO',
      ],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  /////////////////////////////////////////
  // PGB Vervoer naar dagbesteding ////////
  /////////////////////////////////////////
  {
    assign: {
      maCategorie: ['C-03'],
      maActies: ['stopzetten-niet-via-formulier'],
    },
    'include.every': {
      leveringsVorm: 'PGB',
      isActueel: true,
      productsoortCode: ['VVD'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  {
    assign: {
      maCategorie: ['C-03'],
      maActies: ['stopzetten'],
    },
    'include.every': {
      leveringsVorm: 'ZIN',
      isActueel: true,
      productsoortCode: ['VVD'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  /////////////////////////////
  // Hulpmiddelen (ZIN) ///////
  /////////////////////////////
  {
    assign: {
      maCategorie: ['D-01'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      leveringsVorm: 'ZIN',
      isActueel: true,
      productsoortCode: [
        'AAN',
        'AUT',
        'GBW',
        'FIE',
        'ROL',
        'SCO',
        'OVE',
        'RWD',
        'RWT',
      ],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  {
    assign: {
      maCategorie: ['D-01'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      leveringsVorm: 'PGB',
      isActueel: true,
      productIdentificatie: ['10', '12120', '13H07', '12H01', '12H02'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  /////////////////////////////
  // Hulpmiddelen (PGB) ///////
  /////////////////////////////
  {
    assign: {
      maCategorie: ['D-02'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      leveringsVorm: 'PGB',
      isActueel: true,
      productsoortCode: ['AAN', 'FIE', 'ROL', 'SCO', 'OVE', 'RWD', 'RWT'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  ////////////////////////////////////////
  // Woonruimte aanpassingen (ZIN) ///////
  ////////////////////////////////////////
  {
    assign: {
      maCategorie: ['D-03'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      leveringsVorm: 'ZIN',
      isActueel: true,
      productsoortCode: ['WGW', 'WRA', 'WRA2', 'WRA3', 'WRA5', 'OVW'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  //////////////////////////////////////////////////////
  // Woonruimte aanpassingen en trapliften (PGB) ///////
  //////////////////////////////////////////////////////
  {
    assign: {
      maCategorie: ['D-04'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      leveringsVorm: 'PGB',
      isActueel: true,
      productsoortCode: ['WGW', 'WRA', 'WRA2', 'WRA3', 'WRA5', 'OVW', 'WRA1'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  /////////////////////
  // Trapliften ///////
  /////////////////////
  {
    assign: {
      maCategorie: ['D-05'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      isActueel: true,
      productsoortCode: ['WRA1'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  /////////////////////////
  // Vervoerskosten ///////
  /////////////////////////
  {
    assign: {
      maCategorie: ['D-06'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      isActueel: true,
      productsoortCode: ['FIN', 'MVV', 'VVK'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  //////////////////////////////////
  // Verhuiskostenvergoeding ///////
  //////////////////////////////////
  {
    assign: {
      maCategorie: ['D-07'],
      maActies: ['stopzetten-niet-via-formulier'],
    },
    'include.every': {
      isActueel: true,
      productsoortCode: ['VHK'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  /////////////////////
  // Oplaadpunt ///////
  /////////////////////
  {
    assign: {
      maCategorie: ['D-08'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      isActueel: true,
      productsoortCode: ['WRA4'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
  //////////////////////////////////////////
  // AOV aanvullend openbaar vervoer ///////
  //////////////////////////////////////////
  {
    assign: {
      maCategorie: ['E-01'],
      maActies: ['stopzetten'],
      maActieUrls: { stopzetten: maActieUrlsStopzetten },
    },
    'include.every': {
      isActueel: true,
      productsoortCode: ['AOV'],
    },
    'exclude.some': {
      productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
    },
  },
];

export const jzdVoorzieningenApiConfig: JzdApiConfig[] = [
  // // // // // // // // // // // // // // // // // //
  // Reparatieverzoek action for WRA products  // // //
  // // // // // // // // // // // // // // // // // //
  REPARATIEVERZOEK_ACTIE_CONFIG,
  REPARATIEVERZOEK_ACTIE_CONFIG_PGB,
  // // // // // // // // // //
  // Stopzetten actions // // //
  // // // // // // // // // //
  // ...STOPZETTEN_ACTIE_CONFIG,

  ...jzdVoorzieningActiesConfig.map((voorziening) =>
    transformStopzettenConfig(voorziening)
  ),

  /////////////////////////////
  // Leerlingenvervoer ////////
  /////////////////////////////

  // // // // // // // // // // // // // // // // // // // // // // // // //
  // No specific actions assigned, but we still want to make these items available in the API for filtering based on productgroep.
  // // // // // // // // // // // // // // // // // // // // // // // // //
  ...wmoStatusLineItemsConfig
    .filter((lineItemConfig) => {
      return lineItemConfig.isDisabled !== true;
    })
    .map((lineItemConfig) => {
      const match = {
        leveringsVorm: lineItemConfig.leveringsVorm,
        resultaat: lineItemConfig.resultaat,
        productsoortCode: lineItemConfig.productsoortCodes,
      };

      return {
        'include.every': Object.fromEntries(
          entries(match).filter(([_, value]) => typeof value !== 'undefined')
        ) as JzdApiConfig['include.every'],
        assign: {
          maProductgroep: lineItemConfig.productgroep,
        },
        'exclude.some': {
          productIdentificatie: PRODUCT_IDS_EXCLUDED_FROM_ACTIONS,
        },
      };
    }),
] as const;

export const PICK_VOORZIENING_KEYS = [
  'id',
  'titel',
  'procesIdentificatie',
  'procesMeldingIdentificatie',
  'beschikkingNummer',
  'productIdentificatie',
  'productsoortCode',
  'beschiktProductIdentificatie',
  'datumAanvraag',
  'datumBesluit',
  'datumBeginLevering',
  'datumEindeLevering',
  'datumIngangGeldigheid',
  'datumEindeGeldigheid',
  'datumOpdrachtLevering',
  'leverancier',
  'leverancierIdentificatie',
  'leveringsVorm',
  'resultaat',
  'maActies',
  'maCategorie',
  'maProductgroep',
  'maActieUrls',
] as (keyof ZorgnedAanvraagTransformedWithMaApiProps)[];
