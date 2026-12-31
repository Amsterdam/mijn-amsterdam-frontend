import {
  AFIS_FACTUUR_STATES_FRONTEND,
  AFIS_VESTIGING_ONBEKEND,
  AFIS_VESTIGING_ONBEKEND_TITLE,
  getAfisVestigingPath,
  sortAfisFacturen,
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

export type AfisAuthorizedAccount = {
  businessPartnerId: BusinessPartnerId;
  vestigingsnummer: string | null;
};

type AfisAccountGroup = {
  id: AfisVestigingId;
  vestigingsnummer: string | null;
  businessPartnerIds: BusinessPartnerId[];
};

export function groupAfisAccounts(
  accounts: AfisAuthorizedAccount[]
): AfisAccountGroup[] {
  const accountsByVestigingId = Object.groupBy(
    accounts,
    ({ vestigingsnummer }) => vestigingsnummer ?? AFIS_VESTIGING_ONBEKEND
  );

  return Object.entries(accountsByVestigingId)
    .map(([id, vestigingAccounts = []]) => ({
      id,
      vestigingsnummer: id === AFIS_VESTIGING_ONBEKEND ? null : id,
      businessPartnerIds: vestigingAccounts
        .map(({ businessPartnerId }) => businessPartnerId)
        .toSorted(),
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

function getAfisVestigingTitle(
  vestigingsnummer: string | null,
  name: string | null
) {
  if (!vestigingsnummer) {
    return AFIS_VESTIGING_ONBEKEND_TITLE;
  }
  return name || `Vestiging ${vestigingsnummer}`;
}

async function fetchSharedDebiteurnaam(
  businessPartnerIds: BusinessPartnerId[]
): Promise<string | null> {
  const responses = await Promise.all(
    businessPartnerIds.map((businessPartnerId) =>
      fetchBusinessPartnerFullName(businessPartnerId)
    )
  );
  const names = responses.map((response) =>
    response.status === 'OK' ? response.content?.fullName?.trim() : null
  );
  const [firstName] = names;
  return firstName && names.every((name) => name === firstName)
    ? firstName
    : null;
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
  const hasMultipleAccounts = scope.businessPartnerIds.length > 1;

  return scope.businessPartnerIds.map((businessPartnerId) => {
    const payload: BusinessPartnerIdPayload = {
      businessPartnerId,
      ...(scope.vestigingId ? { vestigingId: scope.vestigingId } : null),
    };
    return {
      businessPartnerIdEncrypted: encryptPayloadAndSessionID(
        sessionID,
        payload
      ),
      isPaymentPreferencesAccount: !!scope.vestigingId && !hasMultipleAccounts,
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

async function fetchAfisFacturenOverviewForScope(
  sessionID: SessionID,
  scope: AfisFacturenScopePayload
): Promise<{
  facturen: AfisFacturenOverviewResponse;
  failedStates: AfisFactuurStateFrontend[];
}> {
  const accountContexts = getAccountContexts(sessionID, scope);
  const responses = await Promise.all(
    scope.businessPartnerIds.map((businessPartnerID) =>
      fetchAfisFacturenOverview(sessionID, { businessPartnerID })
    )
  );

  const failedStates: AfisFactuurStateFrontend[] = [];
  const facturen = {} as AfisFacturenOverviewResponse;

  for (const state of AFIS_FACTUUR_STATES_FRONTEND) {
    const isFailed = responses.some(
      (response) =>
        response.status !== 'OK' ||
        hasFailedDependency(response, state) ||
        !response.content?.[state]
    );
    if (isFailed) {
      failedStates.push(state);
    }
    facturen[state] = mergeFacturenResponses(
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

  return { facturen, failedStates };
}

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

function getFacturenCount(
  facturen: AfisFacturenOverviewResponse,
  failedStates: AfisFactuurStateFrontend[]
): AfisFacturenCount {
  const total = AFIS_FACTUUR_STATES_FRONTEND.reduce(
    (sum, state) => sum + (facturen[state]?.count ?? 0),
    0
  );
  return {
    total: failedStates.length ? null : total,
    open: failedStates.includes('open') ? null : (facturen.open?.count ?? 0),
  };
}

export async function fetchAfisVestiging(
  sessionID: SessionID,
  group: AfisAccountGroup
): Promise<AfisVestiging> {
  const name = group.vestigingsnummer
    ? await fetchSharedDebiteurnaam(group.businessPartnerIds)
    : null;
  const title = getAfisVestigingTitle(group.vestigingsnummer, name);
  const scope: AfisFacturenScopePayload = {
    businessPartnerIds: group.businessPartnerIds,
    vestigingId: group.id,
    vestigingTitle: title,
  };
  const { facturen, failedStates } = await fetchAfisFacturenOverviewForScope(
    sessionID,
    scope
  );
  const hasMultipleAccounts = group.businessPartnerIds.length > 1;

  return {
    id: group.id,
    vestigingsnummer: group.vestigingsnummer,
    name,
    title,
    accountCount: group.businessPartnerIds.length,
    businessPartnerIdEncrypted: hasMultipleAccounts
      ? null
      : encryptPayloadAndSessionID(sessionID, {
          businessPartnerId: group.businessPartnerIds[0],
          vestigingId: group.id,
        } satisfies BusinessPartnerIdPayload),
    facturenScopeEncrypted: encryptPayloadAndSessionID(sessionID, scope),
    facturen,
    facturenCount: getFacturenCount(facturen, failedStates),
    failedStates,
  };
}
