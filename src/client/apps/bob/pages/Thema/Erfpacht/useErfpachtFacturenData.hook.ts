import { isError } from '../../../../../../universal/helpers/api.ts';
import { useAppStateStore } from '../../../../../hooks/useAppStateStore.ts';
import { useIsLoading } from '../../../../../hooks/useIsLoading.ts';
import { useTransformFacturen } from '../Afis/useAfisFacturenApi.tsx';
import {
  type AfisFacturenData,
  getDependencyErrors,
  getFacturenForAccount,
} from '../Afis/useAfisThemaData.hook.tsx';
import {
  erfpachtFacturenTableConfig,
  themaConfig,
} from './Erfpacht-thema-config.ts';

export function useErfpachtFacturenData(): AfisFacturenData {
  const AFIS = useAppStateStore((state) => state.AFIS);
  const isThemaPaginaLoading = useIsLoading(AFIS);
  const { facturen, facturenScopeEncrypted, failedStates } =
    getFacturenForAccount(AFIS);

  return {
    themaId: themaConfig.id,
    isThemaPaginaError: isError(AFIS, false),
    isThemaPaginaLoading,
    facturenByState: useTransformFacturen(facturen),
    facturenScopeEncrypted,
    dependencyErrors: getDependencyErrors(failedStates),
    tableConfig: erfpachtFacturenTableConfig,
    routeConfigListPage: themaConfig.listPageFacturen.route,
    routeConfigDetailPage: themaConfig.detailPageFactuur.route,
  };
}
