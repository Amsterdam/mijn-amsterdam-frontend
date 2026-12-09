import { isToday } from 'date-fns/isToday';
import { parseISO } from 'date-fns/parseISO';
import { Decimal } from 'decimal.js';
import { generatePath } from 'react-router';
import slug from 'slugme';
import thenby from 'thenby';

import { themaConfig } from '../../../client/apps/bob/pages/Thema/Afis/Afis-thema-config.ts';
import { isEmandateActive } from '../../../universal/helpers/afis.ts';
import {
  type ApiResponse,
  apiErrorResult,
  apiSuccessResult,
  getFailedDependencies,
  getSettledResult,
} from '../../../universal/helpers/api.ts';
import {
  dateSort,
  defaultDateFormat,
  isDateInPast,
  toDateFormatted,
} from '../../../universal/helpers/date.ts';
import {
  capitalizeFirstLetter,
  displayAmount,
} from '../../../universal/helpers/text.ts';
import { entries, uniqueArray } from '../../../universal/helpers/utils.ts';
import { isEnabled } from '../../config/azure-appconfiguration.ts';
import { encryptSessionIdWithRouteIdParam } from '../../helpers/encrypt-decrypt.ts';
import {
  getRequestParamsFromQueryString,
  requestData,
} from '../../helpers/source-api-request.ts';
import { generateFullApiUrlBFF } from '../../routing/route-helpers.ts';
import { captureMessage, trackEvent } from '../monitoring.ts';
import { fetchEMandates } from './afis-e-mandates.ts';
import { getAfisApiConfig, getFeedEntryProperties } from './afis-helpers.ts';
import { featureToggle, routes } from './afis-service-config.ts';
import type {
  AccountingDocumentType,
  AfisEMandateFrontend,
  AfisFacturenOverviewResponse,
  AfisFacturenParams,
  AfisFacturenResponse,
  AfisFactuur,
  AfisFactuurDeelbetalingen,
  AfisFactuurPropertiesSource,
  AfisFactuurState,
  AfisFactuurStateFrontend,
  AfisFactuurTermijn,
  AfisInvoicesPartialPaymentsSource,
  AfisInvoicesSource,
  XmlNullable,
} from './afis-types.ts';

const DEFAULT_PROFIT_CENTER_NAME = 'Gemeente Amsterdam';
const AFIS_MAX_FACTUREN_TOP = 2000;
const FACTUUR_DOCUMENT_ID_LENGTH = 10;
const AFIS_FACTUUR_REQUEST_API_PATH =
  '/API/ZFI_OPERACCTGDOCITEM_CDS/ZFI_OPERACCTGDOCITEM';

export const FACTUUR_STATE_KEYS: AfisFactuurState[] = [
  'open',
  'afgehandeld',
  'overgedragen',
];

const ACCOUNTING_DOCUMENT_TYPES_DEFAULT: AccountingDocumentType[] = [
  'DR',
  'DE',
  'DM',
  'DV',
  'DG',
  'DF',
  'DW',
];

const accountingDocumentTypesByState: Record<
  AfisFacturenParams['state'],
  AccountingDocumentType[]
> = {
  open: ACCOUNTING_DOCUMENT_TYPES_DEFAULT,
  afgehandeld: ACCOUNTING_DOCUMENT_TYPES_DEFAULT,
  overgedragen: ACCOUNTING_DOCUMENT_TYPES_DEFAULT,
  afgehandeldeIncassoTermijnen: ACCOUNTING_DOCUMENT_TYPES_DEFAULT,
  deelbetalingen: ['AB', 'BA'],
};

const select = `$select=IsCleared,ReverseDocument,Paylink,PostingDate,AccountingDocumentCreationDate,ProfitCenterName,DocumentReferenceID,AccountingDocument,AmountInBalanceTransacCrcy,NetDueDate,DunningLevel,DunningBlockingReason,SEPAMandate,ClearingDate,PaymentMethod,PaymentTerms`;

const selectFieldsQueryByState: Record<AfisFacturenParams['state'], string> = {
  open: select,
  afgehandeld: select,
  overgedragen: select,
  afgehandeldeIncassoTermijnen: select,
  deelbetalingen: '$select=AmountInBalanceTransacCrcy,InvoiceReference',
};

const orderByQueryByState: Record<AfisFacturenParams['state'], string> = {
  open: '$orderby=NetDueDate asc, PostingDate asc',
  afgehandeldeIncassoTermijnen: '$orderby=NetDueDate asc, PostingDate asc',
  afgehandeld: '$orderby=ClearingDate desc',
  overgedragen: '$orderby=ClearingDate desc',
  deelbetalingen: '',
};

