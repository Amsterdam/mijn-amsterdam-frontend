import { generatePath } from 'react-router';

import type { LeerlingenvervoerVoorzieningFrontend } from '../../../../../../server/services/jzd/jeugd/jeugd.ts';
import type {
  ThemaConfigBase,
  WithDetailPage,
  WithListPage,
} from '../../../../../../universal/types/thema-types.ts';
import type { DisplayProps } from '../../../../../components/Table/TableV2.types.ts';
import { isEnabled } from '../../../config/feature-toggles.ts';

const THEMA_TITLE = 'Onderwijs en Jeugd';
const THEMA_ID = 'JEUGD';

const detailRouteBase = '/jeugd/voorziening';

type ThemaConfigJeugd = ThemaConfigBase & WithListPage & WithDetailPage;

export const themaConfig: ThemaConfigJeugd = {
  id: THEMA_ID,
  title: THEMA_TITLE,
  redactedScope: 'full',
  profileTypes: ['private'],
  route: {
    path: '/jeugd',
    documentTitle: `Overzicht | ${THEMA_TITLE}`,
    trackingUrl: null,
  },
  featureToggle: {
    active: true,
  },
  uitlegPageSections: [
    {
      title: THEMA_TITLE,
      listItems: [
        'Openbaar vervoer abonnement',
        'Openbaar vervoer vergoeding',
        'Eigen vervoer',
        'Fietsvergoeding',
        'Aangepast individueel vervoer',
        'Aangepast groepsvervoer',
      ],
    },
  ],
  pageLinks: [
    {
      to: 'https://www.amsterdam.nl/onderwijs/leerlingenvervoer/leerlingenvervoer-aanvragen/',
      title: 'Lees hier meer over Leerlingenvervoer',
    },
  ],
  listPage: {
    route: {
      path: '/jeugd/lijst/:kind/:page?',
      documentTitle: THEMA_TITLE,
      trackingUrl: null,
    },
  },
  detailPage: {
    route: {
      path: `${detailRouteBase}/:voorziening/:id`,
      documentTitle: `Voorziening | ${THEMA_TITLE}`,
      trackingUrl: (params) =>
        `${detailRouteBase}/${params?.voorziening ?? ''}`,
    },
  },
} as const;

const displayProps: DisplayProps<LeerlingenvervoerVoorzieningFrontend> = {
  enableMobileListView: true,
  props: {
    detailLinkComponent: 'Voorziening',
    displayStatus: 'Status',
    statusDateFormatted: 'Datum',
  },
  colWidths: {
    large: ['50%', '25%', '25%'],
    small: ['100%', '0', '0'],
  },
};

const displayPropsHuidigeVoorzieningen: DisplayProps<LeerlingenvervoerVoorzieningFrontend> =
  {
    enableMobileListView: true,
    props: {
      detailLinkComponent: 'Voorziening',
      statusDateFormatted: 'Datum',
    },
    colWidths: {
      large: ['75%', '25%'],
      small: ['100%', '0', '0'],
    },
  };

const displayPropsInBehandeling: DisplayProps<LeerlingenvervoerVoorzieningFrontend> =
  {
    enableMobileListView: true,
    props: {
      detailLinkComponent: 'Ontvangen op / voorziening',
      displayStatus: 'Status',
      statusDateFormatted: 'Laatst bijgewerkt op',
    },
    colWidths: {
      large: ['50%', '25%', '25%'],
      small: ['100%', '0', '0'],
    },
  };

export const listPageParamKind = {
  pending: 'voorziening-in-behandeling',
  actual: 'huidige-voorzieningen',
  historic: 'eerdere-en-afgewezen-voorzieningen',
} as const;

type ListPageParamKey = keyof typeof listPageParamKind;
export type ListPageParamKind = (typeof listPageParamKind)[ListPageParamKey];

export const listPageTitle = {
  [listPageParamKind.pending]: 'Voorzieningen in behandeling',
  [listPageParamKind.actual]: 'Huidige voorzieningen',
  [listPageParamKind.historic]: 'Eerdere en afgewezen voorzieningen',
} as const;

const hasPendingTable = isEnabled('JZD.llvInBehandeling');

export const tableConfig = {
  ...(hasPendingTable
    ? {
        [listPageParamKind.pending]: {
          title: listPageTitle[listPageParamKind.pending],
          filter: (regeling: LeerlingenvervoerVoorzieningFrontend) =>
            !regeling.decision,
          displayProps: displayPropsInBehandeling,
          listPageRoute: generatePath(themaConfig.listPage.route.path, {
            kind: listPageParamKind.pending,
            page: null,
          }),
          maxItems: 5,
          textNoContent: 'U heeft geen voorzieningen in behandeling.',
        },
      }
    : {}),
  [listPageParamKind.actual]: {
    title: listPageTitle[listPageParamKind.actual],
    filter: (regeling: LeerlingenvervoerVoorzieningFrontend) =>
      regeling.isActual && !!regeling.decision,
    displayProps: displayPropsHuidigeVoorzieningen,
    listPageRoute: generatePath(themaConfig.listPage.route.path, {
      kind: listPageParamKind.actual,
      page: null,
    }),
    maxItems: 5,
    textNoContent: 'U heeft geen huidige voorzieningen.',
  },
  [listPageParamKind.historic]: {
    title: listPageTitle[listPageParamKind.historic],
    filter: (regeling: LeerlingenvervoerVoorzieningFrontend) =>
      !regeling.isActual && !!regeling.decision,
    listPageRoute: generatePath(themaConfig.listPage.route.path, {
      kind: listPageParamKind.historic,
      page: null,
    }),
    displayProps,
    maxItems: 5,
    textNoContent: 'U heeft geen eerdere en/of afgewezen voorzieningen.',
  },
} as const;
