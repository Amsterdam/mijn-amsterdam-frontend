import {
  AFIS_VESTIGING_ONBEKEND,
  AFIS_VESTIGING_ONBEKEND_TITLE,
  getAfisVestigingPath,
} from '../../../client/apps/bob/pages/Thema/Afis/Afis-thema-config.ts';
import {
  type ApiResponse,
  apiErrorResult,
  apiSuccessResult,
  type FailedDependencies,
  hasFailedDependency,
} from '../../../universal/helpers/api.ts';
import { encryptPayloadAndSessionID } from '../../helpers/encrypt-decrypt.ts';
import { fetchBusinessPartnerFullName } from './afis-business-partner.ts';
import {
  fetchAfisFacturenByState,
  fetchAfisFacturenOverview,
} from './afis-facturen.ts';
import { sortAfisFacturen } from './afis-helpers.ts';
import type {
  AfisFacturenCount,
  AfisFacturenOverviewResponse,
  AfisFacturenResponse,
  AfisFacturenScopePayload,
  AfisFactuur,
  AfisFactuurAccountContext,
  AfisFactuurState,
  AfisFactuurStateFrontend,
  AfisVestiging,
  AfisVestigingId,
  BusinessPartnerId,
  BusinessPartnerIdPayload,
} from './afis-types.ts';

export const AFIS_FACTUUR_STATES_FRONTEND: AfisFactuurStateFrontend[] = [
  'open',
  'afgehandeld',
  'overgedragen',
];

export type AfisAuthorizedAccount = {
  businessPartnerId: BusinessPartnerId;
  vestigingsnummer: string | null;
};

export type AfisAccountGroup = {
  id: AfisVestigingId;
  vestigingsnummer: string | null;
  /** Sorted ascending: the first id is the payment preferences account. */
  businessPartnerIds: BusinessPartnerId[];
};

function compareBusinessPartnerIds(a: string, b: string) {
  // Ids are zero padded to the same length, compare numerically to be safe.
  const diff = BigInt(a) - BigInt(b);
  return diff === 0n ? 0 : diff < 0n ? -1 : 1;
}

/**
 * Groups authorized accounts by vestigingsnummer. Accounts without a vestigingsnummer are combined into one
 * "onbekend" group which is listed last.
 */
export function groupAfisAccounts(
  accounts: AfisAuthorizedAccount[]
): AfisAccountGroup[] {
  const groups = new Map<AfisVestigingId, AfisAccountGroup>();

  for (const account of accounts) {
    const vestigingsnummer = account.vestigingsnummer || null;
    const id = vestigingsnummer ?? AFIS_VESTIGING_ONBEKEND;
    const group = groups.get(id) ?? {
      id,
      vestigingsnummer,
      businessPartnerIds: [],
    };
    if (!group.businessPartnerIds.includes(account.businessPartnerId)) {
      group.businessPartnerIds.push(account.businessPartnerId);
    }
    groups.set(id, group);
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      businessPartnerIds: group.businessPartnerIds.toSorted(
        compareBusinessPartnerIds
      ),
    }))
    .toSorted((a, b) => {
      if (!a.vestigingsnummer) {
        return 1;
      }
      if (!b.vestigingsnummer) {
        return -1;
      }
      return a.vestigingsnummer.localeCompare(b.vestigingsnummer);
    });
}

export function getAfisVestigingTitle(
  vestigingsnummer: string | null,
  name: string | null
) {
  if (!vestigingsnummer) {
    return AFIS_VESTIGING_ONBEKEND_TITLE;
  }
  return name || `Vestiging ${vestigingsnummer}`;
}

/**
 * Returns the AFIS debiteurnaam only when every account in the group could be looked up and they share one name.
 * This is not an official (KvK) establishment name.
 */
async function fetchUnambiguousDebiteurnaam(
  businessPartnerIds: BusinessPartnerId[]
): Promise<string | null> {
  const responses = await Promise.all(
    businessPartnerIds.map((businessPartnerId) =>
      fetchBusinessPartnerFullName(businessPartnerId)
    )
  );
  if (responses.some((response) => response.status !== 'OK')) {
    return null;
  }
  const names = new Set(
    responses
      .map((response) =>
        response.status === 'OK' ? response.content?.fullName?.trim() : null
      )
      .filter((name): name is string => !!name)
  );
  return names.size === 1 ? Array.from(names)[0] : null;
}

