import { useEffect, useState } from 'react';

import type {
  AfisEMandateFrontend,
  AfisEMandateSignRequestResponse,
  AfisEMandateStatusChangeResponse,
  AfisEMandateUpdatePayloadFrontend,
} from '../../../../../../server/services/afis/afis-types.ts';
import { entries } from '../../../../../../universal/helpers/utils.ts';
import { logger } from '../../../../../helpers/logging.ts';
import {
  type RequestInitWithPayload,
  sendFetchRequest,
  sendFormPostRequest,
  useBffApi,
} from '../../../../../hooks/api/useBffApi.ts';
import { useSignRequestPayloadStorage } from './useAfisEMandatesSignRequest.tsx';
import { useAfisEMandatesApi } from './useAfisEmandatesApi.tsx';
import { useAfisFacturenApi } from './useAfisFacturenApi.tsx';

function useRedirectUrlApi(
  eMandate: AfisEMandateFrontend,
  payloadStorage: ReturnType<typeof useSignRequestPayloadStorage>
) {
  const api = useBffApi<AfisEMandateSignRequestResponse>(
    eMandate.signRequestUrl,
    {
      fetchImmediately: false,
      sendRequest: async (
        url,
        init?: RequestInitWithPayload<{ isReplacement: string }>
      ) => {
        return sendFetchRequest<AfisEMandateSignRequestResponse>(url).then(
          (response) => {
            if (response.content?.redirectUrl) {
              payloadStorage.add(
                eMandate.id,
                eMandate.eMandateIdSource || '',
                response.content.statusCheckPayload,
                init?.payload?.isReplacement === 'true'
              );
              window.location.href = response.content?.redirectUrl;
            }
            return response;
          }
        );
      },
    }
  );
  return {
    ...api,
    // Disable the default fetch function to prevent misuse.
    // We need to pass the isReplacement flag to the sendRequest function, so we define a custom fetch2 function instead.
    fetch: () => {
      logger.warn(
        'fetch is disabled for redirectUrlApi. Please use requestRedirectUrl instead.'
      );
    },
    requestRedirectUrl(isReplacement: boolean = false) {
      api.fetch(eMandate.signRequestUrl, {
        // Not a real payload, but we need to pass something to pass the isReplacement flag to the sendRequest function.
        payload: { isReplacement: isReplacement ? 'true' : 'false' },
      });
    },
  };
}

type OptimisticUpdateFunction<T> = (
  eMandateId: string,
  payload: Partial<T>
) => void;

function useDeactivateApi(
  eMandate: AfisEMandateFrontend,
  optimisticUpdateContent: OptimisticUpdateFunction<AfisEMandateFrontend>,
  onDeactivateSuccess: () => void
) {
  return useBffApi<AfisEMandateStatusChangeResponse>(eMandate.deactivateUrl, {
    fetchImmediately: false,
    sendRequest: async (url) => {
      return sendFetchRequest<AfisEMandateStatusChangeResponse>(url).then(
        (response) => {
          if (response.content) {
            optimisticUpdateContent(eMandate.id, response.content);
          }
          if (response.status === 'OK') {
            onDeactivateSuccess();
          }
          return response;
        }
      );
    },
  });
}

function useLifetimeUpdateApi(
  eMandate: AfisEMandateFrontend,
  optimisticUpdateContent: OptimisticUpdateFunction<AfisEMandateFrontend>
) {
  return useBffApi<AfisEMandateUpdatePayloadFrontend>(
    eMandate?.lifetimeUpdateUrl,
    {
      fetchImmediately: false,
      sendRequest: async (url, init) => {
        return sendFormPostRequest<AfisEMandateUpdatePayloadFrontend>(
          url,
          init
        ).then((response) => {
          if (response.content) {
            optimisticUpdateContent(eMandate.id, response.content);
          }
          return response;
        });
      },
    }
  );
}

// The api's that this hook exposes are meant to be used in sequential way, meaning that only one of them should be used at a time.
// All the actions that are performed by these api's (deactivate, update lifetime, request redirect url) result in a state change of the eMandate, so it doesn't make sense to use them in parallel.
export function useEmandateApis(eMandate: AfisEMandateFrontend) {
  const {
    optimisticUpdateContent,
    fetchEMandates,
    businessPartnerIdEncrypted,
  } = useAfisEMandatesApi();
  const { fetch: fetchOpenFacturen } = useAfisFacturenApi(
    businessPartnerIdEncrypted,
    'open'
  );
  const payloadStorage = useSignRequestPayloadStorage();

  const redirectUrlApi = useRedirectUrlApi(eMandate, payloadStorage);
  const deactivateApi = useDeactivateApi(
    eMandate,
    optimisticUpdateContent,
    () => {
      fetchEMandates();
      fetchOpenFacturen();
    }
  );
  const lifetimeUpdateApi = useLifetimeUpdateApi(
    eMandate,
    optimisticUpdateContent
  );

  type ApiName = 'redirectUrlApi' | 'deactivateApi' | 'lifetimeUpdateApi';

  const [showError, setShowError] = useState(false);
  const [lastActiveApi, setLastActiveApi] = useState<ApiName | null>(null);

  useEffect(() => {
    entries({
      redirectUrlApi: redirectUrlApi.isLoading,
      deactivateApi: deactivateApi.isLoading,
      lifetimeUpdateApi: lifetimeUpdateApi.isLoading,
    }).forEach(([apiName, isLoading]) => {
      if (isLoading) {
        setLastActiveApi(apiName);
      }
    });
  }, [
    redirectUrlApi.isLoading,
    deactivateApi.isLoading,
    lifetimeUpdateApi.isLoading,
  ]);

  const isErrorVisible =
    showError &&
    !redirectUrlApi.isLoading &&
    !deactivateApi.isLoading &&
    !lifetimeUpdateApi.isLoading &&
    (redirectUrlApi.isError ||
      deactivateApi.isError ||
      !!lifetimeUpdateApi.isError);

  useEffect(() => {
    entries({
      redirectUrlApi: redirectUrlApi.isError,
      deactivateApi: deactivateApi.isError,
      lifetimeUpdateApi: lifetimeUpdateApi.isError,
    }).forEach(([apiName, isError]) => {
      if (apiName === lastActiveApi && isError) {
        setShowError(true);
      }
    });
  }, [
    redirectUrlApi.isError,
    deactivateApi.isError,
    lastActiveApi,
    lifetimeUpdateApi.isError,
  ]);

  return {
    redirectUrlApi,
    deactivateApi,
    lifetimeUpdateApi: {
      ...lifetimeUpdateApi,
      update(dateValidTo: string) {
        lifetimeUpdateApi.fetch({ payload: { dateValidTo } });
      },
    },
    isErrorVisible,
    lastActiveApi,
    hideError: () => {
      setShowError(false);
    },
  };
}