function getAccountingDocumentTypesFilter(state: AfisFacturenParams['state']) {
  const docTypeFilters = accountingDocumentTypesByState[state]
    .map((type) => `AccountingDocumentType eq '${type}'`)
    .join(' or ');

  return ` and (${docTypeFilters})`;
}

function getIncludeAccountingDocumentIdsFilter(params: AfisFacturenParams) {
  if (!params.includeAccountingDocumentIds?.length) {
    return '';
  }
  const docIdFilters = params.includeAccountingDocumentIds
    .map((type) => `AccountingDocument eq '${type}'`)
    .join(' or ');

  return ` and (${docIdFilters})`;
}

function getExcludeAccountingDocumentIdsFilter(params: AfisFacturenParams) {
  if (!params.excludeAccountingDocumentIds?.length) {
    return '';
  }
  const docIdFilters = params.excludeAccountingDocumentIds
    .map((type) => `AccountingDocument ne '${type}'`)
    .join(' and ');

  return ` and (${docIdFilters})`;
}

function getDateRangeFilter(params: AfisFacturenParams) {
  if (!params.dateFrom && !params.dateTo) {
    return '';
  }

  let dateFilter = '';
  if (params.dateFrom) {
    dateFilter += ` and (AccountingDocumentCreationDate ge datetime'${params.dateFrom}')`;
  }
  if (params.dateTo) {
    dateFilter += ` and (AccountingDocumentCreationDate le datetime'${params.dateTo}')`;
  }
  return dateFilter;
}

function getFactuurRequestQueryParams(
  params: AfisFacturenParams
): Record<string, string> {
  const filters: Record<AfisFacturenParams['state'], string> = {
    // Openstaaand (met betaallink of sepamandaat)
    open: `$filter=Customer eq '${params.businessPartnerID}' and IsCleared eq false`,

    // Alle resterende afgehandelde termijnen so we can display a full set of termijnen
    afgehandeldeIncassoTermijnen: `$filter=Customer eq '${params.businessPartnerID}' and PaymentTerms gt 'B' and SEPAMandate ne '' and IsCleared eq true and (DunningLevel ne '3' or ReverseDocument ne '')`,

    // Afgehandeld (ge-incasseerd, betaald, geannuleerd)
    afgehandeld: `$filter=Customer eq '${params.businessPartnerID}' and IsCleared eq true and (DunningLevel ne '3' or ReverseDocument ne '')`,

    // Overgedragen aan belastingen
    overgedragen: `$filter=Customer eq '${params.businessPartnerID}' and IsCleared eq true and DunningLevel eq '3'`,

    // Deelbetalingen
    deelbetalingen: `$filter=Customer eq '${params.businessPartnerID}' and IsCleared eq false and InvoiceReference ne ''`,
  };

  const top = params.top
    ? Math.min(parseInt(params.top, 10), AFIS_MAX_FACTUREN_TOP)
    : AFIS_MAX_FACTUREN_TOP;
  const query = `?$inlinecount=allpages&${filters[params.state]}${getDateRangeFilter(params)}${getAccountingDocumentTypesFilter(params.state)}${getIncludeAccountingDocumentIdsFilter(params)}${getExcludeAccountingDocumentIdsFilter(params)}&${selectFieldsQueryByState[params.state]}&${orderByQueryByState[params.state]}&$top=${top}`;

  return getRequestParamsFromQueryString(query);
}

function transformDeelbetalingenResponse(
  responseData: AfisInvoicesPartialPaymentsSource
): AfisFactuurDeelbetalingen {
  const feedProperties = getFeedEntryProperties(responseData);
  // Make a map of factuurnummers to total deelbetaling amounts
  const deelbetalingAmountByFactuurnummer: AfisFactuurDeelbetalingen = {};

  return feedProperties.reduce((acc, deelbetaling) => {
    const factuurNummer = deelbetaling.InvoiceReference;

    if (factuurNummer) {
      if (!acc[factuurNummer]) {
        acc[factuurNummer] = new Decimal(0);
      }

      if (deelbetaling.AmountInBalanceTransacCrcy) {
        acc[factuurNummer] = acc[factuurNummer].plus(
          deelbetaling.AmountInBalanceTransacCrcy
        );
      }
    }

    return acc;
  }, deelbetalingAmountByFactuurnummer);
}

async function fetchAfisFacturenDeelbetalingen(
  params: AfisFacturenParams
): Promise<ApiResponse<AfisFactuurDeelbetalingen | null>> {
  const config = await getAfisApiConfig({
    params: getFactuurRequestQueryParams(params),
    formatUrl: ({ url }) => url + AFIS_FACTUUR_REQUEST_API_PATH,
    transformResponse: transformDeelbetalingenResponse,
  });

  return requestData<AfisFactuurDeelbetalingen>(config);
}

