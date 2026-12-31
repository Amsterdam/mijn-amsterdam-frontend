import type {
  AfisFactuurStateFrontend,
  AfisVestiging,
} from '../../../../../../server/services/afis/afis-types.ts';
import {
  hasFailedDependency,
  isError,
} from '../../../../../../universal/helpers/api.ts';
import type {
  AppState,
  LinkProps,
} from '../../../../../../universal/types/App.types.ts';
import type { ThemaRouteConfig } from '../../../../../../universal/types/thema-types.ts';
import { useIsLoading } from '../../../../../hooks/useIsLoading.ts';
import { useThemaMenuItemByThemaID } from '../../../../../hooks/useThemaMenuItems.ts';
import { themaConfig as themaBelastingen } from '../Belastingen/Belastingen-thema-config.ts';
import {
  AFIS_FACTUUR_STATES_FRONTEND,
  type AfisFacturenByStateFrontend,
  facturenTableConfig,
  getAfisVestigingPath,
  getFacturenTableConfig,
  listPageTitle,
  themaConfig,
} from './Afis-thema-config.ts';
import { useTransformFacturen } from './useAfisFacturenApi.tsx';
import {
  useAfisBreadcrumbs,
  useAfisVestigingenData,
} from './useAfisVestigingenData.hook.ts';

export type AfisFacturenData = {
  themaId: string;
  isThemaPaginaError: boolean;
  isThemaPaginaLoading: boolean;
  facturenByState: AfisFacturenByStateFrontend | null;
  tableConfig: typeof facturenTableConfig;
  routeConfigListPage: ThemaRouteConfig;
  routeConfigDetailPage: ThemaRouteConfig;
  facturenScopeEncrypted: string | null;
  dependencyErrors: Record<AfisFactuurStateFrontend, boolean>;
};

export function getFacturenForAccount(AFIS: AppState['AFIS']) {
  return {
    facturen: AFIS.content?.facturen ?? null,
    facturenScopeEncrypted: AFIS.content?.businessPartnerIdEncrypted ?? null,
    failedStates: AFIS_FACTUUR_STATES_FRONTEND.filter((state) =>
      hasFailedDependency(AFIS, state)
    ),
  };
}

export function getDependencyErrors(failedStates: AfisFactuurStateFrontend[]) {
  return Object.fromEntries(
    AFIS_FACTUUR_STATES_FRONTEND.map((state) => [
      state,
      failedStates.includes(state),
    ])
  ) as Record<AfisFactuurStateFrontend, boolean>;
}

function withVestigingPath<T extends ThemaRouteConfig>(
  routeConfig: T,
  vestigingId: string
): T {
  return {
    ...routeConfig,
    path: getAfisVestigingPath(routeConfig.path, vestigingId),
  };
}

function getRouteConfigs(vestiging: AfisVestiging | null) {
  const listPage = themaConfig.listPage.route;
  const detailPage = themaConfig.detailPage.route;

  if (!vestiging) {
    return {
      routeConfigListPage: listPage,
      routeConfigDetailPage: detailPage,
      tableConfig: facturenTableConfig,
    };
  }

  const vestigingListPage = withVestigingPath(listPage, vestiging.id);

  return {
    routeConfigListPage: vestigingListPage,
    routeConfigDetailPage: withVestigingPath(detailPage, vestiging.id),
    tableConfig: getFacturenTableConfig({
      listPagePath: vestigingListPage.path,
    }),
  };
}

type AfisThemaFacturenData = AfisFacturenData & {
  businessPartnerIdEncrypted: string | null;
};

export function useAfisFacturenData(): AfisThemaFacturenData {
  const { AFIS, hasVestigingen, vestiging } = useAfisVestigingenData();
  const isThemaPaginaLoading = useIsLoading(AFIS);

  const source = hasVestigingen ? vestiging : getFacturenForAccount(AFIS);
  const paymentAccount = hasVestigingen ? vestiging : AFIS.content;

  return {
    themaId: themaConfig.id,
    isThemaPaginaError: isError(AFIS, false),
    isThemaPaginaLoading,
    facturenByState: useTransformFacturen(source?.facturen ?? null),
    facturenScopeEncrypted: source?.facturenScopeEncrypted ?? null,
    businessPartnerIdEncrypted:
      paymentAccount?.businessPartnerIdEncrypted ?? null,
    dependencyErrors: getDependencyErrors(source?.failedStates ?? []),
    ...getRouteConfigs(vestiging),
  };
}

export function useAfisThemaData() {
  const menuItem = useThemaMenuItemByThemaID(themaBelastingen.id);
  const urlNaarBelastingen = menuItem?.to;

  const belastingenLinkListItem: LinkProps = {
    title: 'Belastingen op Mijn Amsterdam',
    to: urlNaarBelastingen || themaBelastingen.route.path,
  };

  const breadcrumbs = useAfisBreadcrumbs(themaConfig.id);
  const vestigingenData = useAfisVestigingenData();

  const {
    facturenByState,
    tableConfig,
    businessPartnerIdEncrypted,
    isThemaPaginaError,
    isThemaPaginaLoading,
    dependencyErrors,
    themaId,
  } = useAfisFacturenData();

  return {
    themaId,
    title: themaConfig.title,
    belastingenLinkListItem,
    businessPartnerIdEncrypted,
    businessPartnerId: vestigingenData.AFIS.content?.businessPartnerId ?? null,
    showMultipleVestigingenDisclaimer:
      vestigingenData.AFIS.content?.showMultipleVestigingenDisclaimer ?? false,
    facturenByState,
    facturenTableConfig: tableConfig,
    isThemaPaginaError,
    isThemaPaginaLoading,
    listPageTitle,
    pageLinks: [...themaConfig.pageLinks, belastingenLinkListItem],
    breadcrumbs,
    dependencyErrors,
    themaConfig,
    ...vestigingenData,
  };
}
