import { HttpStatusCode } from 'axios';
import { add } from 'date-fns';
import { generatePath } from 'react-router';
import slug from 'slugme';
import thenBy from 'thenby';

import {
  afisVestigingRoutePatterns,
  getAfisVestigingPath,
  themaConfig,
} from '../../../client/apps/bob/pages/Thema/Afis/Afis-thema-config.ts';
import { IS_DEVELOPMENT } from '../../../universal/config/env.ts';
import {
  type ApiResponse,
  apiErrorResult,
  apiSuccessResult,
} from '../../../universal/helpers/api.ts';
import {
  isoDateFormat,
  isoDateTimeFormatCompact,
  toDateFormatted,
} from '../../../universal/helpers/date.ts';
import { omit, sortByNumber } from '../../../universal/helpers/utils.ts';
import { MA_FRONTEND_URL } from '../../config/app.ts';
import {
  encrypt,
  encryptPayloadAndSessionID,
} from '../../helpers/encrypt-decrypt.ts';
import { getApiConfig } from '../../helpers/source-api-helpers.ts';
import { requestData } from '../../helpers/source-api-request.ts';
import { generateFullApiUrlBFF } from '../../routing/route-helpers.ts';
import { captureMessage } from '../monitoring.ts';
import {
  createBusinessPartnerBankAccount,
  fetchAfisBusinessPartnerDetails,
  fetchCheckIfIBANexists,
} from './afis-business-partner.ts';
import type { EmandateStatusFrontend } from './afis-e-mandates-config.ts';
import {
  AFIS_EMANDATE_COMPANY_NAME,
  AFIS_EMANDATE_RECURRING_DATE_END,
  AFIS_EMANDATE_SIGN_REQUEST_URL_VALIDITY_IN_DAYS,
  afisEMandatePostbodyStatic,
  EMANDATE_ENDDATE_INDICATOR,
  EMANDATE_STATUS_FRONTEND,
  EMANDATE_STATUS_SOURCE,
  EMandateCreditorsGemeenteAmsterdam,
  eMandateReceiver,
} from './afis-e-mandates-config.ts';
import {
  debugEmandates,
  formatBusinessPartnerId,
  getAfisApiConfig,
  getEmandateDisplayStatus,
  getEmandateStatusFrontend,
  getEmandateValidityDateFormatted,
  getFeedEntryProperties,
  isEmandateActive,
} from './afis-helpers.ts';
import { handleEmandateLifetimeUpdate } from './afis-route-handlers.ts';
import { routes } from './afis-service-config.ts';
import type {
  AfisBusinessPartnerBankPayload,
  AfisBusinessPartnerDetailsTransformed,
  AfisEMandateCreatePayload,
  AfisEMandateCreditor,
  AfisEMandateFrontend,
  AfisEMandateSignRequestResponse,
  AfisEMandateSignRequestStatusResponse,
  AfisEMandateSource,
  AfisEMandatesResponseDataSource,
  AfisEMandateUpdatePayload,
  AfisVestigingId,
  BusinessPartnerId,
  BusinessPartnerIdPayload,
  EMandateSignRequestNotificationPayload,
  EMandateSignRequestPayload,
  EMandateSignRequestStatusPayload,
  EMandateUpdatePayload,
  POMSignRequestStatusResponseSource,
  POMSignRequestUrlPayload,
  POMSignRequestUrlResponseSource,
} from './afis-types.ts';

