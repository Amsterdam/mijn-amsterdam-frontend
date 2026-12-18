import type { ComponentType } from 'react';

import { Navigate, useLocation } from 'react-router';

import type {
  ThemaMenuItem,
  ThemaRenderRouteConfig,
} from '../../../../../../universal/types/thema-types.ts';
import { isLoading } from '../../../../../helpers/api.ts';
import {
  AFIS_VESTIGING_NEXT_PARAM,
  afisVestigingRoutePatterns,
  getAfisPathWithinThema,
  themaConfig,
} from './Afis-thema-config.ts';
import { AfisBetaalVoorkeuren } from './AfisBetaalVoorkeuren.tsx';
import { AfisEMandateDetail } from './AfisEMandateDetail.tsx';
import { AfisFactuur } from './AfisFactuur.tsx';
import { default as AfisIcon } from './AfisIcon.svg?react';
import { AfisList } from './AfisList.tsx';
import { AfisThema } from './AfisThema.tsx';
import { useAfisVestigingContext } from './useAfisVestiging.hook.tsx';

/**
 * Existing (deep) links without a vestiging. Users without vestigingen keep these routes.
 * Users with vestigingen are sent to the thema root, which continues to the destination directly when there is one
 * vestiging, or asks for a vestiging first and then continues.
 */
function withLegacyRouteRedirect(Component: ComponentType) {
  return function AfisRouteWithoutVestiging() {
    const { vestigingen } = useAfisVestigingContext();
    const location = useLocation();

    if (!vestigingen.length) {
      return <Component />;
    }

    const next = `${getAfisPathWithinThema(location.pathname) ?? ''}${location.search}`;
    return (
      <Navigate
        replace
        to={`${themaConfig.route.path}?${new URLSearchParams({ [AFIS_VESTIGING_NEXT_PARAM]: next })}`}
      />
    );
  };
}

export const AfisRoutes = [
  {
    route: afisVestigingRoutePatterns.overview,
    Component: AfisThema,
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: afisVestigingRoutePatterns.listPage,
    Component: AfisList,
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: afisVestigingRoutePatterns.detailPage,
    Component: AfisFactuur,
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: afisVestigingRoutePatterns.betaalVoorkeuren,
    Component: AfisBetaalVoorkeuren,
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: afisVestigingRoutePatterns.eMandate,
    Component: AfisEMandateDetail,
    isActive: themaConfig.featureToggle.emandates.active,
  },
  {
    route: themaConfig.listPage.route.path,
    Component: withLegacyRouteRedirect(AfisList),
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: themaConfig.detailPage.route.path,
    Component: withLegacyRouteRedirect(AfisFactuur),
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: themaConfig.detailPageBetaalvoorkeuren.route.path,
    Component: withLegacyRouteRedirect(AfisBetaalVoorkeuren),
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: themaConfig.detailPageEMandate.route.path,
    Component: withLegacyRouteRedirect(AfisEMandateDetail),
    isActive: themaConfig.featureToggle.emandates.active,
  },
  {
    route: themaConfig.route.path,
    Component: AfisThema,
    isActive: themaConfig.featureToggle.active,
  },
] as const satisfies readonly ThemaRenderRouteConfig[];

export const menuItem: ThemaMenuItem = {
  title: themaConfig.title,
  id: themaConfig.id,
  to: themaConfig.route.path,
  redactedScope: themaConfig.redactedScope,
  profileTypes: themaConfig.profileTypes,
  isActive(appState) {
    return (
      themaConfig.featureToggle.active &&
      !isLoading(appState.AFIS) &&
      !!appState.AFIS?.content?.isKnown
    );
  },
  IconSVG: AfisIcon,
};