function getFactuurnummer(
  invoice: Pick<
    AfisFactuurPropertiesSource,
    'AccountingDocument' | 'DocumentReferenceID'
  >
) {
  const factuurDocumentId = String(invoice.AccountingDocument);
  const factuurNummer = String(
    factuurDocumentId || invoice.DocumentReferenceID
  );
  return factuurNummer;
}

function getFactuurDocumentId(id: string) {
  return id.padStart(FACTUUR_DOCUMENT_ID_LENGTH, '0');
}

function isFactuurCreatedInAFIS(factuurDocumentId: string) {
  return factuurDocumentId.length >= FACTUUR_DOCUMENT_ID_LENGTH;
}

function getInvoiceAmount(
  invoice: Pick<AfisFactuurPropertiesSource, 'AmountInBalanceTransacCrcy'>,
  deelbetalingAmount?: Decimal
): Decimal {
  let amountInBalanceTransacCrcy = new Decimal(
    invoice.AmountInBalanceTransacCrcy ?? 0
  );

  if (deelbetalingAmount) {
    amountInBalanceTransacCrcy =
      amountInBalanceTransacCrcy.plus(deelbetalingAmount); // is a negative value
  }

  return amountInBalanceTransacCrcy;
}

function transformFactuur(
  state: AfisFactuurState,
  sourceInvoice: XmlNullable<AfisFactuurPropertiesSource>,
  sessionID: SessionID,
  deelbetalingen?: AfisFactuurDeelbetalingen
): AfisFactuur {
  const invoice = replaceXmlNulls(sourceInvoice);
  const accountingDocumentId = String(invoice.AccountingDocument);
  const factuurDocumentId = getFactuurDocumentId(accountingDocumentId);
  const factuurNummer = getFactuurnummer(invoice);

  let factuurDocumentIdEncrypted: string | null = null;

  if (isFactuurCreatedInAFIS(accountingDocumentId)) {
    factuurDocumentIdEncrypted = encryptSessionIdWithRouteIdParam(
      sessionID,
      factuurDocumentId
    );
  }

  const deelbetaling = deelbetalingen?.[factuurNummer];
  const hasDeelbetaling = !!deelbetaling;
  const eMandateId = invoice.SEPAMandate?.toString() ?? null;
  const amountOriginal = getInvoiceAmount(invoice);
  const amountPayed = getInvoiceAmount(invoice, deelbetaling);
  const amountPayedFormatted = `€${amountPayed ? displayAmount(parseFloat(amountPayed.toFixed(2))) : '0,00'}`;
  const amountOriginalFormatted = `€${amountOriginal ? displayAmount(parseFloat(amountOriginal.toFixed(2))) : '0,00'}`;

  let debtClearingDate = null;
  let debtClearingDateFormatted = null;

  if (invoice.ClearingDate) {
    debtClearingDate = invoice.ClearingDate;
    debtClearingDateFormatted = defaultDateFormat(debtClearingDate);
  }

  const status = determineFactuurStatus(invoice, amountPayed, hasDeelbetaling);

  const documentDownloadLink = factuurDocumentIdEncrypted
    ? generateFullApiUrlBFF(routes.protected.AFIS_DOCUMENT_DOWNLOAD, [
        { id: factuurDocumentIdEncrypted },
      ])
    : null;

  const factuur: AfisFactuur = {
    id: slug(
      `${factuurDocumentId}-${factuurNummer}-${invoice.NetDueDate ?? invoice.PostingDate}`
    ),
    afzender: invoice.ProfitCenterName || DEFAULT_PROFIT_CENTER_NAME,
    datePublished:
      invoice.AccountingDocumentCreationDate || invoice.PostingDate || null,
    datePublishedFormatted: toDateFormatted(
      invoice.AccountingDocumentCreationDate || invoice.PostingDate
    ),
    paymentDueDate: invoice.NetDueDate,
    paymentDueDateFormatted: defaultDateFormat(invoice.NetDueDate),
    debtClearingDate,
    debtClearingDateFormatted,
    amountPayed: amountPayed.toFixed(2),
    amountPayedFormatted,
    amountOriginal: amountOriginal.toFixed(2),
    amountOriginalFormatted,
    factuurNummer,
    factuurDocumentId,
    status,
    statusDescription: '',
    paylink: invoice.Paylink ? invoice.Paylink : null,
    eMandateId,
    documentDownloadLink,
    link: {
      to: generatePath(themaConfig.detailPage.route.path, {
        state,
        factuurNummer,
      }),
      title: `Factuur ${factuurNummer}`,
    },
  };

  factuur.statusDescription = determineFactuurStatusDescription(
    factuur,
    !!invoice.IsCleared,
    hasDeelbetaling
  );

  return factuur;
}

