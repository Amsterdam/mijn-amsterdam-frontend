import type {
  PageConfig,
  ThemaConfigBase,
} from '../../../../../../universal/types/thema-types.ts';
import { isEnabled } from '../../../config/feature-toggles.ts';

type WithDetailPageVvE = PageConfig<'detailPageVvE'>;

type ProfileBRPThemaConfig = ThemaConfigBase<typeof THEMA_ID_BRP> &
  WithDetailPageVvE;

type ProfileKVKThemaConfig = ThemaConfigBase<typeof THEMA_ID_KVK>;

const THEMA_ID_BRP = 'BRP' as const;
const THEMA_ID_KVK = 'KVK' as const;
const THEMA_TITLE_BRP = 'Mijn gegevens' as const;
const THEMA_TITLE_KVK = 'Mijn onderneming' as const;

export const themaConfig = {
  [THEMA_ID_BRP]: {
    id: THEMA_ID_BRP,
    title: THEMA_TITLE_BRP,
    featureToggle: {
      active: true,
      vveActive: isEnabled('WONEN.vve'),
      vveMonumentstatusActive: isEnabled('WONEN.vve.monumentstatus'),
      enableZWDZaken: isEnabled('WONEN.vve.zaken'),
      get aantalBewonersOpAdresTonenActive(): boolean {
        return (
          themaConfig[THEMA_ID_BRP].featureToggle.active &&
          isEnabled('BRP.aantalBewonersOpAdresTonen')
        );
      },
    },
    profileTypes: ['private'],
    redactedScope: 'content',
    pageLinks: [],
    uitlegPageSections: [
      {
        title: THEMA_TITLE_BRP,
        listItems: ['Uw inschrijving bij de gemeente'],
      },
    ],
    route: {
      path: '/persoonlijke-gegevens',
      documentTitle: `${THEMA_TITLE_BRP} | Mijn Amsterdam`,
      trackingUrl: null,
    },
    detailPageVvE: {
      route: {
        path: '/persoonlijke-gegevens/vve',
        documentTitle: `Mijn VvE | Mijn Amsterdam`,
        trackingUrl: null,
      },
    },
  } satisfies ProfileBRPThemaConfig,

  [THEMA_ID_KVK]: {
    id: THEMA_ID_KVK,
    title: THEMA_TITLE_KVK,
    featureToggle: {
      active: true,
    },
    profileTypes: ['commercial'], //TODO MIJN-13416: 'private' kunnen we nu niet tonen omdat we geen kvk gegevens voor particulieren ontvangen. 'private' kan weer worden toegevoegd als deze toegang hersteld is.
    redactedScope: 'content',
    pageLinks: [
      {
        to: 'https://www.kvk.nl/inschrijven-en-wijzigen/wijziging-doorgeven/',
        title: 'Geef wijzigingen door aan de Kamer van Koophandel',
      },
    ],
    uitlegPageSections: [
      {
        title: THEMA_TITLE_KVK,
        listItems: ['Uw inschrijving in het handelsregister'],
      },
    ],
    route: {
      path: '/gegevens-handelsregister',
      documentTitle: `${THEMA_TITLE_KVK} | Mijn Amsterdam`,
      trackingUrl: null,
    },
  } satisfies ProfileKVKThemaConfig,
};

export const profileLinks = {
  CHANGE_PERSONAL_DATA:
    'https://www.amsterdam.nl/burgerzaken/fouten-gegevens-laten-aanpassen/',
  CHANGE_RESIDENT_COUNT:
    'https://www.amsterdam.nl/burgerzaken/verhuizen-inschrijving-briefadres/onjuiste-inschrijving-adres-melden/',
  REPORT_RELOCATION:
    'https://www.amsterdam.nl/verhuizing-binnen-of-naar-amsterdam-doorgeven',
};

export const BRP_LABEL_AANTAL_INGESCHREVEN_PERSONEN = 'Ingeschreven personen';
