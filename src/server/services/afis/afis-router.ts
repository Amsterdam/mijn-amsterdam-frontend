import express from 'express';

import { IS_TAP } from '../../../universal/config/env.ts';
import { conditional } from '../../helpers/middleware.ts';
import {
  enableUToMamsApiKeyVerificationHandler,
  OAuthVerificationHandler,
} from '../../routing/route-handlers.ts';
import { createBFFRouter } from '../../routing/route-helpers.ts';
import { attachDocumentDownloadRoute } from '../shared/document-download-route-handler.ts';
import { fetchAfisBusinessPartnerDetails } from './afis-business-partner.ts';
import { fetchAfisDocument } from './afis-documents.ts';
import {
  deactivateEmandate,
  fetchEMandates,
  fetchEmandateSignRequestRedirectUrlFromPaymentProvider,
} from './afis-e-mandates.ts';
import {
  type AfisFacturenRouteParams,
  handleAfisEMandateSignRequestStatus,
  handleAfisEMandateSignRequestStatusNotification,
  handleAfisRequestWithEncryptedPayloadQueryParam,
  handleEmandateLifetimeUpdate,
  handleFetchAfisFacturen,
  handleFetchAfisFacturenOverview,
} from './afis-route-handlers.ts';
import {
  OAUTH_ROLE_AFIS_EMANDATE_SIGN_REQUEST_STATUS_NOTIFY,
  routes,
} from './afis-service-config.ts';
import type {
  AfisFacturenScopePayload,
  BusinessPartnerIdPayload,
  EMandateLifetimeChangePayload,
  EMandateSignRequestPayload,
} from './afis-types.ts';

const routerProtected = createBFFRouter({ id: 'afis-router-protected' });

/**
 * Fetches the Afis facturen PDF document download data.
 */
attachDocumentDownloadRoute(
  routerProtected,
  routes.protected.AFIS_DOCUMENT_DOWNLOAD,
  fetchAfisDocument
);

const PAYLOAD_QUERY_PARAM_NAME = 'id';

/**
 * Fetches the invoice overview of one account or of all accounts of a vestiging.
 */
routerProtected.get(
  routes.protected.AFIS_FACTUREN_OVERVIEW,
  handleAfisRequestWithEncryptedPayloadQueryParam<
    BusinessPartnerIdPayload | AfisFacturenScopePayload,
    ReturnType<typeof handleFetchAfisFacturenOverview>
  >(handleFetchAfisFacturenOverview, PAYLOAD_QUERY_PARAM_NAME)
);

{
  /**
   * Fetches the business partner details for a given business partner ID.
   */
  type QueryPayload = BusinessPartnerIdPayload;
  type ServiceReturnType = ReturnType<typeof fetchAfisBusinessPartnerDetails>;

  routerProtected.get(
    routes.protected.AFIS_BUSINESSPARTNER,
    handleAfisRequestWithEncryptedPayloadQueryParam<
      QueryPayload,
      ServiceReturnType
    >(
      (businessPartnerIdPayload) =>
        fetchAfisBusinessPartnerDetails(businessPartnerIdPayload),
      PAYLOAD_QUERY_PARAM_NAME
    )
  );
}

{
  /**
   * Fetches Afis Facturen for a given business partner ID or for all accounts of a vestiging.
   */
  type QueryPayload = BusinessPartnerIdPayload | AfisFacturenScopePayload;
  type ServiceReturnType = ReturnType<typeof handleFetchAfisFacturen>;

  routerProtected.get(
    routes.protected.AFIS_FACTUREN,
    handleAfisRequestWithEncryptedPayloadQueryParam<
      QueryPayload,
      ServiceReturnType,
      AfisFacturenRouteParams
    >(handleFetchAfisFacturen, PAYLOAD_QUERY_PARAM_NAME)
  );
}