/** Replace all values that is an XML Null value with just the value `null`. */
function replaceXmlNulls(
  sourceInvoice: XmlNullable<AfisFactuurPropertiesSource>
): AfisFactuurPropertiesSource {
  const withoutXmlNullable = Object.entries(sourceInvoice).map(([key, val]) => {
    if (typeof val === 'object' && val !== null && val['@null']) {
      return [key, null];
    }
    return [key, val];
  });
  return Object.fromEntries(withoutXmlNullable);
}

function getTermijnPaymentStatus(
  factuur: AfisFactuur,
  eMandate: AfisEMandateFrontend | undefined
): string {
  if (factuur.debtClearingDate) {
    return `Betaald op ${factuur.debtClearingDateFormatted}`;
  }

  if (eMandate && !isEmandateActive(eMandate.status, eMandate.dateValidTo)) {
    return 'Automatische incasso is gestopt';
  }

  if (
    factuur.paymentDueDate &&
    isDateInPast(factuur.paymentDueDate, new Date())
  ) {
    return `Openstaand - termijn verstreken`;
  }

  return 'Gepland';
}

function getTermijnStatusDescription(
  factuur: AfisFactuur,
  term: string,
  eMandate: AfisEMandateFrontend | undefined
): string {
  if (factuur.debtClearingDate) {
    return `${term} - ${factuur.amountOriginalFormatted}\nBetaald op ${factuur.debtClearingDateFormatted}`;
  }
  if (eMandate && !isEmandateActive(eMandate.status, eMandate.dateValidTo)) {
    return `${term} - ${factuur.amountOriginalFormatted} Automatische incasso is gestopt`;
  }
  if (
    factuur.paymentDueDate &&
    isDateInPast(factuur.paymentDueDate, new Date())
  ) {
    return `${term} - ${factuur.amountOriginalFormatted}\nOpenstaand - termijn verstreken`;
  }

  return `${term} - ${factuur.amountOriginalFormatted} Gepland`;
}

function getEmandateForFactuur(
  factuur: AfisFactuur,
  eMandates: AfisEMandateFrontend[]
): AfisEMandateFrontend | undefined {
  if (!factuur.eMandateId) {
    return undefined;
  }

  const mandate = eMandates.find(
    (item) =>
      item.eMandateIdSource === factuur.eMandateId ||
      item.history.some(
        (historyItem) => historyItem.eMandateIdSource === factuur.eMandateId
      )
  );

  if (!mandate || mandate.eMandateIdSource === factuur.eMandateId) {
    return mandate;
  }

  const historicalMandate = mandate.history.find(
    (item) => item.eMandateIdSource === factuur.eMandateId
  );

  return historicalMandate ? { ...mandate, ...historicalMandate } : mandate;
}

function combineTermijnFacturen(
  facturen: AfisFactuur[],
  eMandates: AfisEMandateFrontend[] = []
): AfisFactuur[] {
  const grouped: { [key: string]: AfisFactuur[] } = {};

  for (const factuur of facturen) {
    const key = factuur.factuurNummer;
    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(factuur);
  }

  const facturenUpdated: AfisFactuur[] = [];

  for (const facturen of Object.values(grouped)) {
    // Multiple facturen with the same factuurNummer means that these are termijn facturen.
    // We combine these into one main factuur with the rest as termijnen to be able to display them in a grouped way on the frontend.
    if (facturen.length > 1) {
      const facturenSorted = facturen.toSorted(
        dateSort('paymentDueDate', 'asc')
      );

      const termijnen: AfisFactuurTermijn[] = facturenSorted.map(
        (factuur, index) => {
          const term = `${index + 1}`.padStart(2, '0');
          const eMandate = getEmandateForFactuur(factuur, eMandates);
          return {
            id: factuur.id,
            paymentDueDate: factuur.paymentDueDate,
            paymentDueDateFormatted: factuur.paymentDueDateFormatted,
            debtClearingDate: factuur.debtClearingDate,
            debtClearingDateFormatted: factuur.debtClearingDateFormatted,
            amountOriginal: factuur.amountOriginal,
            amountOriginalFormatted: factuur.amountOriginalFormatted,
            term,
            statusDescription: getTermijnStatusDescription(
              factuur,
              term,
              eMandate
            ),
            paymentStatus: getTermijnPaymentStatus(factuur, eMandate),
          };
        }
      );
      const lastTermijn = facturenSorted.at(-1)!;
      facturenUpdated.push({
        // Add the last factuur as "main" factuur. Assign the rest of the termijn facturen as termijnen to this main factuur.
        // We do this because the final payment due date should be the last one.
        ...lastTermijn,
        termijnen,
        statusDescription: `Factuur in ${termijnen.length} termijnen${lastTermijn.eMandateId ? ' per automatische incasso' : ''}.`,
      });
    } else {
      // These are not termijnen facturen, so we just add them as they are.
      facturenUpdated.push(...facturen);
    }
  }

  return facturenUpdated;
}

