import { useMemo } from 'react';

import { useParams } from 'react-router';

import type {
  AfisFacturenOverviewResponse,
  AfisFactuurStateFrontend,
  AfisVestiging,
} from '../../../../../../server/services/afis/afis-types.ts';
import type { LinkProps } from '../../../../../../universal/types/App.types.ts';
import { isLoading } from '../../../../../helpers/api.ts';
import { useAppStateStore } from '../../../../../hooks/useAppStateStore.ts';
import { useProfileTypeValue } from '../../../../../hooks/useProfileType.ts';
import { useThemaBreadcrumbs } from '../../../../../hooks/useThemaBreadcrumbs.ts';
import {
  AFIS_VESTIGING_SELECTION_TITLE,
  getAfisVestigingPath,
  themaConfig,
} from './Afis-thema-config.ts';

/**
 * The vestiging context of the current Facturen en betalen page.
 *
 * Private users have no vestigingen and keep using the routes of `themaConfig`.
 * Commercial users choose a vestiging on the selection page (thema root) when they have more than one,
 * the vestiging is part of the url so it survives refresh and direct navigation.
 */
export function useAfisVestigingContext() {
  const AFIS = useAppStateStore((state) => state.AFIS);
  const profileType = useProfileTypeValue();
  const { vestiging: vestigingParam } = useParams<{ vestiging?: string }>();

  const isCommercial = profileType === 'commercial';
  const vestigingen = AFIS.content?.vestigingen ?? [];
  const vestiging =
    (vestigingParam &&
      vestigingen.find((vestiging) => vestiging.id === vestigingParam)) ||
    null;
  const isAfisLoaded = AFIS.status === 'OK' && !isLoading(AFIS);

  return {
    AFIS,
    isCommercial,
    vestigingen,
    vestiging,
    vestigingParam: vestigingParam ?? null,
    hasMultipleVestigingen: vestigingen.length > 1,
    /** A vestiging in the url that does not exist or that this login is not authorized for. */
    isVestigingNotFound:
      !!vestigingParam && isAfisLoaded && (!isCommercial || !vestiging),
    /** The thema root: the selection page for commercial users with multiple vestigingen. */
    selectionPath: themaConfig.route.path,
    overviewPath: vestiging
      ? getAfisVestigingPath(themaConfig.route.path, vestiging.id)
      : themaConfig.route.path,
  };
}

/**
 * Breadcrumbs for Facturen en betalen pages.
 * - Private users: unchanged.
 * - Commercial users with multiple vestigingen: selection page, then the vestiging overview.
 * - Commercial users with one vestiging: only the vestiging overview, titled as the thema.
 */
export function useAfisBreadcrumbs(
  pageType: 'overview' | 'subpage'
): LinkProps[] | undefined {
  const themaBreadcrumbs = useThemaBreadcrumbs(themaConfig.id);
  const { vestiging, hasMultipleVestigingen, overviewPath, selectionPath } =
    useAfisVestigingContext();

  if (!vestiging) {
    return pageType === 'overview' ? undefined : themaBreadcrumbs;
  }

  const selectionBreadcrumb: LinkProps[] = hasMultipleVestigingen
    ? [{ to: selectionPath, title: AFIS_VESTIGING_SELECTION_TITLE }]
    : [];

  if (pageType === 'overview') {
    return hasMultipleVestigingen ? selectionBreadcrumb : undefined;
  }

  // Keep extra breadcrumbs (e.g. "Lijst" when coming from a list page).
  const [, ...additionalBreadcrumbs] = themaBreadcrumbs;

  return [
    ...selectionBreadcrumb,
    {
      to: overviewPath,
      title: hasMultipleVestigingen ? vestiging.title : themaConfig.title,
    },
    ...additionalBreadcrumbs,
  ];
}

const STATES: AfisFactuurStateFrontend[] = [
  'open',
  'afgehandeld',
  'overgedragen',
];

/** Combines the invoice overviews of all vestigingen, e.g. for invoices shown outside of this thema. */
export function useAfisFacturenAllVestigingen(vestigingen: AfisVestiging[]) {
  return useMemo(() => {
    if (!vestigingen.length) {
      return { facturen: null, failedStates: [] };
    }
    const failedStates = STATES.filter((state) =>
      vestigingen.some((vestiging) => vestiging.failedStates.includes(state))
    );
    const facturen = Object.fromEntries(
      STATES.map((state) => [
        state,
        {
          state,
          count: vestigingen.reduce(
            (sum, vestiging) => sum + (vestiging.facturen?.[state]?.count ?? 0),
            0
          ),
          facturen: vestigingen.flatMap(
            (vestiging) => vestiging.facturen?.[state]?.facturen ?? []
          ),
        },
      ])
    ) as AfisFacturenOverviewResponse;
    return { facturen, failedStates };
  }, [vestigingen]);
}
