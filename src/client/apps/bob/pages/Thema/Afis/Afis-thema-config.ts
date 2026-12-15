import type { ReactNode } from 'react';

import merge from 'lodash.merge';
import { generatePath, type Params } from 'react-router';
import thenby from 'thenby';
import type { PartialDeep } from 'type-fest';

import type {
  AfisBusinessPartnerDetailsTransformed,
  AfisEMandateFrontend,
  AfisFacturenResponse,
  AfisFactuur,
  AfisFactuurState,
  AfisFactuurStateFrontend,
  AfisFactuurTermijn,
  EmandateStatusCode,
} from '../../../../../../server/services/afis/afis-types.ts';
import { dateSort } from '../../../../../../universal/helpers/date.ts';
import type {
  PageConfig,
  ThemaConfigBase,
  WithDetailPage,
  WithListPage,
} from '../../../../../../universal/types/thema-types.ts';
import type { DisplayProps } from '../../../../../components/Table/TableV2.types.ts';
import { MAX_TABLE_ROWS_ON_THEMA_PAGINA } from '../../../config/app.ts';
import {
  isEnabled,
  propagateFeatureToggles,
} from '../../../config/feature-toggles.ts';

const THEMA_ID = 'AFIS';
const THEMA_TITLE = 'Facturen en betalen';

type WithBetaalVoorkeurenPage = PageConfig<'detailPageBetaalvoorkeuren'>;
type WithEmandatenPage = PageConfig<'detailPageEMandate'>;

type AfisThemaConfig = ThemaConfigBase<typeof THEMA_ID> &
  WithListPage &
  WithDetailPage &
  WithBetaalVoorkeurenPage &
  WithEmandatenPage;

export const themaConfig = {
  id: THEMA_ID,
  title: THEMA_TITLE,
  redactedScope: 'full',
  profileTypes: ['private', 'commercial'],
  pageLinks: [
    {
      to: 'https://www.amsterdam.nl/veelgevraagd/facturen-van-de-gemeente-controleren-gegevens-wijzigen-automatische-incasso-regelen-38caa',
      title: 'Meer over betalen aan de gemeente',
    },
  ],
  route: {
    path: '/facturen-en-betalen',
    documentTitle: `Overzicht | ${THEMA_TITLE}`,
    trackingUrl: null,
  },
  uitlegPageSections: [
    {
      title: THEMA_TITLE,
      listItems: ['Overzicht van facturen', 'Betalen van facturen'],
    },
  ],
  featureToggle: propagateFeatureToggles({
    active: true,
    emandates: { active: isEnabled('AFIS.EMandates') },
    vestigingen: { active: isEnabled('AFIS.vestigingen') },
  }),

  listPage: {
    route: {
      path: '/facturen-en-betalen/facturen/lijst/:state/:page?',
      documentTitle: getAfisListPageDocumentTitle,
      trackingUrl: null,
    },
  },
  detailPage: {
    route: {
      path: '/facturen-en-betalen/factuur/:state/:factuurNummer',
      documentTitle: `Factuurgegevens | ${THEMA_TITLE}`,
      trackingUrl: null,
    },
  },
  detailPageBetaalvoorkeuren: {
    route: {
      path: '/facturen-en-betalen/betaalvoorkeuren',
      documentTitle: `Betaalvoorkeuren | ${THEMA_TITLE}`,
      trackingUrl: null,
    },
  },
  detailPageEMandate: {
    route: {
      path: '/facturen-en-betalen/betaalvoorkeuren/emandate/:id',
      documentTitle: `Incassomachtiging | ${THEMA_TITLE}`,
      trackingUrl: null,
    },
  },
} as const satisfies AfisThemaConfig;

export const AFIS_VESTIGING_ONBEKEND = 'onbekend';
export const AFIS_VESTIGING_ONBEKEND_TITLE = 'Onbekende vestiging';
export const AFIS_VESTIGING_SELECTION_TITLE = 'Kies een vestiging';
export const AFIS_VESTIGING_NEXT_PARAM = 'next';

export const AFIS_FACTUUR_STATES_FRONTEND: AfisFactuurStateFrontend[] = [
  'open',
  'afgehandeld',
  'overgedragen',
];

const AFIS_VESTIGING_ROUTE_SEGMENT = '/vestiging/:vestiging';

function toVestigingRoutePattern(path: string) {
  return path.replace(
    themaConfig.route.path,
    `${themaConfig.route.path}${AFIS_VESTIGING_ROUTE_SEGMENT}`
  );
}