function mergeFacturenResponses(
  state: AfisFactuurState,
  responses: Array<AfisFacturenResponse | null>,
  top?: number
): AfisFacturenResponse {
  const facturen = sortAfisFacturen(
    state,
    responses.flatMap((response) => response?.facturen ?? [])
  );
  return {
    state,
    count: responses.reduce((sum, response) => sum + (response?.count ?? 0), 0),
    facturen: top ? facturen.slice(0, top) : facturen,
  };
}

/**
 * Adds the vestiging and owning account to invoices. Links point into the vestiging so a search result or deep link
 * always opens the invoice in the right context.
 */
function addFactuurContext(
  factuur: AfisFactuur,
  scope: AfisFacturenScopePayload,
  accountContext: AfisFactuurAccountContext
): AfisFactuur {
  return {
    ...factuur,
    ...(scope.vestigingId
      ? {
          link: {
            ...factuur.link,
            to: getAfisVestigingPath(factuur.link.to, scope.vestigingId),
          },
          vestigingTitle: scope.vestigingTitle,
        }
      : null),
    accountContext,
  };
}

function getAccountContexts(
  sessionID: SessionID,
  scope: AfisFacturenScopePayload
) {
  return scope.businessPartnerIds.map((businessPartnerId, index) => {
    const payload: BusinessPartnerIdPayload = {
      businessPartnerId,
      ...(scope.vestigingId ? { vestigingId: scope.vestigingId } : null),
    };
    return {
      businessPartnerIdEncrypted: encryptPayloadAndSessionID(
        sessionID,
        payload
      ),
      // Only within a vestiging one account's payment preferences are shown.
      isPaymentPreferencesAccount: !!scope.vestigingId && index === 0,
    } satisfies AfisFactuurAccountContext;
  });
}

function withFactuurContext(
  response: AfisFacturenResponse | null,
  scope: AfisFacturenScopePayload,
  accountContext: AfisFactuurAccountContext
): AfisFacturenResponse | null {
  if (!response) {
    return null;
  }
  return {
    ...response,
    facturen: response.facturen.map((factuur) =>
      addFactuurContext(factuur, scope, accountContext)
    ),
  };
}

/**
 * Fetches the invoice overview of every account in the scope and combines it per invoice category.
 * A category that failed for any account is reported as a failed dependency, so its (partial) content
 * is never presented as complete.
 */
export async function fetchAfisFacturenOverviewForScope(
  sessionID: SessionID,
  scope: AfisFacturenScopePayload
): Promise<ApiResponse<AfisFacturenOverviewResponse>> {
  const accountContexts = getAccountContexts(sessionID, scope);
  const responses = await Promise.all(
    scope.businessPartnerIds.map((businessPartnerID) =>
      fetchAfisFacturenOverview(sessionID, { businessPartnerID })
    )
  );

  const failedDependencies: FailedDependencies = {};
  const overview = {} as AfisFacturenOverviewResponse;

  for (const state of AFIS_FACTUUR_STATES_FRONTEND) {
    const isFailed = responses.some(
      (response) =>
        response.status !== 'OK' ||
        hasFailedDependency(response, state) ||
        !response.content?.[state]
    );
    if (isFailed) {
      failedDependencies[state] = apiErrorResult(
        `Facturen (${state}) could not be retrieved for all accounts.`,
        null
      );
    }
    overview[state] = mergeFacturenResponses(
      state,
      responses.map((response, index) =>
        response.status === 'OK'
          ? withFactuurContext(
              response.content?.[state] ?? null,
              scope,
              accountContexts[index]
            )
          : null
      )
    );
  }

  // Only when nothing could be retrieved; otherwise the retrieved invoices stay usable, marked as incomplete.
  const isNothingRetrieved = responses.every(
    (response) =>
      response.status !== 'OK' ||
      AFIS_FACTUUR_STATES_FRONTEND.every((state) =>
        hasFailedDependency(response, state)
      )
  );
  if (isNothingRetrieved) {
    return apiErrorResult('Facturen ophalen mislukt.', null);
  }

  return apiSuccessResult(
    overview,
    Object.keys(failedDependencies).length ? failedDependencies : undefined
  );
}

