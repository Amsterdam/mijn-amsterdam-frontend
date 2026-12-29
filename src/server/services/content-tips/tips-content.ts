import { themaConfig as themaAfval } from '../../../client/apps/bob/pages/Thema/Afval/Afval-thema-config.ts';
import { themaConfig as hliThemaConfig } from '../../../client/apps/bob/pages/Thema/HLI/HLI-thema-config.ts';
import { themaConfig as inkomenThemaConfig } from '../../../client/apps/bob/pages/Thema/Inkomen/Inkomen-thema-config.ts';
import { themaConfig as profileThemaConfig } from '../../../client/apps/bob/pages/Thema/Profile/Profile-thema-config.ts';
import { themaConfig as toeristischeVerhuurThemaConfig } from '../../../client/apps/bob/pages/Thema/ToeristischeVerhuur/ToeristischeVerhuur-thema-config.ts';
import { featureToggle as buurtFeatureToggle } from '../../../client/components/MyArea/MyArea-thema-config.ts';
import {
  hasBijstandsuitkering,
  hasBnBVergunning,
  hasKidsBetweenAges,
  hasKidsBornBetweenDates,
  hasOldestKidBornFrom2016,
  hasStadspasGroeneStip,
  hasToeristicheVerhuurVergunningen,
  hasTozo,
  hasValidRecentStadspasRequest,
  hasVerhuurRegistrations,
  is18OrOlderOnElectionDay,
  isBetweenAges,
  isLivingInAmsterdamLessThanNumberOfDays,
  isMarriedOrLivingTogether,
  isMokum,
  isReceivingSubsidy,
  not,
  or,
  previouslyLivingInAmsterdam,
} from './predicates.ts';
import type { ContentTipSource } from './tip-types.ts';

const DAYS = 90;

