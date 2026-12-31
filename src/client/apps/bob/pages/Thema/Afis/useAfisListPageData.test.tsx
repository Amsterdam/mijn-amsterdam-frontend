import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, type Mock, vi } from 'vitest';

import { bffApi } from '../../../../../../testing/utils.ts';
import {
  useAppStateGetter,
  useAppStateStore,
} from '../../../../../hooks/useAppStateStore.ts';
import type { AfisFactuurFrontend } from './Afis-thema-config.ts';
import { useAfisListPageData } from './useAfisListPageData.tsx';
import { useAfisFacturenData } from './useAfisThemaData.hook.tsx';

vi.mock('../../../../../hooks/useAppStateStore');
beforeEach(() => {
  (useAppStateStore as unknown as Mock).mockImplementation(
    (selector: (state: ReturnType<typeof useAppStateGetter>) => unknown) =>
      selector(useAppStateGetter())
  );
});
vi.mock('../../../../../hooks/useThemaBreadcrumbs');

const mockAFIS = {
  content: {
    businessPartnerIdEncrypted: 'encrypted-id',
    facturen: {
      open: {
        state: 'openstaand',
        count: 1,
        facturen: [
          {
            factuurNummer: 'open-1',
            amount: 100,
            status: 'openstaand',
            statusDescription: 'Openstaand',
            documentDownloadLink: 'http://example.com/document/open-1.pdf',
            link: {
              to: '/facturen-en-betalen/factuur/open/open-1',
              title: 'Factuur open-1',
            },
          } as unknown as AfisFactuurFrontend,
        ],
      },
    },
  },
};

const mockFacturenResponse = {
  state: 'afgehandeld',
  facturen: [
    {
      factuurNummer: 'afgehandeld-1',
      amount: 100,
      status: 'afgehandeld',
      statusDescription: 'Afgehandeld',
      documentDownloadLink: 'http://example.com/document/afgehandeld-1.pdf',
      link: {
        to: '/facturen-en-betalen/factuur/afgehandeld/afgehandeld-1',
        title: 'Factuur afgehandeld-1',
      },
    },
  ],
};

describe('useAfisListPageData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should fetch facturen for non-open states', async () => {
    (useAppStateGetter as Mock).mockReturnValue({ AFIS: mockAFIS });
    bffApi
      .get(/\/facturen/)
      .reply(200, { content: mockFacturenResponse, status: 'OK' });

    const { result } = renderHook(() =>
      useAfisListPageData('afgehandeld', useAfisFacturenData())
    );

    expect(result.current.isListPageLoading).toBe(true);
    expect(result.current.isListPageError).toBe(false);
    await waitFor(() => {
      expect(result.current.isListPageLoading).toBe(false);
    });

    expect(result.current.facturen).toMatchInlineSnapshot(`
      [
        {
          "amount": 100,
          "documentDownloadLink": "http://example.com/document/afgehandeld-1.pdf",
          "factuurNummer": "afgehandeld-1",
          "factuurNummerEl": <MaRouterLink
            href="/facturen-en-betalen/factuur/afgehandeld/afgehandeld-1"
            maVariant="fatNoDefaultUnderline"
          >
            afgehandeld-1
          </MaRouterLink>,
          "link": {
            "title": "Factuur afgehandeld-1",
            "to": "/facturen-en-betalen/factuur/afgehandeld/afgehandeld-1",
          },
          "status": "afgehandeld",
          "statusDescription": "Afgehandeld",
        },
      ]
    `);
  });

  it('should return default values for open state', () => {
    (useAppStateGetter as Mock).mockReturnValue({ AFIS: mockAFIS });

    const { result } = renderHook(() =>
      useAfisListPageData('open', useAfisFacturenData())
    );

    expect(result.current.facturen).toMatchInlineSnapshot(`
      [
        {
          "amount": 100,
          "documentDownloadLink": "http://example.com/document/open-1.pdf",
          "factuurNummer": "open-1",
          "factuurNummerEl": <MaRouterLink
            href="/facturen-en-betalen/factuur/open/open-1"
            maVariant="fatNoDefaultUnderline"
          >
            open-1
          </MaRouterLink>,
          "link": {
            "title": "Factuur open-1",
            "to": "/facturen-en-betalen/factuur/open/open-1",
          },
          "status": "openstaand",
          "statusDescription": "Openstaand",
        },
      ]
    `);
  });
});