/**
 * Fetches the invoices in one category for every account in the scope. When some accounts fail, the
 * retrieved invoices are returned with failed dependencies so the client can mark the list as incomplete.
 */
export async function fetchAfisFacturenByStateForScope(
  sessionID: SessionID,
  scope: AfisFacturenScopePayload,
  state: Exclude<AfisFactuurState, 'open'>,
  top?: string
): Promise<ApiResponse<AfisFacturenResponse | null>> {
  const accountContexts = getAccountContexts(sessionID, scope);
  const responses = await Promise.all(
    scope.businessPartnerIds.map((businessPartnerID) =>
      fetchAfisFacturenByState(sessionID, { businessPartnerID, state, top })
    )
  );

  if (responses.every((response) => response.status !== 'OK')) {
    return apiErrorResult('Facturen ophalen mislukt.', null);
  }

  const failedDependencies: FailedDependencies = {};
  responses.forEach((response, index) => {
    if (response.status !== 'OK') {
      failedDependencies[`debiteur-${index + 1}`] = apiErrorResult(
        'Facturen could not be retrieved for this account.',
        null
      );
    }
  });

  return apiSuccessResult(
    mergeFacturenResponses(
      state,
      responses.map((response, index) =>
        response.status === 'OK'
          ? withFactuurContext(response.content, scope, accountContexts[index])
          : null
      ),
      top ? parseInt(top, 10) : undefined
    ),
    Object.keys(failedDependencies).length ? failedDependencies : undefined
  );
}

export function getFailedStates(
  response: ApiResponse<AfisFacturenOverviewResponse>
): AfisFactuurStateFrontend[] {
  return AFIS_FACTUUR_STATES_FRONTEND.filter(
    (state) => response.status !== 'OK' || hasFailedDependency(response, state)
  );
}

export function getFacturenCount(
  facturen: AfisFacturenOverviewResponse | null,
  failedStates: AfisFactuurStateFrontend[]
): AfisFacturenCount {
  const total = AFIS_FACTUUR_STATES_FRONTEND.reduce<number | null>(
    (sum, state) => {
      const count = facturen?.[state]?.count;
      if (sum === null || failedStates.includes(state) || count == null) {
        return null;
      }
      return sum + count;
    },
    0
  );
  const openCount = facturen?.open?.count;
  return {
    total,
    open: failedStates.includes('open') || openCount == null ? null : openCount,
  };
}

export function encryptFacturenScope(
  sessionID: SessionID,
  scope: AfisFacturenScopePayload
) {
  return encryptPayloadAndSessionID(sessionID, scope);
}

export async function fetchAfisVestiging(
  sessionID: SessionID,
  group: AfisAccountGroup
): Promise<AfisVestiging> {
  const [paymentPreferencesBusinessPartnerId] = group.businessPartnerIds;
  const name = group.vestigingsnummer
    ? await fetchUnambiguousDebiteurnaam(group.businessPartnerIds)
    : null;
  const title = getAfisVestigingTitle(group.vestigingsnummer, name);
  const scope: AfisFacturenScopePayload = {
    businessPartnerIds: group.businessPartnerIds,
    vestigingId: group.id,
    vestigingTitle: title,
  };
  const facturenResponse = await fetchAfisFacturenOverviewForScope(
    sessionID,
    scope
  );
  const facturen =
    facturenResponse.status === 'OK' ? facturenResponse.content : null;
  const failedStates = getFailedStates(facturenResponse);
  const paymentPreferencesPayload: BusinessPartnerIdPayload = {
    businessPartnerId: paymentPreferencesBusinessPartnerId,
    vestigingId: group.id,
  };

  return {
    id: group.id,
    vestigingsnummer: group.vestigingsnummer,
    name,
    title,
    accountCount: group.businessPartnerIds.length,
    businessPartnerIdEncrypted: encryptPayloadAndSessionID(
      sessionID,
      paymentPreferencesPayload
    ),
    facturenScopeEncrypted: encryptFacturenScope(sessionID, scope),
    facturen,
    facturenCount: getFacturenCount(facturen, failedStates),
    failedStates,
  };
}

export const forTesting = {
  mergeFacturenResponses,
  fetchUnambiguousDebiteurnaam,
};