export async function createEMandateFromStatusNotificationPayload(
  payload: EMandateSignRequestPayload & EMandateSignRequestNotificationPayload
) {
  const creditor = EMandateCreditorsGemeenteAmsterdam.find(
    (creditor) => creditor.iban === payload.creditorIBAN
  );

  if (!creditor) {
    throw new Error(`Invalid creditor IBAN: ${payload.creditorIBAN}.`);
  }

  const businessPartnerId = formatBusinessPartnerId(payload.businessPartnerId);

  // Fetch the existing e-mandates for this business partner and creditor to check if the e-mandate was already created via the sign request flow.
  // This happens if the callback receives data that has already been processed, for example if the first callback timed out on the caller side and the payment provider retries the callback.
  const existingEmandatesByCreditorResponse =
    await fetchEmandatesByCreditorRefId(businessPartnerId, creditor.refId);

  debugEmandates(
    'Fetched existing e-mandates for businessPartnerId %s and creditorRefId %s with response: %o',
    businessPartnerId,
    creditor.refId,
    existingEmandatesByCreditorResponse
  );

  if (existingEmandatesByCreditorResponse.status === 'OK') {
    const existingMandates = existingEmandatesByCreditorResponse.content;

    if (
      existingMandates.some(
        (mandate) =>
          mandate.Status === EMANDATE_STATUS_SOURCE.Actief &&
          mandate.SndIban === payload.senderIBAN &&
          mandate.LifetimeTo.includes(EMANDATE_ENDDATE_INDICATOR)
      )
    ) {
      debugEmandates(
        'E-mandate already exists for businessPartnerId %s, creditorRefId %s, senderIBAN %s and signDate %s. No action needed.',
        businessPartnerId,
        creditor.refId,
        payload.senderIBAN,
        payload.eMandateSignDate
      );
      return apiSuccessResult('Already exists');
    }
  }

  const INCLUDE_PHONE_AND_EMAIL = false;
  const businessPartnerResponse = await fetchAfisBusinessPartnerDetails(
    {
      businessPartnerId,
    },
    INCLUDE_PHONE_AND_EMAIL
  );

  debugEmandates(
    'Fetched business partner details for businessPartnerId %s with response: %o',
    businessPartnerId,
    businessPartnerResponse
  );

  if (businessPartnerResponse.status !== 'OK') {
    throw new Error(
      `Error fetching business partner details - ${'message' in businessPartnerResponse ? businessPartnerResponse.message : ''}`
    );
  }

  const businessPartnerDetails = businessPartnerResponse.content;
  const senderIBAN = payload.senderIBAN;
  const senderBIC = payload.senderBIC;

  // Check if this bank account exists in the sender's bank account list.
  // If not add it to the list.
  const bankAccountResponse = await fetchCheckIfIBANexists(
    senderIBAN,
    businessPartnerId
  );
  const bankAccountExists = bankAccountResponse.content?.exists === true;

  debugEmandates(
    'Checked if sender bank account exists for businessPartnerId %s with IBAN %s. Bank account exists: %s. Response: %o',
    businessPartnerId,
    senderIBAN,
    bankAccountExists,
    bankAccountResponse
  );

  if (bankAccountResponse.status !== 'OK') {
    throw new Error(
      `Error checking if bank account exists - ${'message' in bankAccountResponse ? bankAccountResponse.message : ''}`
    );
  }

  if (!bankAccountExists) {
    const bankAccountPayload: AfisBusinessPartnerBankPayload = {
      businessPartnerId,
      iban: senderIBAN,
      bic: senderBIC,
      swiftCode: senderBIC,
      senderName: payload.senderName,
      creditorName: creditor.name,
    };

    const createBankAccountResponse =
      await createBusinessPartnerBankAccount(bankAccountPayload);

    debugEmandates(
      'Created sender bank account for businessPartnerId %s with payload: %o. Response: %o',
      businessPartnerId,
      bankAccountPayload,
      createBankAccountResponse
    );

    if (createBankAccountResponse.status !== 'OK') {
      throw new Error(
        `Error creating bank account - ${'message' in createBankAccountResponse ? createBankAccountResponse.message : ''}`
      );
    }
  } else if (
    bankAccountExists &&
    !bankAccountResponse.content?.eMandateCollectionEnabled
  ) {
    // If the bank account exists but is not yet enabled for e-mandate collection, we update the bank account to enable it for e-mandate collection.
    captureMessage(
      `Bank account with IBAN ${senderIBAN} for businessPartnerId ${businessPartnerId} exists but is not enabled for e-mandate collection.`
    );
  }

  // We start the e-mandate lifetime with an enddate far in the future.
  // The user can later adjust this date.
  const lifetimeTo = AFIS_EMANDATE_RECURRING_DATE_END;
  const houseNumber = businessPartnerDetails.address?.HouseNumber ?? '';
  const houseNumberSupplement =
    businessPartnerDetails.address?.HouseNumberSupplementText ?? '';

  const payloadCreateEmandate: AfisEMandateCreatePayload = {
    // Fixed values needed for API (black box)
    ...afisEMandatePostbodyStatic,

    // Gegevens van de crediteur van het EMandaat (De gemeente Amsterdam)
    ...eMandateReceiver,

    // Gegevens van de debiteur/afgever van het EMandaat
    SndId: businessPartnerId,

    // SndDebtorId is the reference ID of the creditor for this business partner.
    SndDebtorId: creditor.refId,

    // Gegevens geleverd door Debtor bank via EMandaat request
    SndIban: senderIBAN,
    SndBic: senderBIC,

    // These fields are always the same as BusinessPartnerDetails, not coupled to the bankaccount (IBAN) holder.
    SndCity: businessPartnerDetails.address?.CityName ?? '',
    SndCountry: businessPartnerDetails.address?.Country ?? '',
    SndHouse: `${houseNumber}${houseNumberSupplement ? ` ${houseNumberSupplement}` : ''}`,
    SndName1:
      payload.senderName ||
      businessPartnerDetails.firstName ||
      businessPartnerDetails.fullName ||
      '',
    SndName2: businessPartnerDetails.lastName ?? '',
    SndPostal: businessPartnerDetails.address?.PostalCode ?? '',
    SndStreet: businessPartnerDetails.address?.StreetName ?? '',

    SignDate: payload.eMandateSignDate,
    // This data is not available in the payload of the sign request status notification.
    // Therefore, we fill this field with the city of the municipality of Amsterdam.
    SignCity: eMandateReceiver.RecCity,
    LifetimeFrom: isoDateTimeFormatCompact(new Date()),
    LifetimeTo: lifetimeTo,
  };

  if (
    existingEmandatesByCreditorResponse.status === 'OK' &&
    existingEmandatesByCreditorResponse.content.length > 0
  ) {
    await disableOtherActiveEMandatesForCreditor(
      existingEmandatesByCreditorResponse.content.map((x) => x.IMandateId)
    );
  }

  debugEmandates('Creating new e-mandate.', payloadCreateEmandate);
  const response = await createAfisEMandate(payloadCreateEmandate);

  debugEmandates('Create e-mandate response: %o', response);
  if (response.status !== 'OK') {
    throw new Error(
      `Error creating e-mandate - ${'message' in response ? response.message : ''}`
    );
  }

  return response;
}

