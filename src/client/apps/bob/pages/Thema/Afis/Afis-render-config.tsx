import type {
  ThemaMenuItem,
  ThemaRenderRouteConfig,
} from '../../../../../../universal/types/thema-types.ts';
import { isLoading } from '../../../../../helpers/api.ts';
import { themaConfig, toVestigingRoutePattern } from './Afis-thema-config.ts';
import { AfisBetaalVoorkeuren } from './AfisBetaalVoorkeuren.tsx';
import { AfisEMandateDetail } from './AfisEMandateDetail.tsx';
import { AfisFactuur } from './AfisFactuur.tsx';
import { default as AfisIcon } from './AfisIcon.svg?react';
import { AfisList } from './AfisList.tsx';
import { AfisRouteBoundary } from './AfisRouteBoundary.tsx';
import { AfisThema } from './AfisThema.tsx';

const afisPages = [
  {
    route: themaConfig.route.path,
    Component: AfisThema,
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: themaConfig.listPage.route.path,
    Component: AfisList,
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: themaConfig.detailPage.route.path,
    Component: AfisFactuur,
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: themaConfig.detailPageBetaalvoorkeuren.route.path,
    Component: AfisBetaalVoorkeuren,
    isActive: themaConfig.featureToggle.active,
  },
  {
    route: themaConfig.detailPageEMandate.route.path,
    Component: AfisEMandateDetail,
    isActive: themaConfig.featureToggle.emandates.active,
  },
] as const;

export const AfisRoutes = afisPages.flatMap(
  ({ route, Component, isActive }) => {
    function AfisPageRoute() {
      return (
        <AfisRouteBoundary>
          <Component />
        </AfisRouteBoundary>
      );
    }

    return [toVestigingRoutePattern(route), route].map((path) => ({
      route: path,
      Component: AfisPageRoute,
      isActive,
    }));
  }
) satisfies ThemaRenderRouteConfig[];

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
