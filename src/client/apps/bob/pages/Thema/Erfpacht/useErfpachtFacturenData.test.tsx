import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

import {
  useAppStateGetter,
  useAppStateStore,
} from '../../../../../hooks/useAppStateStore.ts';
import { themaConfig } from './Erfpacht-thema-config.ts';
import { useErfpachtFacturenData } from './useErfpachtFacturenData.hook.ts';

vi.mock('../../../../../hooks/useAppStateStore');
beforeEach(() => {
  (useAppStateStore as unknown as Mock).mockImplementation(
    (selector: (state: ReturnType<typeof useAppStateGetter>) => unknown) =>
      selector(useAppStateGetter())
  );
});

function createFacturen(...factuurNummers: string[]) {
  return {
    open: {
      state: 'open',
      count: factuurNummers.length,
      facturen: factuurNummers.map((factuurNummer) => ({
        factuurNummer,
        status: 'openstaand',
        statusDescription: 'Openstaand',
        paymentDueDate: '2026-01-01',
        link: { to: `/factuur/${factuurNummer}`, title: factuurNummer },
      })),
    },
    afgehandeld: null,
    overgedragen: null,
  };
}

function renderWithAfis(AFIS: object) {
  (useAppStateGetter as Mock).mockReturnValue({ AFIS });
  return renderHook(() => useErfpachtFacturenData()).result.current;
}

function getOpenFactuurNummers(
  data: ReturnType<typeof useErfpachtFacturenData>
) {
  return data.facturenByState?.open?.facturen.map(
    ({ factuurNummer }) => factuurNummer
  );
}

describe('useErfpachtFacturenData', () => {
  it('returns the facturen of the account within the Erfpacht thema', () => {
    const data = renderWithAfis({
      status: 'OK',
      content: {
        businessPartnerIdEncrypted: 'account',
        facturen: createFacturen('F1'),
      },
      failedDependencies: {
        afgehandeld: { status: 'ERROR', message: 'fail', content: null },
      },
    });

    expect(getOpenFactuurNummers(data)).toEqual(['F1']);
    expect(data.facturenScopeEncrypted).toBe('account');
    expect(data.dependencyErrors).toEqual({
      open: false,
      afgehandeld: true,
      overgedragen: false,
    });
    expect(data.themaId).toBe(themaConfig.id);
    expect(data.routeConfigListPage).toBe(themaConfig.listPageFacturen.route);
  });
});