{
  /**
   * Fetches the E-mandates for a given business partner ID.
   */
  type QueryPayload = BusinessPartnerIdPayload;
  type ServiceReturnType = ReturnType<typeof fetchEMandates>;

  routerProtected.get(
    routes.protected.AFIS_EMANDATES,
    handleAfisRequestWithEncryptedPayloadQueryParam<
      QueryPayload,
      ServiceReturnType
    >(fetchEMandates, PAYLOAD_QUERY_PARAM_NAME)
  );
}

{
  /**
   * Used for the "Stopzetten" action.
   * Change the status of an E-mandate.
   * The status can be only be changed to OFF.
   */
  type QueryPayload = EMandateLifetimeChangePayload;
  type ServiceReturnType = ReturnType<typeof deactivateEmandate>;

  routerProtected.get(
    routes.protected.AFIS_EMANDATES_DEACTIVATE,
    handleAfisRequestWithEncryptedPayloadQueryParam<
      QueryPayload,
      ServiceReturnType
    >(deactivateEmandate)
  );
}

{
  /**
   * Used for the "Einddatum aanpassen" action.
   * Updates the end date of an E-mandate.
   */
  type QueryPayload = EMandateLifetimeChangePayload;
  type ServiceReturnType = ReturnType<typeof handleEmandateLifetimeUpdate>;

  routerProtected.post(
    routes.protected.AFIS_EMANDATES_UPDATE_LIFETIME,
    express.urlencoded({ extended: true }),
    handleAfisRequestWithEncryptedPayloadQueryParam<
      QueryPayload,
      ServiceReturnType
    >(handleEmandateLifetimeUpdate)
  );
}

{
  /**
   * Fetches the E-mandate sign request redirect URL from the payment provider.
   * This is used to initiate the E-mandate sign request flow.
   */
  type QueryPayload = EMandateSignRequestPayload;
  type ServiceReturnType = ReturnType<
    typeof fetchEmandateSignRequestRedirectUrlFromPaymentProvider
  >;

  routerProtected.get(
    routes.protected.AFIS_EMANDATES_SIGN_REQUEST_URL,
    handleAfisRequestWithEncryptedPayloadQueryParam<
      QueryPayload,
      ServiceReturnType
    >(fetchEmandateSignRequestRedirectUrlFromPaymentProvider)
  );
}

/**
 * Fetches the E-mandate sign request status from the payment provider.
 * This is used to check the status of the E-mandate sign request after the user has completed the sign request flow with the payment provider.
 */
routerProtected.get(
  routes.protected.AFIS_EMANDATES_SIGN_REQUEST_STATUS,
  handleAfisEMandateSignRequestStatus
);

const routerPrivate = createBFFRouter({
  id: 'afis-router-private',
});

routerPrivate.post(
  routes.private.AFIS_EMANDATE_SIGN_REQUEST_STATUS_NOTIFY,
  conditional(
    IS_TAP,
    OAuthVerificationHandler(
      OAUTH_ROLE_AFIS_EMANDATE_SIGN_REQUEST_STATUS_NOTIFY
    )
  ),
  handleAfisEMandateSignRequestStatusNotification
);

const routerIntegrations = createBFFRouter({
  id: 'integration-api-afis',
});

routerIntegrations.post(
  routes.integrations.AFIS_EMANDATE_SIGN_REQUEST_STATUS_NOTIFY,
  enableUToMamsApiKeyVerificationHandler,
  conditional(
    IS_TAP,
    OAuthVerificationHandler(
      OAUTH_ROLE_AFIS_EMANDATE_SIGN_REQUEST_STATUS_NOTIFY
    )
  ),
  handleAfisEMandateSignRequestStatusNotification
);

export const afisRouter = {
  integrations: routerIntegrations,
  private: routerPrivate,
  protected: routerProtected,
};

export const forTesting = {
  handleAfisEMandateSignRequestStatusNotify:
    handleAfisEMandateSignRequestStatusNotification,
};