function transformFacturen(
  state: AfisFactuurState,
  responseData: AfisInvoicesSource,
  sessionID: SessionID,
  deelbetalingen?: AfisFactuurDeelbetalingen
): AfisFacturenResponse {
  const feedProperties = getFeedEntryProperties(responseData);
  const count = responseData?.feed?.count ?? feedProperties.length;
  const facturenTransformed = feedProperties
    .filter((invoiceProperties) => {
      return featureToggle.filterOutUndownloadableFacturenActive
        ? isDownloadAvailable(
            invoiceProperties.AccountingDocumentCreationDate ||
              invoiceProperties.PostingDate
          )
        : true;
    })
    .map((invoiceProperties) => {
      return transformFactuur(
        state,
        invoiceProperties,
        sessionID,
        deelbetalingen
      );
    });

  return {
    count,
    state,
    facturen: facturenTransformed,
  };
}

/** Checks if a factuur is available for download.
 *
 * A factuur can only be downloaded after a certain time on the day it was created.
 * This because PDF's of invoices are generated by a batch job running at a later time.
 * */
function isDownloadAvailable(documentDate: string): boolean {
  if (!documentDate) {
    // Return true if we cannot determine the documentDate.
    // This should not be the case. However if it does happen we at least show the factuur to the user.
    return true;
  }

  const dateCreated = parseISO(documentDate);
  const now = new Date();

  const isCreatedInTheFuture = dateCreated.getTime() > now.getTime();
  if (isCreatedInTheFuture) {
    return false;
  }

  if (isToday(dateCreated)) {
    const FACTUUR_AVAILABLE_AFTER_N_OCLOCK = 19;
    return now.getHours() >= FACTUUR_AVAILABLE_AFTER_N_OCLOCK;
  }

  return true;
}

const DUNNING_BLOCKING_LEVEL_OVERGEDRAGEN_AAN_BELASTINGEN = 3;
const paymentTermsRegex = /B\d{3}/;

function determineFactuurStatus(
  sourceInvoice: AfisFactuurPropertiesSource,
  amountPayed: Decimal,
  hasDeelbetaling: boolean
): AfisFactuur['status'] {
  switch (true) {
    case sourceInvoice.IsCleared === false &&
      !!sourceInvoice.DunningBlockingReason:
      return 'in-dispuut';

    case !!sourceInvoice.ReverseDocument:
      return 'geannuleerd';

    case sourceInvoice.IsCleared === true &&
      sourceInvoice.DunningLevel ===
        DUNNING_BLOCKING_LEVEL_OVERGEDRAGEN_AAN_BELASTINGEN:
      return 'overgedragen-aan-belastingen';

    case amountPayed.lt(0):
      return 'geld-terug';

    case !!sourceInvoice.NetDueDate &&
      sourceInvoice.IsCleared === false &&
      isDateInPast(sourceInvoice.NetDueDate, new Date()) &&
      (sourceInvoice.DunningLevel === 1 || sourceInvoice.DunningLevel === 2):
      return 'herinnering';

    // Facturen from 2024 don't seem to have a SepaMandate coupled.
    case featureToggle.termijnFacturenActive &&
      sourceInvoice.PaymentMethod !== 'B' &&
      paymentTermsRegex.test(sourceInvoice.PaymentTerms):
      return 'factuur-in-termijnen';

    case !!sourceInvoice.SEPAMandate && sourceInvoice.PaymentMethod !== 'B':
      return 'automatische-incasso';

    case sourceInvoice.IsCleared === false &&
      sourceInvoice.PaymentMethod === 'B' &&
      !sourceInvoice.Paylink:
      return 'handmatig-betalen';

    case sourceInvoice.IsCleared === false && hasDeelbetaling:
      return 'gedeeltelijke-betaling';

    case sourceInvoice.IsCleared === false:
      return sourceInvoice.Paylink ? 'openstaand' : 'handmatig-betalen';

    case sourceInvoice.IsCleared === true:
      return 'betaald';

    default:
      captureMessage("Error: invoice status 'onbekend' (unknown)", {
        severity: 'error',
      });
      // Unknown status
      return 'onbekend';
  }
}

