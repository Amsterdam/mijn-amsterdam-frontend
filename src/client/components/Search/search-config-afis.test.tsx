import { describe, expect, test } from 'vitest';

import type {
  AfisFactuur,
  AfisThemaResponse,
  AfisVestiging,
} from '../../../server/services/afis/afis-types.ts';
import type { AppState } from '../../../universal/types/App.types.ts';
import { apiSearchConfigs } from './search-config.tsx';
import {
  generateSearchIndexPageEntries,
  getSearchIncompleteNotices,
} from './useSearch.tsx';

const afisConfig = apiSearchConfigs.filter(
  (config) => config.stateKey === 'AFIS'
);

function factuur(factuurNummer: string, vestigingId: string): AfisFactuur {
  return {
    factuurNummer,
    afzender: 'Gemeente Amsterdam',
    statusDescription: 'Openstaand',
    paymentDueDateFormatted: '1 januari 2026',
    vestigingTitle: `Vestiging ${vestigingId}`,
    link: {
      to: `/facturen-en-betalen/vestiging/${vestigingId}/factuur/open/${factuurNummer}`,
      title: `Factuur ${factuurNummer}`,
    },
  } as AfisFactuur;
}

function vestiging(
  id: string,
  facturen: AfisFactuur[],
  failedStates: AfisVestiging['failedStates'] = []
): AfisVestiging {
  return {
    id,
    vestigingsnummer: id,
    name: null,
    title: `Vestiging ${id}`,
    accountCount: 1,
    businessPartnerIdEncrypted: 'x',
    facturenScopeEncrypted: 'x',
    facturen: {
      open: { state: 'open', count: facturen.length, facturen },
      afgehandeld: null,
      overgedragen: null,
    },
    facturenCount: { total: null, open: facturen.length },
    failedStates,
  };
}

function appState(content: AfisThemaResponse) {
  return { AFIS: { status: 'OK', content } } as unknown as AppState;
}

describe('AFIS search', () => {
  test('includes invoices of all vestigingen, linking into the right vestiging', () => {
    const state = appState({
      isKnown: true,
      businessPartnerIdEncrypted: null,
      facturen: null,
      vestigingen: [
        vestiging('000000000001', [factuur('111', '000000000001')]),
        vestiging('onbekend', [factuur('222', 'onbekend')]),
      ],
    });

    const entries = generateSearchIndexPageEntries(
      'commercial',
      state,
      afisConfig
    );

    expect(entries.map((entry) => entry.url)).toEqual([
      '/facturen-en-betalen/vestiging/000000000001/factuur/open/111',
      '/facturen-en-betalen/vestiging/onbekend/factuur/open/222',
    ]);
    expect(getSearchIncompleteNotices('commercial', state, afisConfig)).toEqual(
      []
    );
  });

  test('says when not all invoices could be searched', () => {
    const state = appState({
      isKnown: true,
      businessPartnerIdEncrypted: null,
      facturen: null,
      vestigingen: [
        vestiging('000000000001', [factuur('111', '000000000001')]),
        vestiging('onbekend', [], ['afgehandeld']),
      ],
    });

    expect(getSearchIncompleteNotices('commercial', state, afisConfig)).toEqual(
      [expect.stringContaining('Niet alle facturen')]
    );
  });

  test('keeps indexing the invoices of private users', () => {
    const state = appState({
      isKnown: true,
      businessPartnerIdEncrypted: 'x',
      facturen: {
        open: {
          state: 'open',
          count: 1,
          facturen: [
            {
              ...factuur('333', ''),
              link: { to: '/facturen-en-betalen/factuur/open/333', title: '' },
            },
          ],
        },
        afgehandeld: null,
        overgedragen: null,
      },
    });

    expect(
      generateSearchIndexPageEntries('private', state, afisConfig).map(
        (entry) => entry.url
      )
    ).toEqual(['/facturen-en-betalen/factuur/open/333']);
  });
});
