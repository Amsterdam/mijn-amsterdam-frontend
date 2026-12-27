import type { Mock } from 'vitest';
import { describe, expect, it, vi } from 'vitest';

import { TEST_SESSION_ID } from '../../../testing/utils.ts';
import {
  apiErrorResult,
  apiSuccessResult,
} from '../../../universal/helpers/api.ts';
import { decrypt } from '../../helpers/encrypt-decrypt.ts';
import { fetchBusinessPartnerFullName } from './afis-business-partner.ts';
import {
  fetchAfisFacturenByState,
  fetchAfisFacturenOverview,
} from './afis-facturen.ts';
import type {
  AfisFacturenOverviewResponse,
  AfisFacturenResponse,
  AfisFactuur,
  AfisFactuurState,
} from './afis-types.ts';
import {
  fetchAfisFacturenByStateForScope,
  fetchAfisFacturenOverviewForScope,
  fetchAfisVestiging,
  getFacturenCount,
  groupAfisAccounts,
} from './afis-vestigingen.ts';

vi.mock('./afis-facturen', () => ({
  fetchAfisFacturenOverview: vi.fn(),
  fetchAfisFacturenByState: vi.fn(),
}));

vi.mock('./afis-business-partner', () => ({
  fetchBusinessPartnerFullName: vi.fn(),
}));

function decryptPayload(encrypted: string) {
  return JSON.parse(decrypt(encrypted)).payload;
}

function factuur(
  factuurNummer: string,
  state: AfisFactuurState = 'open',
  paymentDueDate = '2026-01-01'
): AfisFactuur {
  return {
    id: factuurNummer,
    factuurNummer,
    status: 'openstaand',
    paymentDueDate,
    debtClearingDate: paymentDueDate,
    link: {
      to: `/facturen-en-betalen/factuur/${state}/${factuurNummer}`,
      title: `Factuur ${factuurNummer}`,
    },
  } as AfisFactuur;
}

function facturenResponse(
  state: AfisFactuurState,
  facturen: AfisFactuur[],
  count = facturen.length
): AfisFacturenResponse {
  return { state, count, facturen };
}