function determineFactuurStatusDescription(
  factuur: AfisFactuur,
  isCleared: boolean,
  hasDeelbetaling: boolean = false
) {
  const {
    status,
    amountPayedFormatted,
    amountOriginalFormatted,
    debtClearingDateFormatted,
  } = factuur;
  // Openstaand bedrag
  const amountPayed = amountPayedFormatted.replace('-', '');
  // Origineel bedrag
  const amountOriginal = amountOriginalFormatted.replace('-', '');

  switch (status) {
    case 'openstaand':
      return `${amountOriginal} betaal nu`;
    case 'herinnering':
      return `${amountOriginal} betaaltermijn verstreken: gelieve te betalen volgens de instructies in de herinneringsbrief die u per e-mail of post heeft ontvangen.`;
    case 'in-dispuut':
      return `${amountOriginal} in dispuut`;
    case 'gedeeltelijke-betaling':
      return `Uw factuur van ${amountOriginal} is nog niet volledig betaald. Maak het resterend bedrag van ${amountPayed} over onder vermelding van de gegevens op uw factuur.`;
    case 'handmatig-betalen':
      return `Uw factuur is nog niet betaald. Maak het bedrag van ${amountOriginal} over onder vermelding van de gegevens op uw factuur.`;
    case 'geld-terug':
      return `Het bedrag van ${amountOriginal} ${isCleared ? 'is' : 'wordt'} verrekend met openstaande facturen of teruggestort op uw rekening.`;
    case 'betaald':
      return hasDeelbetaling
        ? `Op ${debtClearingDateFormatted} heeft u het gehele bedrag van ${amountOriginal} voldaan.`
        : `${amountOriginal} betaald op ${debtClearingDateFormatted}`;
    case 'factuur-in-termijnen':
    case 'automatische-incasso': {
      if (factuur.eMandateId) {
        return isCleared
          ? `${amountOriginal} is door middel van een automatisch incasso op ${debtClearingDateFormatted} van uw rekening afgeschreven.`
          : `${amountOriginal} wordt automatisch van uw rekening afgeschreven.`;
      }
      return isCleared
        ? `${amountOriginal} betaald op ${debtClearingDateFormatted}`
        : `Uw factuur is nog niet geheel betaald. Maak het bedrag van de resterende termijn(en) over onder vermelding van de gegevens op uw factuur.`;
    }

    case 'geannuleerd':
      return `${amountOriginal} geannuleerd op ${debtClearingDateFormatted}`;
    case 'overgedragen-aan-belastingen':
      return `${amountOriginal} is overgedragen aan het incasso- en invorderingstraject van directie Belastingen op ${debtClearingDateFormatted}`;
    default:
      return capitalizeFirstLetter(status ?? '');
  }
}

export async function fetchAfisFacturen(
  sessionID: SessionID,
  params: AfisFacturenParams
): Promise<ApiResponse<AfisFacturenResponse | null>> {
  let deelbetalingen: AfisFactuurDeelbetalingen | undefined;

  if (params.state === 'open' || params.state === 'afgehandeld') {
    const facturenDeelbetalingenResponse =
      await fetchAfisFacturenDeelbetalingen({
        state: 'deelbetalingen',
        businessPartnerID: params.businessPartnerID,
      });

    if (
      facturenDeelbetalingenResponse.status === 'OK' &&
      facturenDeelbetalingenResponse.content !== null
    ) {
      deelbetalingen = facturenDeelbetalingenResponse.content;
    }
  }

  const config = await getAfisApiConfig({
    params: getFactuurRequestQueryParams(params),
    formatUrl: ({ url }) => url + AFIS_FACTUUR_REQUEST_API_PATH,
    transformResponse: (responseData) =>
      transformFacturen(params.state, responseData, sessionID, deelbetalingen),
  });

  return requestData<AfisFacturenResponse>(config);
}

function getTermijnFactuurAccountingDocumentIds(
  facturen: AfisFactuur[]
): string[] {
  return uniqueArray(
    facturen
      .filter((factuur) => 'factuur-in-termijnen' === factuur.status)
      .map((factuur) => factuur.factuurNummer)
  );
}

async function fetchEMandatesForFacturen(
  sessionID: SessionID,
  businessPartnerID: string,
  facturen: AfisFactuur[],
  knownEMandates?: AfisEMandateFrontend[]
): Promise<AfisEMandateFrontend[] | undefined> {
  if (
    knownEMandates !== undefined ||
    !isEnabled('AFIS.EMandates') ||
    !facturen.some((factuur) => !!factuur.eMandateId)
  ) {
    return knownEMandates;
  }

  const response = await fetchEMandates(
    { businessPartnerId: businessPartnerID },
    sessionID
  );
  return response.status === 'OK' && Array.isArray(response.content)
    ? response.content
    : undefined;
}

