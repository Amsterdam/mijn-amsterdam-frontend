import type {
  AfisFactuurState,
  AfisFactuurStateFrontend,
} from '../../../../../../server/services/afis/afis-types.ts';
import {
  hasFailedDependency,
  isError,
} from '../../../../../../universal/helpers/api.ts';
import type { LinkProps } from '../../../../../../universal/types/App.types.ts';
import type { ThemaRouteConfig } from '../../../../../../universal/types/thema-types.ts';
import { useIsLoading } from '../../../../../hooks/useIsLoading.ts';
import { useThemaMenuItemByThemaID } from '../../../../../hooks/useThemaMenuItems.ts';
import { themaConfig as themaBelastingen } from '../Belastingen/Belastingen-thema-config.ts';
import {
  AFIS_FACTUUR_STATES_FRONTEND,
  type AfisFactuurFrontend,
  facturenTableConfig,
  getAfisVestigingPath,
  getFacturenTableConfig,
  listPageTitle,
  themaConfig as themaAfis,
  themaConfig,
} from './Afis-thema-config.ts';
import { useTransformFacturen } from './useAfisFacturenApi.tsx';
import {
  useAfisBreadcrumbs,
  useAfisFacturenAllVestigingen,
  useAfisVestigingContext,
} from './useAfisVestiging.hook.tsx';

export type AfisFacturenThemaContextParams = {
  themaId: string;
  tableConfig: typeof facturenTableConfig;
  routeConfigListPage: ThemaRouteConfig;
  routeConfigDetailPage: ThemaRouteConfig;
  states?: Array<keyof typeof facturenTableConfig>;
  factuurFilterFn?: (
    factuur: AfisFactuurFrontend,
    state?: AfisFactuurState
  ) => boolean;
  factuurMapFn?: (
    factuur: AfisFactuurFrontend,
    state?: AfisFactuurState
  ) => AfisFactuurFrontend;
};

function withVestigingPath<T extends ThemaRouteConfig>(
  routeConfig: T,
  vestigingId: string
): T {
  return {
    ...routeConfig,
    path: getAfisVestigingPath(routeConfig.path, vestigingId),
  };
}

/**
 * The invoices for the current context:
 * - Private users: their single account.
 * - Commercial users in this thema: the vestiging in the url (all its accounts combined).
 * - Commercial users in another thema (e.g. Erfpacht): all authorized accounts combined.
 */
export function useAfisFacturenData(
  themaContextParams?: AfisFacturenThemaContextParams
) {
  const {
    routeConfigDetailPage = themaConfig.detailPage.route,
    themaId = themaAfis.id,
    tableConfig: contextTableConfig = facturenTableConfig,
    routeConfigListPage = themaConfig.listPage.route,
  } = themaContextParams || {};

  const { AFIS, isCommercial, vestigingen, vestiging } =
    useAfisVestigingContext();
  const isAfisThema = themaId === themaAfis.id;
  const isThemaPaginaLoading = useIsLoading(AFIS);
  const allVestigingen = useAfisFacturenAllVestigingen(vestigingen);

  let facturen = AFIS.content?.facturen ?? null;
  let facturenScopeEncrypted = AFIS.content?.businessPartnerIdEncrypted ?? null;
  let businessPartnerIdEncrypted =
    AFIS.content?.businessPartnerIdEncrypted ?? null;
  let failedStates = AFIS_FACTUUR_STATES_FRONTEND.filter((state) =>
    hasFailedDependency(AFIS, state)
  );
  let routeConfigs = {
    detailPage: routeConfigDetailPage,
    listPage: routeConfigListPage,
    tableConfig: contextTableConfig,
  };

  if (isCommercial && isAfisThema) {
    facturen = vestiging?.facturen ?? null;
    facturenScopeEncrypted = vestiging?.facturenScopeEncrypted ?? null;
    businessPartnerIdEncrypted = vestiging?.businessPartnerIdEncrypted ?? null;
    failedStates = vestiging?.failedStates ?? [];
    if (vestiging) {
      const listPage = withVestigingPath(routeConfigListPage, vestiging.id);
      routeConfigs = {
        detailPage: withVestigingPath(routeConfigDetailPage, vestiging.id),
        listPage,
        tableConfig: getFacturenTableConfig({ listPagePath: listPage.path }),
      };
    }
  } else if (isCommercial) {
    facturen = allVestigingen.facturen;
    facturenScopeEncrypted = AFIS.content?.facturenScopeEncrypted ?? null;
    businessPartnerIdEncrypted = null;
    failedStates = allVestigingen.failedStates;
  }

  const facturenByState = useTransformFacturen(facturen);

  return {
    isThemaPaginaError: isError(AFIS, false),
    isThemaPaginaLoading,
    themaId,
    isCommercial,
    vestiging,
    facturenByState,
    tableConfig: routeConfigs.tableConfig,
    routeConfigDetailPage: routeConfigs.detailPage,
    routeConfigListPage: routeConfigs.listPage,
    /** Account whose payment preferences and mandates are shown. */
    businessPartnerIdEncrypted,
    /** Account(s) whose invoices are shown. */
    facturenScopeEncrypted,
    dependencyErrors: Object.fromEntries(
      AFIS_FACTUUR_STATES_FRONTEND.map((state) => [
        state,
        failedStates.includes(state),
      ])
    ) as Record<AfisFactuurStateFrontend, boolean>,
  };
}

export function useAfisThemaData() {
  const menuItem = useThemaMenuItemByThemaID(themaBelastingen.id);
  const urlNaarBelastingen = menuItem?.to;

  const belastingenLinkListItem: LinkProps = {
    title: 'Belastingen op Mijn Amsterdam',
    to: urlNaarBelastingen || themaBelastingen.route.path,
  };

  const breadcrumbs = useAfisBreadcrumbs('subpage') ?? [];
  const vestigingContext = useAfisVestigingContext();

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
    businessPartnerId: vestigingContext.AFIS.content?.businessPartnerId ?? null,
    showMultipleVestigingenDisclaimer:
      vestigingContext.AFIS.content?.showMultipleVestigingenDisclaimer ?? false,
    facturenByState,
    facturenTableConfig: tableConfig,
    isThemaPaginaError,
    isThemaPaginaLoading,
    listPageTitle,
    pageLinks: [...themaConfig.pageLinks, belastingenLinkListItem],
    breadcrumbs,
    dependencyErrors,
    themaConfig,
    ...vestigingContext,
  };
}
