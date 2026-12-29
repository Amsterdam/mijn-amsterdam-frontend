import type { ThemaConfigBase } from '../../../../../../universal/types/thema-types.ts';

export const links = {
  AFVAL: 'https://www.amsterdam.nl/afval/',
  AFVAL_COMMERCIAL: 'https://www.amsterdam.nl/afval-hergebruik/bedrijfsafval/',
  AFVAL_MELDING_FORMULIER: 'https://www.amsterdam.nl/afvalwijzer',
  AFVAL_MELDING: 'https://www.amsterdam.nl/een-melding-doen',
  AFVALCONTAINERS_KAART: 'https://kaart.amsterdam.nl/afvalcontainers',
};

export const AFVALCONTAINERS_MAP_LAYER_IDS =
  '12491,12492,12493,12495,13698,12497,12496';

const THEMA_ID = 'AFVAL';
const THEMA_TITLE = 'Afval';

type AfvalThemaConfig = ThemaConfigBase;

export const themaConfig: AfvalThemaConfig = {
  id: THEMA_ID,
  title: THEMA_TITLE,
  profileTypes: ['private', 'commercial'],
  redactedScope: 'none',
  route: {
    path: '/afval',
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
        'Informatie over afval laten ophalen en wegbrengen in uw buurt',
      ],
    },
  ],
  pageLinks: [], // Unused, but an alternative is used. Later on we dynamically select the right links.
};
