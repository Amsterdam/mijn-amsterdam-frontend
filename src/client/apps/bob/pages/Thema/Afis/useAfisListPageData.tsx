import type { AfisFactuurStateFrontend } from '../../../../../../server/services/afis/afis-types.ts';
import { useThemaBreadcrumbs } from '../../../../../hooks/useThemaBreadcrumbs.ts';
import { listPageTitle, themaConfig } from './Afis-thema-config.ts';
import { useAfisFacturenApi } from './useAfisFacturenApi.tsx';
import {
  type AfisFacturenThemaContextParams,
  useAfisFacturenData,
} from './useAfisThemaData.hook.tsx';
import { useAfisBreadcrumbs } from './useAfisVestiging.hook.tsx';

export function useAfisListPageData(
  state: AfisFactuurStateFrontend,
  themaContextParams?: AfisFacturenThemaContextParams
) {
  const {
    themaId,
    tableConfig,
    routeConfigListPage,
    facturenScopeEncrypted,
    facturenByState,
    isThemaPaginaError,
    isThemaPaginaLoading,
    dependencyErrors,
  } = useAfisFacturenData(themaContextParams);

  const api = useAfisFacturenApi(facturenScopeEncrypted, state);

  const facturen =
    (state === 'open'
      ? // Open facturen are always loaded and retrieved from the stream endpoint
        facturenByState?.open
      : (api.facturenByState?.[state] ?? null)
    )?.facturen ?? [];

  const afisBreadcrumbs = useAfisBreadcrumbs('subpage') ?? [];
  const themaBreadcrumbs = useThemaBreadcrumbs(themaId);

  return {
    themaId,
    facturen,
    tableConfig,
    isThemaPaginaError,
    isThemaPaginaLoading,
    isListPageError: state !== 'open' ? api.isError : false,
    isListPageLoading: state !== 'open' ? api.isLoading : false,
    // Not all invoices in this list could be retrieved.
    isListPageIncomplete:
      state === 'open' ? dependencyErrors.open : api.isIncomplete,
    retryListPage: api.retry,
    listPageTitle,
    routeConfig: routeConfigListPage,
    breadcrumbs:
      themaId === themaConfig.id ? afisBreadcrumbs : themaBreadcrumbs,
  };
}