async function disableOtherActiveEMandatesForCreditor(
  eMandateIds: AfisEMandateSource['IMandateId'][]
) {
  await Promise.all(
    eMandateIds.map((eMandateId) => {
      return deactivateEmandate({
        IMandateId: eMandateId.toString(),
      });
    })
  );
  return apiSuccessResult({ deactivatedIds: eMandateIds });
}

async function createAfisEMandate(payload: AfisEMandateCreatePayload) {
  const config = await getAfisApiConfig({
    method: 'POST',
    data: payload,
    formatUrl: ({ url }) => {
      return `${url}/CreateMandate/ZGW_FI_MANDATE_SRV_01/Mandate_createSet`;
    },
    enableCache: false,
  });

  debugEmandates('Create e-mandate with payload: %o', payload);

  return requestData<AfisEMandateSource>(config);
}

export async function updateAfisEMandate(
  payload: AfisEMandateUpdatePayload,
  transform?: (data: unknown) => Partial<AfisEMandateFrontend>
) {
  const config = await getAfisApiConfig({
    method: 'PUT',
    data: payload,
    enableCache: false,
    formatUrl: ({ url }) => {
      return `${url}/ChangeMandate/ZGW_FI_MANDATE_SRV_01/Mandate_changeSet(IMandateId='${payload.IMandateId}')`;
    },
    transformResponse: transform,
  });

  debugEmandates('Updating e-mandate with payload: %o', payload);

  return requestData<unknown>(config);
}

function getEMandateDetailPath(id: string, vestigingId?: AfisVestigingId) {
  const path = generatePath(themaConfig.detailPageEMandate.route.path, { id });
  return vestigingId ? getAfisVestigingPath(path, vestigingId) : path;
}