export const contentTips: ContentTipSource[] = [
  {
    id: 'mijn-10',
    active: buurtFeatureToggle.active,
    dateActiveStart: null,
    dateActiveEnd: null,
    datePublished: '2019-08-18',
    title: 'Tip: Bekijk de afvalpunten in de buurt',
    profileTypes: ['private'],
    themaID: themaAfval.id,
    description: 'Kijk waar het dichtstbijzijnde Afvalpunt is.',
    predicates: [isLivingInAmsterdamLessThanNumberOfDays(DAYS)],
    reason: 'U ziet deze tip omdat u in Amsterdam woont.',
    link: {
      title: 'Kijk op de kaart',
      to: '/buurt',
    },
  },
  {
    id: 'mijn-9',
    active: true,
    dateActiveStart: null,
    dateActiveEnd: '2026-03-19',
    datePublished: '2026-02-03',
    title: 'Tip: Stembureaus in Amsterdam',
    profileTypes: ['private'],
    themaID: profileThemaConfig.BRP.id,
    description:
      'U kunt alle stembureaus in Amsterdam vinden via de onderstaande link. Om in te zoomen op uw buurt, voert u na het openen van de link uw postcode of adres in.',
    predicates: [isMokum, is18OrOlderOnElectionDay],
    reason:
      'U ziet deze tip omdat u in Amsterdam woont en 18 jaar of ouder bent op de dag van de verkiezingen.',
    link: {
      title: 'Kijk voor de stembureaus bij u in de buurt op de kaart',
      to: 'https://stembureaus.amsterdam.nl/map',
    },
  },
  {
    id: 'mijn-11',
    active: true,
    dateActiveStart: null,
    dateActiveEnd: null,
    datePublished: '2019-10-22',
    title: 'Tip: Op stap met uw Stadspas',
    profileTypes: ['private'],
    themaID: hliThemaConfig.id,
    themaTitle: hliThemaConfig.title,
    description: 'Haalt u alles uit uw Stadspas?',
    reason: 'U ziet deze tip omdat u een Stadspas hebt aangevraagd.',
    predicates: [hasValidRecentStadspasRequest],
    link: {
      title: 'Bekijk de aanbiedingen',
      to: 'https://stadspas.amsterdam.nl/acties',
    },
  },

  {
    id: 'mijn-23',
    owner: '',
    dateActiveStart: '2020-11-16',
    dateActiveEnd: '2021-11-16',
    active: true,
    datePublished: '2020-11-25',
    title: 'Tip: Download de 020werkt-app',
    themaID: inkomenThemaConfig.id,
    profileTypes: ['private', 'commercial'],
    description:
      'Via de 020werkt-app krijgt u informatie  over werk, inkomen en meedoen in de wijk. De app is gratis, anoniem en makkelijk in gebruik.',
    predicates: [
      or([hasValidRecentStadspasRequest, hasTozo, hasBijstandsuitkering]),
    ],
    reason: 'U ziet deze tip omdat u TOZO, stadspas of bijstandsuitkering hebt',
    link: {
      title: 'Bekijk het filmpje',
      to: 'https://vimeo.com/436735156',
    },
  },
  {
    id: 'mijn-25',
    owner: '',
    dateActiveStart: '2021-01-01',
    dateActiveEnd: '2021-12-31',
    active: true,
    datePublished: '2020-11-26',
    title: 'Tip: Sporten met korting',
    themaID: hliThemaConfig.id,
    themaTitle: hliThemaConfig.title,
    profileTypes: ['private'],
    description:
      'Met de Stadspas krijgt u maximaal € 300 korting op een sportabonnement voor uw kind.',
    predicates: [
      hasValidRecentStadspasRequest,
      hasKidsBetweenAges({ from: 2, to: 17 }),
    ],

    reason:
      'U ziet deze tip omdat u een Stadspas hebt en u een kind tussen de 2 en 18 hebt.',
    link: {
      title: 'Kies een sportvereniging',
      to: 'https://stadspas.amsterdam.nl/tegoed-en-meer/sportvergoeding-jeugd',
    },
  },
  {
    id: 'mijn-26',
    owner: '',
    dateActiveStart: '2020-11-16',
    dateActiveEnd: '2021-11-16',
    active: true,
    datePublished: '2020-12-20',
    title: 'Tip: Hulp bij geldproblemen',
    themaID: inkomenThemaConfig.id,
    profileTypes: ['private', 'commercial'],
    description:
      'Is uw inkomen te laag om alle rekeningen te betalen of heeft u schulden? Meld u aan voor gratis hulp',
    predicates: [
      or([hasValidRecentStadspasRequest, hasTozo, hasBijstandsuitkering]),
    ],
    reason: 'U ziet deze tip omdat u TOZO, stadspas of bijstandsuitkering hebt',
    link: {
      title: 'Vind hulp bij u in de buurt',
      to: 'https://www.buurtteamamsterdam.nl/',
    },
  },
  {
    id: 'mijn-16',
    owner: '',
    dateActiveStart: null,
    dateActiveEnd: null,
    active: true,
    datePublished: '2020-07-03',
    title: 'Tip: Welkom in Amsterdam',
    themaID: profileThemaConfig.BRP.id,
    profileTypes: ['private'],
    description:
      'U woont in Amsterdam, welkom! Blijf op de hoogte van de producten en diensten die u heeft bij de gemeente Amsterdam.nl.',
    predicates: [
      isLivingInAmsterdamLessThanNumberOfDays(DAYS),
      not(previouslyLivingInAmsterdam),
    ],
    reason: 'U ziet deze tip omdat u in Amsterdam woont.',
    link: {
      title: 'Lees meer in deze nieuwsbrief',
      to: 'https://www.amsterdam.nl/nieuwsbrief/',
    },
  },
  {
    id: 'mijn-44',
    owner: '',
    dateActiveStart: '2024-01-01',
    dateActiveEnd: '2024-12-31',
    active: true,
    datePublished: '2024-04-04',
    title: 'Overgangsregeling: achternaam van kind kiezen',
    themaID: profileThemaConfig.BRP.id,
    profileTypes: ['private'],
    description:
      'Op 1 januari 2024 is de wet Gecombineerde achternaam ingegaan. In 2024 is hiervoor een overgangsregeling. Dit betekent dat u als ouders de achternaam van uw kinderen kunt wijzigen naar een combinatie van allebei uw achternamen.',
    predicates: [hasOldestKidBornFrom2016, isMarriedOrLivingTogether],
    reason:
      'U ziet deze tip omdat uw oudste kind geboren is tussen 1 januari 2016 - 31 december 2023 en u gehuwd bent of een geregisterd partnerschap hebt.',
    link: {
      title: 'Hoe vraagt u het aan?',
      to: 'https://www.amsterdam.nl/achternaam-kind-kiezen',
    },
  },
  {
    id: 'mijn-28',
    owner: '',
    dateActiveStart: null,
    dateActiveEnd: null,
    active: false,
    datePublished: '2021-02-02',
    title: 'Tip: Breng je basis op orde',
    themaID: inkomenThemaConfig.id,
    profileTypes: ['private'],
    description:
      'Met Ping Ping weet je precies wat je moet regelen als je 18 wordt, gaat werken, gaat studeren of op jezelf gaat wonen.',
    predicates: [isBetweenAges({ from: 17, to: 18 })],
    reason:
      'Je ziet deze tip omdat je net 18 bent geworden of binnenkort 18 wordt',
    link: {
      title: 'Download de app',
      to: 'https://pingping.amsterdam.nl/',
    },
  },
  {
    id: 'mijn-33',
    owner: '',
    dateActiveStart: null,
    dateActiveEnd: '2023-12-31',
    active: true,
    datePublished: '2023-10-15',
    title: 'Tip: Particuliere vakantieverhuur',
    themaID: toeristischeVerhuurThemaConfig.id,
    profileTypes: ['private'],
    description:
      'Bij vakantieverhuur moet u naast het eenmalige registratienummer ook jaarlijks een vergunning bij de gemeente aanvragen. Ook moet u iedere keer dat u de woning verhuurt dit bij ons melden.',
    predicates: [
      hasToeristicheVerhuurVergunningen,
      not(hasVerhuurRegistrations),
    ],
    reason: 'U ziet deze tip omdat u een vergunning vakantieverhuur hebt',
    link: {
      title: 'U leest hier wat de voorwaarden zijn',
      to: 'https://www.amsterdam.nl/vakantieverhuur',
    },
  },

  {
    id: 'mijn-35',
    owner: '',
    dateActiveStart: null,
    dateActiveEnd: '2022-12-31',
    active: true,
    datePublished: '2021-06-15',
    title: 'Tip: Bed & breakfast',
    themaID: toeristischeVerhuurThemaConfig.id,
    profileTypes: ['private'],
    description:
      'Vanaf 1 april 2021 moet u naast een vergunning ook een registratienummer aanvragen voor een bed & breakfast.',
    predicates: [hasBnBVergunning, not(hasVerhuurRegistrations), isMokum],
    reason: 'U ziet deze tip omdat u een Vergunning bed & breakfast hebt',
    link: {
      title: 'U leest hier wat de voorwaarden zijn',
      to: 'https://www.amsterdam.nl/vergunning-aanvragen-voor-bed-breakfast',
    },
  },
  {
    id: 'mijn-36',
    owner: '',
    dateActiveStart: '2021-08-01',
    dateActiveEnd: '2021-12-31',
    active: true,
    datePublished: '2021-08-01',
    title: 'Tip: Sportvergoeding voor kinderen',
    themaID: inkomenThemaConfig.id,
    profileTypes: ['private'],
    description:
      'Heeft u moeite om sportactiviteiten voor uw kind te betalen? Regel de vergoeding via Stichting SINA (Samen is niet alleen).',
    predicates: [not(hasStadspasGroeneStip), isReceivingSubsidy],
    reason: 'u heeft een bijstand, TOZO of TONK en geen Stadspas Groene Stip',
    link: {
      title: 'Vraag direct vergoeding aan',
      to: 'https://www.stichtingsina.nl/sport/',
    },
  },
  {
    id: 'mijn-42',
    owner: '',
    dateActiveStart: '2023-07-22',
    dateActiveEnd: '2023-11-30',
    active: true,
    datePublished: '2023-07-28',
    title: 'Tip: Gratis openbaar vervoer voor kinderen',
    predicates: [hasKidsBetweenAges({ from: 4, to: 11 }), isMokum],
    profileTypes: ['private'],
    isNotification: true,
    themaID: inkomenThemaConfig.id,
    description:
      'Kinderen van 4 tot en met 11 jaar kunnen van 22 juli tot en met 30 november gratis reizen met het openbaar vervoer in Amsterdam. Elk kind heeft een ov-chipkaart nodig.',
    reason:
      'U ziet deze tip omdat u kinderen heeft in de leeftijd van 4 t/m 11 en woonachtig bent in Amsterdam.',
    link: {
      title: 'Hoe vraag je het aan?',
      to: 'https://www.amsterdam.nl/verkeer-vervoer/kinderen-gratis-openbaar-vervoer/',
    },
  },

  {
    id: 'mijn-48',
    owner: '',
    dateActiveStart: '2024-07-01',
    dateActiveEnd: '2025-01-04',
    active: true,
    datePublished: '2024-07-01',
    title: 'Gratis openbaar vervoer voor kinderen',
    themaID: inkomenThemaConfig.id,
    profileTypes: ['private'],
    description:
      'Amsterdamse kinderen van 4 tot en met 11 jaar kunnen van 20 juli 2024 tot en met 4 januari 2025 gratis reizen met het openbaar vervoer van GVB in Amsterdam. U kunt het gratis reizen voor uw kind vanaf 1 juli 2024 aanvragen.',
    predicates: [hasKidsBetweenAges({ from: 4, to: 11 }), isMokum],
    reason:
      'U ziet deze tip omdat u kinderen heeft in de leeftijd van 4 tot en met 11 en in Amsterdam woont.',
    link: {
      title: 'Hoe vraagt u het aan?',
      to: 'https://www.amsterdam.nl/verkeer-vervoer/kinderen-gratis-openbaar-vervoer/#h24924a59-2782-410a-b9fd-d56aedabbdf2',
    },
  },
  {
    id: 'mijn-58',
    owner: '',
    dateActiveStart: '2024-07-01',
    dateActiveEnd: '2025-01-04',
    active: true,
    datePublished: '2024-07-01',
    title: 'Gratis openbaar vervoer voor kinderen',
    themaID: inkomenThemaConfig.id,
    profileTypes: ['private'],
    description:
      'Je kunt van 20 juli 2024 tot en met 4 januari 2025 gratis reizen met het openbaar vervoer van GVB in Amsterdam. Hiervoor heb je een ov-chipkaart nodig. Gratis reizen kun je vanaf 1 juli 2024 aanvragen.',
    predicates: [isBetweenAges({ from: 4, to: 11 }), isMokum],
    reason:
      'Je ziet deze tip omdat je de leeftijd heb tussen de 4 en 12 jaar en woonachtig bent in Amsterdam',
    link: {
      title: 'Hoe vraag je het aan?',
      to: 'https://www.amsterdam.nl/verkeer-vervoer/kinderen-gratis-openbaar-vervoer/#h24924a59-2782-410a-b9fd-d56aedabbdf2',
    },
  },

  {
    id: 'mijn-65',
    owner: '',
    dateActiveStart: null,
    dateActiveEnd: null,
    active: true,
    datePublished: '2025-06-05',
    title: 'Uw kind wordt of is 18 jaar',
    themaID: profileThemaConfig.BRP.id,
    profileTypes: ['private'],
    description:
      'Wanneer je kind 18 wordt, verandert er veel in zijn of haar leven. Er komt wat organisatie bij kijken.',
    predicates: [hasKidsBetweenAges({ from: 17, to: 18 })],
    reason:
      'U ziet deze tip omdat u een kind heeft dat 18 jaar is of binnenkort 18 jaar wordt.',
    link: {
      title: 'Bekijk hier een overzicht van de belangrijkste dingen',
      to: 'https://www.amsterdam.nl/jeugdhulp/word-18/',
    },
  },
  {
    id: 'mijn-66',
    owner: '',
    dateActiveStart: null,
    dateActiveEnd: null,
    active: true,
    datePublished: '2025-06-05',
    title: 'Je wordt of bent 18 jaar',
    themaID: profileThemaConfig.BRP.id,
    profileTypes: ['private'],
    description:
      'Er verandert veel als je 18 wordt. Je moet een aantal dingen regelen.',
    predicates: [isBetweenAges({ from: 17, to: 18 })],
    reason:
      'Je ziet deze tip omdat je 18 jaar bent of binnenkort 18 jaar wordt.',
    link: {
      title:
        'Bekijk hier een lijst van de belangrijkste dingen die je zelf kunt regelen',
      to: 'https://www.amsterdam.nl/jeugdhulp/word-18/',
    },
  },
  {
    id: 'mijn-67',
    active: true,
    dateActiveStart: '2026-11-23',
    dateActiveEnd: '2027-03-11',
    datePublished: '2026-11-23',
    owner: '',
    title: 'Tip: Meld uw kind aan voor de basisschool',
    profileTypes: ['private'],
    themaID: profileThemaConfig.BRP.id,
    description:
      'U heeft een brief ontvangen met informatie om uw kind aan te melden voor de basisschool. Doe dit voor de deadline.',
    predicates: [
      hasKidsBornBetweenDates({ from: '2023-09-01', to: '2024-08-31' }),
      isMokum,
    ],
    reason:
      'U ziet deze tip omdat uw kind geboren is tussen 1 september 2023 en 31 augustus 2024. U kunt uw kind nu aanmelden voor de basisschool. Wij kennen uw persoonlijke situatie niet. Door privacyregels mogen wij die niet bekijken. Past deze tip niet bij uw situatie? Dan hoeft u niets te doen.',
    link: {
      title: 'Kijk hier voor meer informatie en een video',
      to: 'https://schoolwijzer.amsterdam.nl/nl/po/procedure/',
    },
  },
];