export const afisVestigingRoutePatterns = {
  overview: toVestigingRoutePattern(themaConfig.route.path),
  listPage: toVestigingRoutePattern(themaConfig.listPage.route.path),
  detailPage: toVestigingRoutePattern(themaConfig.detailPage.route.path),
  betaalVoorkeuren: toVestigingRoutePattern(
    themaConfig.detailPageBetaalvoorkeuren.route.path
  ),
  eMandate: toVestigingRoutePattern(themaConfig.detailPageEMandate.route.path),
} as const;

export function getAfisVestigingPath(path: string, vestigingId: string) {
  if (!path.startsWith(themaConfig.route.path)) {
    return path;
  }
  return `${themaConfig.route.path}/vestiging/${encodeURIComponent(vestigingId)}${path.slice(themaConfig.route.path.length)}`;
}

/**
 * Returns the part of a Facturen en betalen path below the thema root, e.g. `/factuur/open/123`.
 */
export function getAfisPathWithinThema(path: string): string | null {
  const root = themaConfig.route.path;
  if (path !== root && !path.startsWith(`${root}/`)) {
    return null;
  }
  const rest = path.slice(root.length);
  if (rest.startsWith('/vestiging/') || rest === '/vestiging') {
    return null;
  }
  return rest;
}

/** `..` and `\` could lead outside the thema once the browser resolves the url. */
export function sanitizeAfisNextPath(next: string | null | undefined) {
  if (!next?.startsWith('/') || next.includes('..') || next.includes('\\')) {
    return null;
  }
  return getAfisPathWithinThema(`${themaConfig.route.path}${next}`);
}

// E-Mandates are always recurring and have a default date far in the future!
export const EMANDATE_ENDDATE_INDICATOR = '9999';

export const titleBetaalvoorkeurenPage = 'Betaalvoorkeuren';
export const titleEMandaatPage = 'Incassomachtiging';

// Themapagina
const MAX_TABLE_ROWS_ON_THEMA_PAGINA_OPEN = 5;
const MAX_TABLE_ROWS_ON_THEMA_PAGINA_TRANSFERRED =
  MAX_TABLE_ROWS_ON_THEMA_PAGINA;
const MAX_TABLE_ROWS_ON_THEMA_PAGINA_CLOSED = MAX_TABLE_ROWS_ON_THEMA_PAGINA;

const displayPropsFacturenOpen: DisplayProps<AfisFactuurFrontend> = {
  props: {
    factuurNummer: 'Factuurnummer',
    factuurNummerEl: 'Factuurnummer',
    afzender: 'Afzender',
    paymentDueDateFormatted: 'Vervaldatum',
    statusDescription: 'Status',
  },
  colWidths: {
    large: ['0', '15%', '25%', '25%', '35%'],
    small: ['auto', '0', 'auto', 'auto', '0'],
  },
  enableMobileListView: true,
};

const displayPropsFacturenAfgehandeldOfOvergedragen: DisplayProps<AfisFactuurFrontend> =
  {
    props: {
      factuurNummer: 'Factuurnummer',
      factuurNummerEl: 'Factuurnummer',
      afzender: 'Afzender',
      statusDescription: 'Status',
    },
    colWidths: {
      large: ['0', '25%', '25%', '50%'],
      small: ['0', '50%', '50%', '0'],
    },
    enableMobileListView: false,
  };

export const displayPropsTermijnenTable: DisplayProps<AfisFactuurTermijn> = {
  props: {
    term: 'Termijn',
    paymentDueDateFormatted: 'Vervaldatum',
    amountOriginalFormatted: 'Bedrag',
    paymentStatus: 'Status',
    statusDescription: 'Termijn',
  },
  colWidths: {
    large: ['10%', '25%', '20%', '45%', '0'],
    small: ['0', '0', '0', '0', '100%'],
  },
};

export const displayPropsStopMandate: DisplayProps<AfisFactuurFrontend> = {
  props: {
    factuurNummerEl: 'Factuurnummer',
    amountOriginalFormatted: 'Bedrag',
    paymentDueDateFormatted: 'Vervaldatum',
  },
  enableMobileListView: true,
};

export const listPageTitle: Record<AfisFactuurStateFrontend, string> = {
  open: 'Openstaande facturen',
  afgehandeld: 'Afgehandelde facturen',
  overgedragen:
    'Facturen in het incasso- en invorderingstraject van directie Belastingen',
};

export type AfisFactuurFrontend = Omit<AfisFactuur, 'statusDescription'> & {
  factuurNummerEl: ReactNode;
  statusDescription: ReactNode;
};