function getSignRequestApiUrl(
  sessionID: SessionID,
  businessPartnerId: BusinessPartnerId,
  creditor: AfisEMandateCreditor,
  vestigingId?: AfisVestigingId
) {
  const signRequestPayload: EMandateSignRequestPayload = {
    creditorIBAN: creditor.iban,
    businessPartnerId,
    eMandateSignDate: new Date().toISOString(),
    ...(vestigingId ? { vestigingId } : {}),
  };

  const url = generateFullApiUrlBFF(
    routes.protected.AFIS_EMANDATES_SIGN_REQUEST_URL,
    [
      {
        payload: encryptPayloadAndSessionID(sessionID, signRequestPayload),
      },
    ]
  );

  return url;
}

function getEmandateApiUrl(
  route: string,
  sessionID: SessionID,
  businessPartnerId: BusinessPartnerId,
  afisEMandateSource: AfisEMandateSource
) {
  const url = generateFullApiUrlBFF(route, [
    {
      payload: encryptPayloadAndSessionID(sessionID, {
        businessPartnerId,
        IMandateId: afisEMandateSource.IMandateId.toString(),
      }),
    },
  ]);

  return url;
}

function addEmandateApiUrls(
  sessionID: SessionID,
  businessPartnerId: BusinessPartnerId,
  eMandate: AfisEMandateFrontend,
  creditor: AfisEMandateCreditor,
  afisEMandateSource: AfisEMandateSource | null,
  vestigingId?: AfisVestigingId
) {
  if (afisEMandateSource?.IMandateId) {
    eMandate.deactivateUrl = getEmandateApiUrl(
      routes.protected.AFIS_EMANDATES_DEACTIVATE,
      sessionID,
      businessPartnerId,
      afisEMandateSource
    );
    eMandate.lifetimeUpdateUrl = getEmandateApiUrl(
      routes.protected.AFIS_EMANDATES_UPDATE_LIFETIME,
      sessionID,
      businessPartnerId,
      afisEMandateSource
    );
  }

  eMandate.signRequestUrl = getSignRequestApiUrl(
    sessionID,
    businessPartnerId,
    creditor,
    vestigingId
  );

  eMandate.signRequestStatusUrl = generateFullApiUrlBFF(
    routes.protected.AFIS_EMANDATES_SIGN_REQUEST_STATUS
  );
}

function transformEMandateSource(
  sessionID: SessionID,
  businessPartnerId: BusinessPartnerId,
  creditor: AfisEMandateCreditor,
  eMandatesSource: AfisEMandateSource[],
  vestigingId?: AfisVestigingId
): Readonly<AfisEMandateFrontend> {
  const eMandatesSourceTransformed = eMandatesSource.map(
    (afisEMandateSource) => {
      const dateValidFrom = afisEMandateSource?.LifetimeFrom
        ? isoDateFormat(afisEMandateSource.LifetimeFrom)
        : null;
      const dateValidFromFormatted = toDateFormatted(dateValidFrom);

      const dateValidTo = afisEMandateSource?.LifetimeTo
        ? isoDateFormat(afisEMandateSource.LifetimeTo)
        : null;

      const dateValidToFormatted =
        getEmandateValidityDateFormatted(dateValidTo);
      const currentStatus = (afisEMandateSource?.Status.toString() ??
        EMANDATE_STATUS_FRONTEND.OFF) as EmandateStatusFrontend;

      return {
        dateValidFrom,
        dateValidFromFormatted,
        dateValidTo,
        dateValidToFormatted,
        currentStatus,
        eMandateIdSource: afisEMandateSource.IMandateId.toString(),
        senderIBAN: afisEMandateSource?.SndIban,
        senderName: [afisEMandateSource?.SndName1, afisEMandateSource?.SndName2]
          .filter(Boolean)
          .join(' '), // Firstname + Lastname
        status: getEmandateStatusFrontend(currentStatus, dateValidTo),
      };
    }
  );

  const lastEmandate =
    eMandatesSourceTransformed.at(-1)?.status !== EMANDATE_STATUS_FRONTEND.OFF
      ? eMandatesSourceTransformed.pop()
      : null;
  const lastEmandateSource =
    (lastEmandate ? eMandatesSource.pop() : null) ?? null;

  const {
    dateValidFrom = null,
    dateValidFromFormatted = null,
    dateValidTo = null,
    dateValidToFormatted = null,
    currentStatus = EMANDATE_STATUS_FRONTEND.OFF,
    eMandateIdSource = null,
    senderIBAN = null,
    senderName = null,
    status = EMANDATE_STATUS_FRONTEND.OFF,
  } = lastEmandate ?? {};
  const isActive = isEmandateActive(dateValidTo);
  const id = slug(creditor.name);
  const eMandate: AfisEMandateFrontend = {
    id,
    businessPartnerId,

    eMandateIdSource,
    senderIBAN: isActive ? senderIBAN : null,
    senderName: isActive ? senderName : null,

    creditorName: creditor.name,
    creditorIBAN: creditor.iban,
    creditorDescription: creditor.description,

    dateValidFrom,
    dateValidFromFormatted,
    dateValidTo,
    dateValidToFormatted,
    status,
    displayStatus: getEmandateDisplayStatus(
      currentStatus,
      dateValidTo,
      dateValidFromFormatted
    ),
    history: eMandatesSourceTransformed
      .map((eMandateCompact) => omit(eMandateCompact, ['currentStatus']))
      .toSorted(sortByNumber('eMandateIdSource', 'desc')),
    link: {
      to: getEMandateDetailPath(id, vestigingId),
      title: creditor.name,
    },
  };

  addEmandateApiUrls(
    sessionID,
    businessPartnerId,
    eMandate,
    creditor,
    lastEmandateSource,
    vestigingId
  );

  return eMandate;
}

