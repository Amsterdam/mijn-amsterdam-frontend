import { useParams } from 'react-router';

import type { LinkProps } from '../../../../../../universal/types/App.types.ts';
import { isLoading } from '../../../../../helpers/api.ts';
import { useAppStateStore } from '../../../../../hooks/useAppStateStore.ts';
import { useThemaBreadcrumbs } from '../../../../../hooks/useThemaBreadcrumbs.ts';
import { getAfisVestigingPath, themaConfig } from './Afis-thema-config.ts';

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
    betaalVoorkeurenPath: vestiging
      ? getAfisVestigingPath(
          themaConfig.detailPageBetaalvoorkeuren.route.path,
          vestiging.id
        )
      : themaConfig.detailPageBetaalvoorkeuren.route.path,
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
