// biome-ignore-all lint/suspicious/noExplicitAny: Test fixtures and mocks.
import { render, renderHook } from '@testing-library/react';
import { describe, it, type Mock, vi } from 'vitest';

import type { AfisEMandateFrontend } from '../../../../../../server/services/afis/afis-types.ts';
import { Datalist } from '../../../../../components/Datalist/Datalist.tsx';
import { useBffApi } from '../../../../../hooks/api/useBffApi.ts';
import type { AfisFactuurFrontend } from './Afis-thema-config.ts';
import {
  AfisEmandateFactuurReference,
  useAfisEmandateFactuurReferenceContent,
} from './AfisEmandateFactuurReference.tsx';

// Simplify routing link used by the component for tests
vi.mock('../../../../../components/MaLink/MaLink.tsx', () => ({
  MaRouterLink: ({ href, children }: any) => <a href={href}>{children}</a>,
}));

vi.mock('../../../../../hooks/api/useBffApi.ts', () => ({
  useBffApi: vi.fn(),
}));

vi.mock('./useAfisThemaData.hook.tsx', () => ({
  useAfisFacturenData: () => ({ businessPartnerIdEncrypted: 'encrypted' }),
}));

function mockEMandatesApi(
  state: Partial<{
    eMandates: AfisEMandateFrontend[];
    isLoading: boolean;
    isError: boolean;
  }>
) {
  (useBffApi as Mock).mockReturnValue({
    data: state.eMandates ? { status: 'OK', content: state.eMandates } : null,
    isLoading: !!state.isLoading,
    isError: !!state.isError,
    isPristine: false,
  });
}

