import type { AfisFactuurStateFrontend } from '../../../../../../server/services/afis/afis-types.ts';
import { listPageTitle } from './Afis-thema-config.ts';
import { useAfisFacturenApi } from './useAfisFacturenApi.tsx';
import type { AfisFacturenData } from './useAfisThemaData.hook.tsx';
import { useAfisBreadcrumbs } from './useAfisVestigingenData.hook.ts';

export function useAfisListPageData(
  state: AfisFactuurStateFrontend,
  {
    themaId,
    tableConfig,
    routeConfigListPage,
    facturenScopeEncrypted,
    facturenByState,
    isThemaPaginaError,
    isThemaPaginaLoading,
    dependencyErrors,
  }: AfisFacturenData
) {
  const breadcrumbs = useAfisBreadcrumbs(themaId);

  const api = useAfisFacturenApi(facturenScopeEncrypted, state);

  const facturen =
    (state === 'open'
      ? // Open facturen are always loaded and retrieved from the stream endpoint
        facturenByState?.open
      : (api.facturenByState?.[state] ?? null)
    )?.facturen ?? [];

  return {
    themaId,
    facturen,
    tableConfig,
    isThemaPaginaError,
    isThemaPaginaLoading,
    isListPageError: state !== 'open' ? api.isError : false,
    isListPageLoading: state !== 'open' ? api.isLoading : false,
    isListPageIncomplete:
      state === 'open' ? dependencyErrors.open : api.isIncomplete,
    listPageTitle,
    breadcrumbs,
    routeConfig: routeConfigListPage,
  };
}