function overview(
  open: AfisFactuur[],
  afgehandeld: AfisFactuur[] = [],
  overgedragen: AfisFactuur[] = []
): AfisFacturenOverviewResponse {
  return {
    open: facturenResponse('open', open),
    afgehandeld: facturenResponse('afgehandeld', afgehandeld),
    overgedragen: facturenResponse('overgedragen', overgedragen),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('groupAfisAccounts', () => {
  it('groups by vestigingsnummer, combines accounts without one into overige and lists overige last', () => {
    const groups = groupAfisAccounts([
      { businessPartnerId: '0000000010', vestigingsnummer: null },
      { businessPartnerId: '0000000003', vestigingsnummer: '000000000002' },
      { businessPartnerId: '0000000002', vestigingsnummer: null },
      { businessPartnerId: '0000000001', vestigingsnummer: '000000000002' },
      { businessPartnerId: '0000000004', vestigingsnummer: '000000000001' },
    ]);

    expect(groups).toEqual([
      {
        id: '000000000001',
        vestigingsnummer: '000000000001',
        businessPartnerIds: ['0000000004'],
      },
      {
        id: '000000000002',
        vestigingsnummer: '000000000002',
        businessPartnerIds: ['0000000001', '0000000003'],
      },
      {
        id: 'overige',
        vestigingsnummer: null,
        businessPartnerIds: ['0000000002', '0000000010'],
      },
    ]);
  });

  it('returns a single overige group when no account has a vestigingsnummer', () => {
    expect(
      groupAfisAccounts([
        { businessPartnerId: '0000000001', vestigingsnummer: null },
      ]).map(({ id }) => id)
    ).toEqual(['overige']);
  });

  it('returns no groups for no accounts', () => {
    expect(groupAfisAccounts([])).toEqual([]);
  });
});

describe('getFacturenCount', () => {
  it('counts all invoice categories', () => {
    expect(
      getFacturenCount(
        overview([factuur('1')], [factuur('2'), factuur('3')], [factuur('4')]),
        []
      )
    ).toEqual({ total: 4, open: 1 });
  });

  it('never presents a partial total', () => {
    expect(
      getFacturenCount(overview([factuur('1')], [factuur('2')]), [
        'afgehandeld',
      ])
    ).toEqual({ total: null, open: 1 });
    expect(getFacturenCount(null, ['open'])).toEqual({
      total: null,
      open: null,
    });
  });

  it('counts zero invoices as zero', () => {
    expect(getFacturenCount(overview([]), [])).toEqual({ total: 0, open: 0 });
  });
});

describe('fetchAfisFacturenOverviewForScope', () => {
  const scope = {
    businessPartnerIds: ['0000000001', '0000000002'],
    vestigingId: '000000000001',
    vestigingTitle: 'Vestiging 000000000001',
  };

  it('combines the invoices of all accounts and links them into the vestiging', async () => {
    (fetchAfisFacturenOverview as Mock).mockImplementation(
      async (_sessionID, { businessPartnerID }) =>
        apiSuccessResult(
          overview([factuur(`${businessPartnerID}-open`, 'open', '2026-02-01')])
        )
    );

    const response = await fetchAfisFacturenOverviewForScope(
      TEST_SESSION_ID,
      scope
    );

    expect(response.status).toBe('OK');
    expect(response.content?.open?.count).toBe(2);
    const [first, second] = response.content?.open?.facturen ?? [];
    expect(first.link.to).toBe(
      '/facturen-en-betalen/vestiging/000000000001/factuur/open/0000000001-open'
    );
    expect(first.vestigingTitle).toBe('Vestiging 000000000001');
    // Each invoice refers to its own account.
    expect(
      decryptPayload(first.accountContext!.businessPartnerIdEncrypted)
    ).toEqual({
      businessPartnerId: '0000000001',
      vestigingId: scope.vestigingId,
    });
    expect(first.accountContext?.isPaymentPreferencesAccount).toBe(false);
    expect(
      decryptPayload(second.accountContext!.businessPartnerIdEncrypted)
    ).toEqual({
      businessPartnerId: '0000000002',
      vestigingId: scope.vestigingId,
    });
    expect(second.accountContext?.isPaymentPreferencesAccount).toBe(false);
  });

  it('marks the only account of a vestiging as the payment preferences account', async () => {
    (fetchAfisFacturenOverview as Mock).mockResolvedValue(
      apiSuccessResult(overview([factuur('1')]))
    );

    const response = await fetchAfisFacturenOverviewForScope(TEST_SESSION_ID, {
      ...scope,
      businessPartnerIds: ['0000000001'],
    });

    expect(
      response.content?.open?.facturen[0].accountContext
        ?.isPaymentPreferencesAccount
    ).toBe(true);
  });

  it('marks a category as failed when it failed for one account', async () => {
    (fetchAfisFacturenOverview as Mock)
      .mockResolvedValueOnce(apiSuccessResult(overview([factuur('1')])))
      .mockResolvedValueOnce(
        apiSuccessResult(
          { ...overview([factuur('2')]), afgehandeld: null },
          { afgehandeld: apiErrorResult('fail', null) }
        )
      );

    const response = await fetchAfisFacturenOverviewForScope(
      TEST_SESSION_ID,
      scope
    );

    expect(response.status).toBe('OK');
    expect(response.status === 'OK' && response.failedDependencies).toEqual({
      afgehandeld: expect.objectContaining({ status: 'ERROR' }),
    });
    expect(response.content?.open?.count).toBe(2);
  });

  it('marks every category as failed when an account fails completely', async () => {
    (fetchAfisFacturenOverview as Mock)
      .mockResolvedValueOnce(apiSuccessResult(overview([factuur('1')])))
      .mockResolvedValueOnce(apiErrorResult('fail', null));

    const response = await fetchAfisFacturenOverviewForScope(
      TEST_SESSION_ID,
      scope
    );

    expect(response.status).toBe('OK');
    expect(
      Object.keys(
        (response.status === 'OK' && response.failedDependencies) || {}
      )
    ).toEqual(['open', 'afgehandeld', 'overgedragen']);
    // The retrieved invoices stay usable.
    expect(response.content?.open?.facturen).toHaveLength(1);
  });
});

describe('fetchAfisFacturenByStateForScope', () => {
  const scope = {
    businessPartnerIds: ['0000000001', '0000000002'],
    vestigingId: 'overige',
    vestigingTitle: 'Overige facturen',
  };

  it('combines and sorts the invoices of all accounts', async () => {
    (fetchAfisFacturenByState as Mock)
      .mockResolvedValueOnce(
        apiSuccessResult(
          facturenResponse(
            'afgehandeld',
            [factuur('older', 'afgehandeld', '2025-01-01')],
            10
          )
        )
      )
      .mockResolvedValueOnce(
        apiSuccessResult(
          facturenResponse(
            'afgehandeld',
            [factuur('newer', 'afgehandeld', '2026-01-01')],
            5
          )
        )
      );

    const response = await fetchAfisFacturenByStateForScope(
      TEST_SESSION_ID,
      scope,
      'afgehandeld'
    );

    expect(response.status).toBe('OK');
    expect(response.content?.count).toBe(15);
    expect(response.content?.facturen.map((f) => f.factuurNummer)).toEqual([
      'newer',
      'older',
    ]);
    expect(response.status === 'OK' && response.failedDependencies).toBe(
      undefined
    );
  });

  it('keeps retrieved invoices and marks the result as incomplete when an account fails', async () => {
    (fetchAfisFacturenByState as Mock)
      .mockResolvedValueOnce(
        apiSuccessResult(
          facturenResponse('overgedragen', [factuur('1', 'overgedragen')])
        )
      )
      .mockResolvedValueOnce(apiErrorResult('fail', null));

    const response = await fetchAfisFacturenByStateForScope(
      TEST_SESSION_ID,
      scope,
      'overgedragen'
    );

    expect(response.status).toBe('OK');
    expect(response.content?.facturen).toHaveLength(1);
    expect(
      response.status === 'OK' && response.failedDependencies
    ).toBeTruthy();
  });

  it('returns an error when no account could be retrieved', async () => {
    (fetchAfisFacturenByState as Mock).mockResolvedValue(
      apiErrorResult('fail', null)
    );

    const response = await fetchAfisFacturenByStateForScope(
      TEST_SESSION_ID,
      scope,
      'overgedragen'
    );

    expect(response.status).toBe('ERROR');
  });
});

describe('fetchAfisVestiging', () => {
  it.each([
    [['Bedrijf BV', 'Bedrijf BV'], 'Bedrijf BV'],
    [['Bedrijf BV', 'Ander BV'], 'Vestiging 000000000001'],
    [[null, null], 'Vestiging 000000000001'],
    [['Bedrijf BV', null], 'Vestiging 000000000001'],
    [['Bedrijf BV', '  '], 'Vestiging 000000000001'],
  ])(
    'uses only an unambiguous debiteurnaam (%s)',
    async (names, expectedTitle) => {
      (fetchAfisFacturenOverview as Mock).mockResolvedValue(
        apiSuccessResult(overview([]))
      );
      (fetchBusinessPartnerFullName as Mock).mockImplementation(
        async (businessPartnerId: string) =>
          apiSuccessResult({
            fullName: names[businessPartnerId === '0000000001' ? 0 : 1],
          })
      );

      const vestiging = await fetchAfisVestiging(TEST_SESSION_ID, {
        id: '000000000001',
        vestigingsnummer: '000000000001',
        businessPartnerIds: ['0000000001', '0000000002'],
      });

      expect(vestiging.title).toBe(expectedTitle);
      expect(vestiging.accountCount).toBe(2);
    }
  );

  it('falls back to the vestigingsnummer when a name lookup fails', async () => {
    (fetchAfisFacturenOverview as Mock).mockResolvedValue(
      apiSuccessResult(overview([]))
    );
    (fetchBusinessPartnerFullName as Mock).mockResolvedValue(
      apiErrorResult('fail', null)
    );

    const vestiging = await fetchAfisVestiging(TEST_SESSION_ID, {
      id: '000000000001',
      vestigingsnummer: '000000000001',
      businessPartnerIds: ['0000000001'],
    });

    expect(vestiging.title).toBe('Vestiging 000000000001');
  });

  it('reports unavailable counts when the invoices could not be retrieved', async () => {
    (fetchAfisFacturenOverview as Mock).mockResolvedValue(
      apiErrorResult('fail', null)
    );

    const vestiging = await fetchAfisVestiging(TEST_SESSION_ID, {
      id: 'overige',
      vestigingsnummer: null,
      businessPartnerIds: ['0000000001'],
    });

    expect(vestiging).toMatchObject({
      title: 'Overige facturen',
      facturen: null,
      facturenCount: { total: null, open: null },
      failedStates: ['open', 'afgehandeld', 'overgedragen'],
    });
    expect(fetchBusinessPartnerFullName).not.toHaveBeenCalledWith('0000000001');
  });
});