function getEMandatesSourceByCreditor(
  sourceMandatesASC: AfisEMandateSource[],
  creditor: AfisEMandateCreditor
): AfisEMandateSource[] {
  return sourceMandatesASC.filter((eMandateSource) => {
    return eMandateSource.SndDebtorId === creditor.refId;
  });
}

function transformEMandatesResponse(
  responseData: AfisEMandatesResponseDataSource,
  sessionID: SessionID,
  businessPartnerId: BusinessPartnerId,
  vestigingId?: AfisVestigingId
): AfisEMandateFrontend[] {
  const sourceMandatesASC = getFeedEntryProperties(responseData).toSorted(
    sortByNumber('IMandateId', 'asc')
  );

  return EMandateCreditorsGemeenteAmsterdam.map((creditor) => {
    const afisEMandatesSource = getEMandatesSourceByCreditor(
      sourceMandatesASC,
      creditor
    );

    const eMandate = transformEMandateSource(
      sessionID,
      businessPartnerId,
      creditor,
      afisEMandatesSource,
      vestigingId
    );

    return eMandate;
  }).toSorted(
    thenBy
      .firstBy(function sortByStatus(eMandate: AfisEMandateFrontend) {
        return eMandate.status.toString() === EMANDATE_STATUS_FRONTEND.ON
          ? -1
          : 1;
      })
      .thenBy('creditorName')
  );
}

export async function fetchEmandatesByCreditorRefId(
  businessPartnerId: BusinessPartnerId,
  creditorRefID: AfisEMandateCreditor['refId']
): Promise<ApiResponse<AfisEMandateSource[]>> {
  const config = await getAfisApiConfig({
    formatUrl: ({ url }) => {
      return `${url}/Mandate/ZGW_FI_MANDATE_SRV_01/Mandate_readSet?$filter=SndId eq '${businessPartnerId}'`;
    },
    transformResponse: (responseData) => {
      const sourceMandates =
        getFeedEntryProperties<AfisEMandateSource>(responseData);
      return sourceMandates
        .toSorted(sortByNumber('IMandateId', 'asc'))
        .filter((mandate) => mandate.SndDebtorId === creditorRefID);
    },

    /**
     * We do not want to cache this request, because the e-mandates are updated without direct
     * user interaction.
     * If we would cache this request, the user would __not__ see the latest e-mandates.
     */
    enableCache: false,
  });

  return requestData<AfisEMandateSource[]>(config);
}