async function fetchAfisOpenFacturenIncludingAfgehandeldeTermijnFacturen(
  sessionID: SessionID,
  params: Omit<AfisFacturenParams, 'state'>,
  knownEMandates?: AfisEMandateFrontend[]
): Promise<{
  response: ApiResponse<AfisFacturenResponse>;
  eMandates: AfisEMandateFrontend[] | undefined;
}> {
  const facturenOpenResponse = await fetchAfisFacturen(sessionID, {
    state: 'open',
    businessPartnerID: params.businessPartnerID,
  });
  const eMandates =
    facturenOpenResponse.status === 'OK'
      ? await fetchEMandatesForFacturen(
          sessionID,
          params.businessPartnerID,
          facturenOpenResponse.content?.facturen ?? [],
          knownEMandates
        )
      : knownEMandates;

  if (facturenOpenResponse.status !== 'OK') {
    return {
      response: facturenOpenResponse,
      eMandates,
    };
  }

  if (!featureToggle.termijnFacturenActive) {
    return {
      response: facturenOpenResponse as ApiResponse<AfisFacturenResponse>,
      eMandates,
    };
  }

  const includeAccountingDocumentIds = getTermijnFactuurAccountingDocumentIds(
    facturenOpenResponse.content?.facturen ?? []
  );

  // Fetch the possibly afgehandeld termijn facturen. These are the termijnen of which at least 1 termijn is still open.
  // We want to include these termijnen in the open facturen overview, so we can show a complete overview of all termijnen of a factuur.
  // This query does not include termijnen from <= 2024 because these, migrated data, don't have a SEPAMandate coupled.
  const possiblyAfgehandeldTermijnenFacturenResponse = await fetchAfisFacturen(
    sessionID,
    {
      state: 'afgehandeldeIncassoTermijnen',
      businessPartnerID: params.businessPartnerID,
      includeAccountingDocumentIds,
    }
  );

  // Combine the open facturen with the possibly afgehandeld termijn facturen.
  const openAndTermijnFacturenCombined = combineTermijnFacturen(
    [
      facturenOpenResponse.content?.facturen ?? [],
      possiblyAfgehandeldTermijnenFacturenResponse.content?.facturen ?? [],
    ].flat(),
    eMandates
  );

  return {
    response: apiSuccessResult(
      {
        count: openAndTermijnFacturenCombined.length,
        state: 'open',
        facturen: openAndTermijnFacturenCombined,
      },
      getFailedDependencies({
        termijnen: possiblyAfgehandeldTermijnenFacturenResponse,
      })
    ),
    eMandates,
  };
}

export async function fetchAfisFacturenOverview(
  sessionID: SessionID,
  params: Omit<AfisFacturenParams, 'state' | 'top'>
) {
  // Fetches all open facturen including related afgehandelde termijn facturen.
  const openstaandeFacturenResult =
    await fetchAfisOpenFacturenIncludingAfgehandeldeTermijnFacturen(sessionID, {
      businessPartnerID: params.businessPartnerID,
    });
  const openstaandeFacturenResponse = openstaandeFacturenResult.response;
  const afgehandeldeFacturenRequest = fetchAfisFacturenByState(
    sessionID,
    {
      ...params,
      top: '30', // Unlikely but the top 3 facturen could all be afgehandelde termijnfacturen consisting of 10 termijnen each.
      state: 'afgehandeld',
    },
    openstaandeFacturenResult.eMandates
  );
  const overgedragenFacturenRequest = fetchAfisFacturenByState(
    sessionID,
    {
      ...params,
      top: '30', // Unlikely but the top 3 facturen could all be overgedragen termijnfacturen consisting of 10 termijnen each.
      state: 'overgedragen',
    },
    openstaandeFacturenResult.eMandates
  );

  const [afgehandeldeFacturenResponse, overgedragenFacturenResponse] =
    await Promise.allSettled([
      afgehandeldeFacturenRequest,
      overgedragenFacturenRequest,
    ]);

  const afgehandeldeFacturenResult = getSettledResult(
    afgehandeldeFacturenResponse
  );
  const overgedragenFacturenResult = getSettledResult(
    overgedragenFacturenResponse
  );

  let openFacturenContent: AfisFacturenResponse | null =
    openstaandeFacturenResponse.content;

  if (openstaandeFacturenResponse.status === 'OK') {
    const facturenOpen = openFacturenContent?.facturen ?? [];
    const facturen = facturenOpen.sort(
      thenby
        .firstBy((factuur: AfisFactuur) =>
          factuur.status === 'herinnering' ? -1 : 1
        )
        .thenBy((factuur: AfisFactuur) =>
          [
            'gedeeltelijke-betaling',
            'handmatig-betalen',
            'openstaand',
          ].includes(factuur.status)
            ? -1
            : 1
        )
        .thenBy(dateSort('paymentDueDate', 'asc'))
    );

    const openFacturenContentSorted: AfisFacturenResponse = {
      count: openFacturenContent?.count ?? 0,
      state: 'open',
      facturen,
    };

    openFacturenContent = openFacturenContentSorted;

    const eMandates = openstaandeFacturenResult.eMandates;
    if (eMandates !== undefined) {
      const facturenWithMandateInfo = facturen.map((factuur) => {
        if (factuur.eMandateId) {
          const eMandate = getEmandateForFactuur(factuur, eMandates);
          const hasActiveEmandate =
            !!eMandate &&
            isEmandateActive(eMandate.status, eMandate.dateValidTo);
          if (!hasActiveEmandate) {
            return {
              ...factuur,
              statusDescription: `${factuur.statusDescription} <br><strong>Let op! De automatische incasso is gestopt. Betaal de factuur zelf via uw bank.</strong>`,
            };
          }
        }
        return factuur;
      });
      openFacturenContent.facturen = facturenWithMandateInfo;
    }
  }

  const facturenOverview: AfisFacturenOverviewResponse = {
    open: openFacturenContent ?? null,
    afgehandeld: afgehandeldeFacturenResult.content ?? null,
    overgedragen: overgedragenFacturenResult.content ?? null,
  };

  const failedDependencies = getFailedDependencies({
    open: openstaandeFacturenResponse,
    afgehandeld: afgehandeldeFacturenResult,
    overgedragen: overgedragenFacturenResult,
  });

  if (
    failedDependencies &&
    Object.keys(facturenOverview).every((key) => key in failedDependencies)
  ) {
    return apiErrorResult('Facturen ophalen mislukt.', null);
  }

  // Prepare data for monitoring
  const countByState = entries(facturenOverview).reduce(
    (acc, [state, content]) => {
      if (content === null) {
        return acc;
      }
      return {
        ...acc,
        [state]: content?.count ?? -1,
      };
    },
    {}
  );

  if (Object.keys(countByState).length > 0) {
    // Log the count of facturen per state in Application Insights
    trackEvent('afis-facturen-per-categorie', countByState);
  }

  return apiSuccessResult(facturenOverview, failedDependencies);
}

