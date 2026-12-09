import { themaConfig } from '../../../client/apps/bob/pages/Thema/Afis/Afis-thema-config.ts';
import {
  apiDependencyError,
  apiSuccessResult,
} from '../../../universal/helpers/api.ts';
import {
  type MyNotification,
  NOTIFICATION_SORTPRIORITY,
} from '../../../universal/types/App.types.ts';
import type { AuthProfileAndToken } from '../../auth/auth-types.ts';
import { sanitizeStringTemplate } from '../../helpers/text.ts';
import { fetchIsKnownInAFIS } from './afis.ts';
import type { AfisFactuur, AfisFactuurStatus } from './afis-types.ts';

const facturenOpen: AfisFactuurStatus[] = [
  'openstaand',
  'gedeeltelijke-betaling',
  'herinnering',
  'handmatig-betalen',
];

export function createAfisFacturenNotification(
  facturen: AfisFactuur[]
): MyNotification | null {
  const openFacturen = facturen.filter((factuur) =>
    facturenOpen.includes(factuur.status)
  );

  if (!openFacturen.length) {
    return null;
  }

  const openFacturenCount = openFacturen.length;
  const openFacturenHerinneringCount = openFacturen.filter(
    (factuur) => factuur.status === 'herinnering'
  ).length;

  const title = 'Betaal tijdig om extra kosten te voorkomen';
  const isMulti = openFacturenHerinneringCount > 1;
  const description = sanitizeStringTemplate(`
    U heeft ${openFacturenCount} openstaande facturen.
    ${openFacturenHerinneringCount ? `Van ${openFacturenHerinneringCount} ${isMulti ? 'facturen' : 'factuur'} heeft u inmiddels een herinnering ontvangen per e-mail of post.` : ''}
  `);

  const cta = 'Bekijk uw openstaande facturen';
  const linkTo = themaConfig.route.path;

  // Uses the most recent published open or paid factuur.
  // Using only the latest open factuur would cause the datePublished to change
  // to an earlier date when that factuur is paid while older ones remain open.
  const mostRecentDatePublished = facturen
    .map((factuur) => factuur.datePublished ?? '')
    .reduce((latest, factuurDatePublished) => {
      return factuurDatePublished > latest ? factuurDatePublished : latest;
    });

  return {
    id: `facturen-open-notification`,
    datePublished: mostRecentDatePublished,
    sortPriority: NOTIFICATION_SORTPRIORITY.high,
    hideDatePublished: true,
    themaID: themaConfig.id,
    themaTitle: themaConfig.title,
    title,
    description,
    link: {
      to: linkTo,
      title: cta,
    },
  };
}

function createAfisFacturenUnavailableNotification(): MyNotification {
  return {
    id: 'facturen-open-notification',
    themaID: themaConfig.id,
    themaTitle: themaConfig.title,
    title: 'Aantal openstaande facturen niet beschikbaar',
    description:
      'Wij kunnen het totale aantal openstaande facturen nu niet tonen. Probeer het later opnieuw.',
    datePublished: new Date().toISOString(),
    hideDatePublished: true,
    sortPriority: NOTIFICATION_SORTPRIORITY.high,
    link: { to: themaConfig.route.path, title: 'Bekijk uw facturen' },
  };
}

/**
 * One notification that summarizes the open invoices of every account the current login is authorized for.
 * The link goes to the thema root, which shows the vestiging selection when there is more than one vestiging.
 */
export async function fetchAfisNotifications(
  authProfileAndToken: AuthProfileAndToken
) {
  const afisKnownResponse = await fetchIsKnownInAFIS(authProfileAndToken);

  if (afisKnownResponse.status === 'ERROR') {
    return apiDependencyError({ afis: afisKnownResponse });
  }

  const vestigingen = afisKnownResponse.content?.vestigingen;

  // Never present a partial total: when the open invoices of any vestiging are missing, say so instead.
  if (vestigingen?.some(({ failedStates }) => failedStates.includes('open'))) {
    return apiSuccessResult({
      notifications: [createAfisFacturenUnavailableNotification()],
    });
  }

  const facturen = vestigingen
    ? vestigingen.flatMap(({ facturen }) => facturen?.open?.facturen ?? [])
    : (afisKnownResponse.content?.facturen?.open?.facturen ?? []);
  const notification = createAfisFacturenNotification(facturen);

  return apiSuccessResult({
    notifications: notification ? [notification] : [],
  });
}