export type AfisFacturenResponseFrontend = Omit<
  AfisFacturenResponse,
  'facturen'
> & {
  facturen: AfisFactuurFrontend[];
};

export type AfisFacturenByStateFrontend = {
  [key in AfisFactuurStateFrontend]?: AfisFacturenResponseFrontend;
};

type FacturenTableConfigParams = {
  listPagePath?: string;
  mergeConfig?: {
    [key in AfisFactuurStateFrontend]?: PartialDeep<{
      title: string;
      displayProps: DisplayProps<AfisFactuurFrontend>;
      maxItems: number;
      listPageLinkLabel: string;
      listPageRoute: string;
    }>;
  };
};

export function getFacturenTableConfig(params?: FacturenTableConfigParams) {
  const { listPagePath = themaConfig.listPage.route.path, mergeConfig } =
    params || {};
  return {
    open: merge(
      {},
      {
        title: listPageTitle.open,
        displayProps: displayPropsFacturenOpen,
        maxItems: MAX_TABLE_ROWS_ON_THEMA_PAGINA_OPEN,
        listPageLinkLabel: 'Alle openstaande facturen',
        listPageRoute: generatePath(listPagePath, {
          state: 'open',
          page: null,
        }),
      },
      mergeConfig?.open
    ),
    overgedragen: merge(
      {},
      {
        title: listPageTitle.overgedragen,
        displayProps: displayPropsFacturenAfgehandeldOfOvergedragen,
        maxItems: MAX_TABLE_ROWS_ON_THEMA_PAGINA_TRANSFERRED,
        listPageLinkLabel:
          'Alle facturen in het incasso- en invorderingstraject van directie Belastingen',
        listPageRoute: generatePath(listPagePath, {
          state: 'overgedragen',
          page: null,
        }),
      },
      mergeConfig?.overgedragen
    ),
    afgehandeld: merge(
      {},
      {
        title: listPageTitle.afgehandeld,
        displayProps: displayPropsFacturenAfgehandeldOfOvergedragen,
        maxItems: MAX_TABLE_ROWS_ON_THEMA_PAGINA_CLOSED,
        listPageLinkLabel: 'Alle afgehandelde facturen',
        listPageRoute: generatePath(listPagePath, {
          state: 'afgehandeld',
          page: null,
        }),
      },
      mergeConfig?.afgehandeld
    ),
  } as const;
}

export const facturenTableConfig = getFacturenTableConfig();

export const businessPartnerDetailsLabels: DisplayProps<AfisBusinessPartnerDetailsTransformed> =
  {
    fullName: 'Debiteurnaam',
    businessPartnerId: 'Debiteurnummer',
    email: 'E-mailadres factuur',
    phone: 'Telefoonnummer',
    fullAddress: 'Adres',
  };

const displayPropsEMandates: DisplayProps<
  AfisEMandateFrontend & { displayStatusEl: ReactNode }
> = {
  detailLinkComponent: 'Afdeling gemeente',
  displayStatusEl: 'Status',
};

export const eMandateTableConfig = {
  title: `Automatische incasso's`,
  displayProps: displayPropsEMandates,
} as const;

export function getAfisListPageDocumentTitle<T extends Params<string>>(
  params: T | null
) {
  switch (params?.state) {
    case 'open':
      return `Open facturen | ${THEMA_TITLE}`;
    case 'afgehandeld':
      return `Afgehandelde facturen | ${THEMA_TITLE}`;
    case 'overgedragen':
      return `Overgedragen aan belastingen facturen | ${THEMA_TITLE}`;
    default:
      return `Facturen | ${THEMA_TITLE}`;
  }
}

export const EMANDATE_STATUS_ACTIVE: EmandateStatusCode = '1';
export const EMANDATE_SIGN_REQUEST_SUCCESS_STATUSES = [
  'payment_started',
  'paid',
];

const ONE_MINUTE_MS = 60000;
export const AFIS_EMANDATE_LONG_DURATION_THRESHOLD_MS = 10 * ONE_MINUTE_MS;

export const eMandateHistoryDisplayProps: DisplayProps<
  AfisEMandateFrontend['history'][number]
> = {
  props: {
    eMandateIdSource: 'Kenmerk',
    dateValidFromFormatted: 'Vanaf',
    dateValidToFormatted: 'Tot',
    senderName: 'Naam rekeninghouder',
    senderIBAN: 'Rekeningnummer',
  },
  colWidths: {
    large: ['15%', '15%', '15%', '25%', '30%'],
    small: ['50%', '0', '50%'],
  },
};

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