export async function fetchAfisFacturenByState(
  sessionID: SessionID,
  params: Omit<AfisFacturenParams, 'state'> & {
    state: AfisFactuurStateFrontend;
  },
  knownEMandates?: AfisEMandateFrontend[]
): Promise<ApiResponse<AfisFacturenResponse | null>> {
  if (params.state === 'open') {
    const openFacturenResult =
      await fetchAfisOpenFacturenIncludingAfgehandeldeTermijnFacturen(
        sessionID,
        params,
        knownEMandates
      );
    return openFacturenResult.response;
  }

  let excludeAccountingDocumentIds: string[] = [];
  let eMandates = knownEMandates;

  if (params.state === 'afgehandeld') {
    // We want to exclude afgehandelde termijnen if we still have them in the open facturen. This happens when some termijnen are afgehandeld and some are open.
    // So we get all open facturen including the afgehandelde termijn facturen and then we can exclude these from the afgehandeld request.
    const openFacturenResult =
      await fetchAfisOpenFacturenIncludingAfgehandeldeTermijnFacturen(
        sessionID,
        {
          businessPartnerID: params.businessPartnerID,
        },
        knownEMandates
      );
    const openAndRelatedAfgehandeldeTermijnFacturen =
      openFacturenResult.response;

    if (
      openAndRelatedAfgehandeldeTermijnFacturen.status === 'OK' &&
      openAndRelatedAfgehandeldeTermijnFacturen.content
    ) {
      eMandates = openFacturenResult.eMandates;
      excludeAccountingDocumentIds = getTermijnFactuurAccountingDocumentIds(
        openAndRelatedAfgehandeldeTermijnFacturen.content.facturen
      );
    }
  }

  const facturenResponse = await fetchAfisFacturen(sessionID, {
    ...params,
    excludeAccountingDocumentIds,
  });

  if (
    facturenResponse.content !== null &&
    facturenResponse.status === 'OK' &&
    ['afgehandeld', 'overgedragen'].includes(params.state)
  ) {
    eMandates = await fetchEMandatesForFacturen(
      sessionID,
      params.businessPartnerID,
      facturenResponse.content.facturen,
      eMandates
    );

    const facturen = combineTermijnFacturen(
      facturenResponse.content?.facturen ?? [],
      eMandates
    );
    if (params.state === 'afgehandeld') {
      facturen.sort(dateSort('debtClearingDate', 'desc'));
    } else {
      facturen.sort(dateSort('paymentDueDate', 'asc'));
    }
    return apiSuccessResult({
      ...facturenResponse.content,
      facturen,
    });
  }

  return facturenResponse;
}

export const forTesting = {
  determineFactuurStatus,
  determineFactuurStatusDescription,
  fetchAfisFacturenDeelbetalingen,
  isDownloadAvailable,
  getFactuurRequestQueryParams,
  getAccountingDocumentTypesFilter,
  getInvoiceAmount,
  getFactuurnummer,
  getFactuurDocumentId,
  replaceXmlNulls,
  transformDeelbetalingenResponse,
  transformFacturen,
  transformFactuur,
  getEmandateForFactuur,
  getTermijnPaymentStatus,
  getTermijnStatusDescription,
};