export async function fetchEMandates(
  payload: BusinessPartnerIdPayload,
  sessionID: SessionID
): Promise<ApiResponse<AfisEMandateFrontend[] | null>> {
  const config = await getAfisApiConfig({
    formatUrl: ({ url }) => {
      return `${url}/Mandate/ZGW_FI_MANDATE_SRV_01/Mandate_readSet?$filter=SndId eq '${payload.businessPartnerId}'`;
    },
    transformResponse: (responseData) =>
      transformEMandatesResponse(
        responseData,
        sessionID,
        payload.businessPartnerId,
        payload.vestigingId
      ),
    validateStatus(status) {
      // Afis api's are wired through a proxy that handles errors poorly. The SAP api responds with a 400 error that is translated to a 500 error by the proxy.
      return (
        status === HttpStatusCode.Ok ||
        status === HttpStatusCode.InternalServerError
      );
    },
    /**
     * We do not want to cache this request, because the e-mandates are updated without direct
     * user interaction.
     * If we would cache this request, the user would __not__ see the latest e-mandates.
     */
    enableCache: false,
  });

  return requestData<AfisEMandateFrontend[] | null>(config);
}

function createEMandateSignRequestPayload(
  businessPartner: AfisBusinessPartnerDetailsTransformed,
  creditor: AfisEMandateCreditor,
  signRequestPayload: EMandateSignRequestPayload
): POMSignRequestUrlPayload {
  // Commercial users return to the vestiging they started from. Private users keep the existing route.
  const returnUrl = generateFullApiUrlBFF(
    signRequestPayload.vestigingId
      ? afisVestigingRoutePatterns.eMandate.replace(
          ':vestiging',
          encodeURIComponent(signRequestPayload.vestigingId)
        )
      : themaConfig.detailPageEMandate.route.path,
    [
      // In development we mock the API responses from the payment provider, for convenience we add the creditor IBAN to the URL so we can determine in the mock API which response to return.
      IS_DEVELOPMENT ? { iban: creditor.iban } : {},
      { id: slug(creditor.name) },
    ],
    MA_FRONTEND_URL
  );

  const today = new Date();
  const isoDateString = today.toISOString();
  const invoiceDate = isoDateFormat(today);
  const invoiceNumber = `EMandaat-${creditor.refId}-${invoiceDate}`;

  // Required property in the sign request payload to create a unique payment reference for the E-Mandate sign request.
  const paymentReference = `${creditor.refId}-${businessPartner.businessPartnerId}`;
  const idBatch = `mijnamsterdam-emandates-batch-${isoDateFormat(today)}`;
  const idRequestClient = `${creditor.refId}-${businessPartner.businessPartnerId}-${isoDateString}`;

  // Paylinks are valid for 1 day
  const dueDate = add(today, {
    days: AFIS_EMANDATE_SIGN_REQUEST_URL_VALIDITY_IN_DAYS,
  })
    .toISOString()
    .split('T')[0];

  const concerning = `Automatische incasso ${creditor.name}`;

  return {
    last_name:
      businessPartner.lastName || businessPartner.fullName || 'Achternaam',
    debtor_number: businessPartner.businessPartnerId,
    payment_reference: paymentReference,
    concerning,
    batch_name: idBatch,
    request_id: idRequestClient,
    company_name: AFIS_EMANDATE_COMPANY_NAME,
    variable1: signRequestPayload.creditorIBAN,
    due_date: dueDate,
    return_url: returnUrl,
    cid: null,
    payment_modules: ['emandate_recurring'],
    // The Payment provider API cannot handle an E-Mandate request without at least 1 invoice, even if the invoice is not relevant for the E-Mandate.
    // Therefore we add a dummy invoice with the most basic data possible.
    invoices: [
      {
        invoice_number: invoiceNumber,
        invoice_date: invoiceDate,
        invoice_description: concerning,
        invoice_amount: 1,
        invoice_due_date: dueDate,
      },
    ],
  };
}

function transformEMandatesRedirectUrlResponse(
  responseData: POMSignRequestUrlResponseSource,
  businessPartnerId?: BusinessPartnerId,
  sessionID?: SessionID
): AfisEMandateSignRequestResponse | null {
  if (responseData?.paylink) {
    const [statusCheckPayload] = encrypt(
      JSON.stringify({
        paylinkId: responseData.paylink_id,
        businessPartnerId,
        sessionID,
      })
    );
    return {
      redirectUrl: responseData.paylink,
      statusCheckPayload, // Used to check the status of the sign request after the user has completed the sign request flow with the payment provider.
    };
  }
  return null;
}