describe('AfisEmandateFactuurReference', () => {
  const mockEMandate = {
    eMandateIdSource: 'EMANDATE123',
    link: { to: '/emandate/123', title: 'E-Mandate Detail' },
    status: '1',
    dateValidFromFormatted: '01 januari 2023',
    dateValidToFormatted: null,
    senderName: 'John Doe 23',
    senderIBAN: 'NL00BANK0123456789',
    history: [
      {
        eMandateIdSource: 'EMANDATE122',
        dateValidFromFormatted: '01 januari 2022',
        dateValidToFormatted: '31 december 2022',
        senderName: 'John Doe 22',
        senderIBAN: 'NL22BANK0123456789',
        status: '0',
      },
    ],
  } as unknown as AfisEMandateFrontend;

  beforeEach(() => {
    mockEMandatesApi({ eMandates: [mockEMandate] });
  });

  it('Renders a link with the correct href and text when eMandate is active', () => {
    expect(
      render(
        <AfisEmandateFactuurReference eMandate={mockEMandate} />
      ).asFragment()
    ).toMatchInlineSnapshot(`
      <DocumentFragment>
        <a
          href="/emandate/123"
        >
          EMANDATE123
        </a>
      </DocumentFragment>
    `);
  });

  it('Renders a link with the correct href when eMandate is not active', () => {
    const inactiveEMandate = {
      ...mockEMandate,
      status: '0',
      dateValidToFormatted: '31-12-2023',
    } as unknown as AfisEMandateFrontend;
    expect(
      render(
        <AfisEmandateFactuurReference eMandate={inactiveEMandate} />
      ).asFragment()
    ).toMatchInlineSnapshot(`
      <DocumentFragment>
        <a
          href="/emandate/123#eerdere-emandaten"
        >
          EMANDATE123
        </a>
      </DocumentFragment>
    `);
  });

  describe('useAfisEmandateFactuurReferenceContent', () => {
    it('Returns null when no eMandateId or factuur is provided', () => {
      const { result } = renderHook(() =>
        useAfisEmandateFactuurReferenceContent()
      );
      expect(result.current).toBeNull();
    });

    it('Returns content when eMandateId and factuur are provided', () => {
      const factuur = { eMandateId: 'EMANDATE123' } as AfisFactuurFrontend; // Mock factuur with eMandateId
      const { result } = renderHook(() =>
        useAfisEmandateFactuurReferenceContent(factuur)
      );
      const rows = result.current?.rows ?? [];

      const screen = render(<Datalist rows={rows} />);
      expect(screen.getByText('EMANDATE123')).toBeInTheDocument();
      expect(
        screen.getByText('Actief sinds 01 januari 2023.')
      ).toBeInTheDocument();
    });

    it('Returns correct status for inactive eMandate', () => {
      const factuur = { eMandateId: 'EMANDATE122' } as AfisFactuurFrontend; // Mock factuur with eMandateId
      const { result } = renderHook(() =>
        useAfisEmandateFactuurReferenceContent(factuur)
      );
      const rows = result.current?.rows ?? [];

      const screen = render(<Datalist rows={rows} />);
      expect(screen.getByText('EMANDATE122')).toBeInTheDocument();
      expect(
        screen.queryByText('Niet actief - gestopt op 31 december 2022.')
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('heading', {
          name: 'Let op! Deze automatische incasso is gestopt. Betaal de factuur zelf via uw bank:',
        })
      ).toBeInTheDocument();
    });

    it('Does not present a failed mandate lookup as an inactive mandate', () => {
      mockEMandatesApi({ isError: true });
      const factuur = { eMandateId: 'EMANDATE123' } as AfisFactuurFrontend;
      const { result } = renderHook(() =>
        useAfisEmandateFactuurReferenceContent(factuur)
      );

      const screen = render(<Datalist rows={result.current?.rows ?? []} />);
      expect(screen.getByText('EMANDATE123')).toBeInTheDocument();
      expect(screen.getByText(/Niet beschikbaar/)).toBeInTheDocument();
      expect(screen.queryByText(/Niet actief/)).not.toBeInTheDocument();
      expect(screen.queryByRole('heading')).not.toBeInTheDocument();
      expect(result.current?.isActive).toBeNull();
    });

    it('Shows a loading state while the mandates are being retrieved', () => {
      mockEMandatesApi({ isLoading: true });
      const factuur = { eMandateId: 'EMANDATE123' } as AfisFactuurFrontend;
      const { result } = renderHook(() =>
        useAfisEmandateFactuurReferenceContent(factuur)
      );

      const screen = render(<Datalist rows={result.current?.rows ?? []} />);
      expect(screen.getByText('Laden...')).toBeInTheDocument();
      expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    });

    it('Looks up the mandate of the account that owns the invoice', () => {
      const factuur = {
        eMandateId: 'EMANDATE123',
        accountContext: {
          businessPartnerIdEncrypted: 'owner-encrypted',
          isPaymentPreferencesAccount: false,
        },
      } as AfisFactuurFrontend;
      const { result } = renderHook(() =>
        useAfisEmandateFactuurReferenceContent(factuur)
      );

      expect((useBffApi as Mock).mock.lastCall?.[0]).toContain(
        encodeURIComponent('owner-encrypted')
      );
      const screen = render(<Datalist rows={result.current?.rows ?? []} />);
      // The mandate detail page shows another account's mandates, so it is not linked.
      expect(screen.getByText('EMANDATE123').closest('a')).toBeNull();
      expect(
        screen.getByText('Actief sinds 01 januari 2023.')
      ).toBeInTheDocument();
    });

    it('Shares the betaalvoorkeuren lookup for the payment preferences account', () => {
      const factuur = {
        eMandateId: 'EMANDATE123',
        accountContext: {
          businessPartnerIdEncrypted: 'owner-encrypted',
          isPaymentPreferencesAccount: true,
        },
      } as AfisFactuurFrontend;
      renderHook(() => useAfisEmandateFactuurReferenceContent(factuur));

      const url = (useBffApi as Mock).mock.lastCall?.[0];
      expect(url).toContain(encodeURIComponent('encrypted'));
      expect(url).not.toContain(encodeURIComponent('owner-encrypted'));
    });
  });
});
