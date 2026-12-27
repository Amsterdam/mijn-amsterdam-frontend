import { useMemo } from 'react';

import { useParams } from 'react-router';

import type {
  AfisFacturenOverviewResponse,
  AfisVestiging,
} from '../../../../../../server/services/afis/afis-types.ts';
import type { LinkProps } from '../../../../../../universal/types/App.types.ts';
import { isLoading } from '../../../../../helpers/api.ts';
import { useAppStateStore } from '../../../../../hooks/useAppStateStore.ts';
import { useThemaBreadcrumbs } from '../../../../../hooks/useThemaBreadcrumbs.ts';
import {
  AFIS_FACTUUR_STATES_FRONTEND,
  getAfisVestigingPath,
  sortAfisFacturen,
  themaConfig,
} from './Afis-thema-config.ts';

export function useAfisVestigingenData() {
  const AFIS = useAppStateStore((state) => state.AFIS);
  const { vestiging: vestigingParam } = useParams<{ vestiging?: string }>();

  const vestigingen = AFIS.content?.vestigingen ?? [];
  const vestiging =
    (vestigingParam &&
      vestigingen.find((vestiging) => vestiging.id === vestigingParam)) ||
    null;
  const isAfisLoaded = AFIS.status === 'OK' && !isLoading(AFIS);

  return {
    AFIS,
    vestigingen,
    hasVestigingen: vestigingen.length > 0,
    vestiging,
    vestigingParam: vestigingParam ?? null,
    hasMultipleVestigingen: vestigingen.length > 1,
    hasMultipleDebiteurnummers: !!vestiging && vestiging.accountCount > 1,
    isVestigingNotFound: !!vestigingParam && isAfisLoaded && !vestiging,
    selectionPath: themaConfig.route.path,
    overviewPath: vestiging
      ? getAfisVestigingPath(themaConfig.route.path, vestiging.id)
      : themaConfig.route.path,
  };
}

export function useAfisBreadcrumbs(themaId: string): LinkProps[] {
  const themaBreadcrumbs = useThemaBreadcrumbs(themaId);
  const { vestiging, hasMultipleVestigingen, overviewPath } =
    useAfisVestigingenData();

  if (!vestiging || !hasMultipleVestigingen) {
    return themaBreadcrumbs;
  }

  const vestigingBreadcrumb = { to: overviewPath, title: vestiging.title };
  const [themaBreadcrumb, ...listBreadcrumbs] = themaBreadcrumbs;

  return [themaBreadcrumb, vestigingBreadcrumb, ...listBreadcrumbs];
}

export function useAfisFacturenAllVestigingen(vestigingen: AfisVestiging[]) {
  return useMemo(() => {
    if (!vestigingen.length) {
      return { facturen: null, failedStates: [] };
    }
    const failedStates = AFIS_FACTUUR_STATES_FRONTEND.filter((state) =>
      vestigingen.some((vestiging) => vestiging.failedStates.includes(state))
    );
    const facturen = Object.fromEntries(
      AFIS_FACTUUR_STATES_FRONTEND.map((state) => [
        state,
        {
          state,
          count: vestigingen.reduce(
            (sum, vestiging) => sum + (vestiging.facturen?.[state]?.count ?? 0),
            0
          ),
          facturen: sortAfisFacturen(
            state,
            vestigingen.flatMap(
              (vestiging) => vestiging.facturen?.[state]?.facturen ?? []
            )
          ),
        },
      ])
    ) as AfisFacturenOverviewResponse;
    return { facturen, failedStates };
  }, [vestigingen]);
}