export async function fetchEmandateSignRequestRedirectUrlFromPaymentProvider(
  eMandateSignRequestPayload: EMandateSignRequestPayload,
  sessionID?: SessionID
) {
  const creditor = EMandateCreditorsGemeenteAmsterdam.find(
    (creditor) => creditor.iban === eMandateSignRequestPayload.creditorIBAN
  );

  if (!creditor) {
    return apiErrorResult(
      'Creditor not found',
      null,
      HttpStatusCode.BadRequest
    );
  }

  const businessPartnerResponse = await fetchAfisBusinessPartnerDetails(
    eMandateSignRequestPayload
  );

  if (businessPartnerResponse.status !== 'OK') {
    return businessPartnerResponse;
  }

  const config = await getApiConfig('POM', {
    method: 'POST',
    formatUrl: ({ url }) => {
      return `${url}/v3/paylinks`;
    },
    transformResponse: (response) =>
      transformEMandatesRedirectUrlResponse(
        response,
        eMandateSignRequestPayload.businessPartnerId,
        sessionID
      ),
    data: createEMandateSignRequestPayload(
      businessPartnerResponse.content,
      creditor,
      eMandateSignRequestPayload
    ),
  });

  const eMandateSignUrlResponse =
    await requestData<AfisEMandateSignRequestResponse | null>(config);

  return eMandateSignUrlResponse;
}

function transformEmandateSignRequestStatus(
  responseDataSource: POMSignRequestStatusResponseSource
): AfisEMandateSignRequestStatusResponse {
  return {
    status: responseDataSource.status ?? 'unknown',
  };
}

export async function fetchEmandateSignRequestStatusFromPaymentProvider(
  eMandateSignRequestStatusPayload: EMandateSignRequestStatusPayload
): Promise<ApiResponse<AfisEMandateSignRequestStatusResponse>> {
  const config = await getApiConfig('POM', {
    method: 'GET',
    formatUrl: ({ url }) => {
      return `${url}/v3/paylinks/${eMandateSignRequestStatusPayload.paylinkId}`;
    },
    enableCache: false,
    transformResponse: transformEmandateSignRequestStatus,
  });

  const eMandateSignUrlResponse =
    await requestData<AfisEMandateSignRequestStatusResponse>(config);

  return eMandateSignUrlResponse;
}

export async function deactivateEmandate(
  eMandateStatusChangePayload: EMandateUpdatePayload
) {
  const now = new Date();
  // The PUT endpoint does not reply with data. Only a status.
  // So we derive the new status from the change payload.
  const LifetimeTo = isoDateTimeFormatCompact(now);

  function transformResponse() {
    const dateValidTo = isoDateFormat(now);
    const dateValidToFormatted = getEmandateValidityDateFormatted(dateValidTo);
    const dateValidFrom = null;
    const dateValidFromFormatted =
      getEmandateValidityDateFormatted(dateValidFrom);
    return {
      dateValidTo,
      dateValidToFormatted,
      status: getEmandateStatusFrontend(
        EMANDATE_STATUS_FRONTEND.OFF,
        dateValidTo
      ),
      displayStatus: getEmandateDisplayStatus(
        EMANDATE_STATUS_FRONTEND.OFF,
        dateValidTo,
        dateValidFromFormatted
      ),
    };
  }

  return updateAfisEMandate(
    { IMandateId: eMandateStatusChangePayload.IMandateId, LifetimeTo },
    transformResponse
  );
}

export const forTesting = {
  addEmandateApiUrls,
  deactivateEmandate,
  createEMandate: createEMandateFromStatusNotificationPayload,
  createEMandateSignRequestPayload,
  fetchEMandates,
  fetchEmandateSignRequestRedirectUrlFromPaymentProvider,
  getEMandateSourceByCreditor: getEMandatesSourceByCreditor,
  getSignRequestApiUrl,
  getEmandateApiUrl,
  handleEmandateLifeTimeUpdate: handleEmandateLifetimeUpdate,
  transformEmandateSignRequestStatus,
  transformEMandateSource,
  transformEMandatesRedirectUrlResponse,
  transformEMandatesResponse,
  updateAfisEMandate,
  createAfisEMandate,
};
