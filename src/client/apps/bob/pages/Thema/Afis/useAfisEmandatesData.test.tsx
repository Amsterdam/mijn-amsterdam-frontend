import { act, renderHook, waitFor } from '@testing-library/react';
import { useParams } from 'react-router';
import type { Mock } from 'vitest';
import { describe, expect, it, vi } from 'vitest';

import type {
  AfisEMandateFrontend,
  AfisFacturenResponse,
  EmandateStatusCode,
} from '../../../../../../server/services/afis/afis-types.ts';
import { bffApiHost } from '../../../../../../testing/setup.ts';
import { bffApi } from '../../../../../../testing/utils.ts';
import { useBffApiStateStore } from '../../../../../hooks/api/useBffApi.ts';
import { useAppStateGetter } from '../../../../../hooks/useAppStateStore.ts';
import { useEmandateApis } from './useAfisEmandateActionsApi.tsx';
import { forTesting, useAfisEMandatesApi } from './useAfisEmandatesApi.tsx';

vi.mock('../../../../../hooks/useAppStateStore');
vi.mock('react-router', async (importActual) => {
  const actual: object = await importActual();
  return {
    ...actual,
    useNavigate: vi.fn().mockReturnValue(() => vi.fn()),
    useLocation: vi.fn(),
    useParams: vi.fn(),
  };
});

describe('updateEmandateById', () => {
  it('should update the correct eMandate by ID', () => {
    const eMandates: AfisEMandateFrontend[] = [
      {
        id: '1',
        creditorName: 'Mandate 1',
        creditorIBAN: 'NL91ABNA0417164300',
        status: '1' as EmandateStatusCode,
        displayStatus: 'Active',
        senderIBAN: 'NL91ABNA0417164300',
        senderName: 'Sender Name',
        dateValidFrom: '2026-12-09',
        dateValidFromFormatted: '09-12-2026',
        dateValidTo: '2026-12-10',
        dateValidToFormatted: '10-12-2026',
        link: { to: '/details', title: 'Details' },
        eMandateIdSource: null,
        businessPartnerId: '',
        history: [],
      },
      {
        id: '2',
        creditorName: 'Mandate 2',
        creditorIBAN: 'NL91ABNA0417164300',
        status: '1' as EmandateStatusCode,
        displayStatus: 'Active',
        senderIBAN: 'NL91ABNA0417164300',
        senderName: 'Sender Name',
        dateValidFrom: '2026-12-09',
        dateValidFromFormatted: '09-12-2026',
        dateValidTo: '2026-12-10',
        dateValidToFormatted: '10-12-2026',
        link: { to: '/details', title: 'Details' },
        eMandateIdSource: null,
        businessPartnerId: '',
        history: [],
      },
    ];
    const updatedMandates = forTesting.updateEmandateById(
      '1',
      { creditorName: 'Updated Mandate 1' },
      eMandates
    );

    expect(updatedMandates).toEqual([
      {
        ...eMandates[0],
        creditorName: 'Updated Mandate 1',
      },
      eMandates[1],
    ]);
  });

  it('should return an empty array if eMandates is undefined', () => {
    const updatedMandates = forTesting.updateEmandateById(
      '1',
      { creditorName: 'Updated Mandate 1' },
      undefined
    );
    expect(updatedMandates).toEqual([]);
  });
});

describe('useAfisEMandatesData', () => {
  const eMandates = [
    {
      id: '1',
      creditorIBAN: 'NL91ABNA0417164300',
      creditorName: 'Mandate 1',
      displayStatus: 'Uit',
      link: { to: '/some/path/1', title: 'E-Mandate 1' },
    },
    {
      id: '2',
      creditorIBAN: 'NL789ABNA0417164300',
      creditorName: 'Mandate 2',
      displayStatus: 'Uit',
      link: { to: '/some/path/2', title: 'E-Mandate 2' },
    },
  ];

  beforeEach(() => {
    (useAppStateGetter as Mock).mockReturnValue({
      AFIS: {
        content: {
          businessPartnerIdEncrypted: 'encryptedId',
        },
      },
    });
  });

  it('should fetch eMandates', async () => {
    bffApi.get(/\/afis\/e-mandates/).reply(200, {
      content: eMandates,
    });

    (useParams as Mock).mockReturnValue({ id: undefined });

    const { result } = renderHook(() => useAfisEMandatesApi());

    expect(result.current.isLoadingEMandates).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoadingEMandates).toBe(false);
    });

    expect(result.current.eMandates).toMatchInlineSnapshot(`
      [
        {
          "creditorIBAN": "NL91ABNA0417164300",
          "creditorName": "Mandate 1",
          "detailLinkComponent": <React.Fragment>
            <MaRouterLink
              href="/some/path/1"
              maVariant="fatNoUnderline"
            >
              E-Mandate 1
            </MaRouterLink>
          </React.Fragment>,
          "displayStatus": "Uit",
          "displayStatusEl": <CheckStatus
            eMandate={
              {
                "creditorIBAN": "NL91ABNA0417164300",
                "creditorName": "Mandate 1",
                "displayStatus": "Uit",
                "id": "1",
                "link": {
                  "title": "E-Mandate 1",
                  "to": "/some/path/1",
                },
              }
            }
          />,
          "id": "1",
          "link": {
            "title": "E-Mandate 1",
            "to": "/some/path/1",
          },
        },
        {
          "creditorIBAN": "NL789ABNA0417164300",
          "creditorName": "Mandate 2",
          "detailLinkComponent": <React.Fragment>
            <MaRouterLink
              href="/some/path/2"
              maVariant="fatNoUnderline"
            >
              E-Mandate 2
            </MaRouterLink>
          </React.Fragment>,
          "displayStatus": "Uit",
          "displayStatusEl": <CheckStatus
            eMandate={
              {
                "creditorIBAN": "NL789ABNA0417164300",
                "creditorName": "Mandate 2",
                "displayStatus": "Uit",
                "id": "2",
                "link": {
                  "title": "E-Mandate 2",
                  "to": "/some/path/2",
                },
              }
            }
          />,
          "id": "2",
          "link": {
            "title": "E-Mandate 2",
            "to": "/some/path/2",
          },
        },
      ]
    `);
  });

  it('should return eMandate if id param is provided', async () => {
    bffApi.get(/\/afis\/e-mandates/).reply(200, {
      content: eMandates,
    });

    (useParams as Mock).mockReturnValue({ id: '1' });

    const { result } = renderHook(() => useAfisEMandatesApi());

    expect(result.current.isLoadingEMandates).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoadingEMandates).toBe(false);
    });

    expect(result.current.eMandate).toMatchInlineSnapshot(`
      {
        "creditorIBAN": "NL91ABNA0417164300",
        "creditorName": "Mandate 1",
        "detailLinkComponent": <React.Fragment>
          <MaRouterLink
            href="/some/path/1"
            maVariant="fatNoUnderline"
          >
            E-Mandate 1
          </MaRouterLink>
        </React.Fragment>,
        "displayStatus": "Uit",
        "displayStatusEl": <CheckStatus
          eMandate={
            {
              "creditorIBAN": "NL91ABNA0417164300",
              "creditorName": "Mandate 1",
              "displayStatus": "Uit",
              "id": "1",
              "link": {
                "title": "E-Mandate 1",
                "to": "/some/path/1",
              },
            }
          }
        />,
        "id": "1",
        "link": {
          "title": "E-Mandate 1",
          "to": "/some/path/1",
        },
      }
    `);
  });

  it('should return error state when API fails', async () => {
    bffApi.get(/\/afis\/e-mandates/).reply(500);

    (useParams as Mock).mockReturnValue({ id: undefined });

    const { result } = renderHook(() => useAfisEMandatesApi());

    expect(result.current.isLoadingEMandates).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoadingEMandates).toBe(false);
    });

    expect(result.current.hasEMandatesError).toBe(true);
  });

  it('should handle optimistic updates', async () => {
    bffApi.get(/\/afis\/e-mandates/).reply(200, {
      content: eMandates,
    });

    const { result } = renderHook(() => useAfisEMandatesApi());

    await waitFor(() => {
      expect(result.current.isLoadingEMandates).toBe(false);
    });

    act(() => {
      result.current.optimisticUpdateContent('1', {
        creditorName: 'Updated Mandate 1',
      });
    });

    expect(result.current.eMandates[0].creditorName).toBe('Updated Mandate 1');
  });

  it('Should return the correct breadcrumbs', async () => {
    bffApi.get(/\/afis\/e-mandates/).reply(200, {
      content: eMandates,
    });

    (useParams as Mock).mockReturnValue({ id: '1' });

    const { result } = renderHook(() => useAfisEMandatesApi());

    expect(result.current.breadcrumbs).toEqual([
      { to: '/facturen-en-betalen', title: 'Facturen en betalen' },
      {
        to: '/facturen-en-betalen/betaalvoorkeuren',
        title: 'Betaalvoorkeuren',
      },
    ]);
  });
});

describe('useEmandateApis', () => {
  const eMandate: AfisEMandateFrontend = {
    id: '1',
    signRequestUrl: `${bffApiHost}/sign-request`,
    deactivateUrl: `${bffApiHost}/deactivate`,
    lifetimeUpdateUrl: `${bffApiHost}/lifetime-update`,
    creditorName: 'Creditor Name',
    creditorIBAN: 'NL91ABNA0417164300',
    status: '1' as EmandateStatusCode,
    displayStatus: 'Active',
    link: { to: '/details', title: 'Details' },
    senderIBAN: 'NL91ABNA0417164300',
    senderName: 'Sender Name',
    dateValidFrom: '2026-12-09',
    dateValidFromFormatted: '09-12-2026',
    dateValidTo: '2026-12-10',
    dateValidToFormatted: '10-12-2026',
    eMandateIdSource: null,
    businessPartnerId: '',
    history: [],
  };

  beforeEach(() => {
    (useAppStateGetter as Mock).mockReturnValue({
      AFIS: {
        content: {
          businessPartnerIdEncrypted: 'encryptedId',
        },
      },
    });
    bffApi.get(/\/afis\/e-mandates/).reply(200, {
      content: [eMandate],
    });
    (useParams as Mock).mockReturnValue({ id: undefined });
  });

  it('should call the correct API for redirectUrlApi', async () => {
    bffApi
      .get(/\/sign-request/)
      .reply(200, { content: { redirectUrl: 'http://example.com/redirect' } });

    const { result } = renderHook(() => useEmandateApis(eMandate));

    act(() => {
      result.current.redirectUrlApi.requestRedirectUrl();
    });

    await waitFor(() => {
      expect(window.location.href).toBe('http://example.com/redirect');
    });
    expect(result.current.lastActiveApi).toBe('redirectUrlApi');
  });

  it('should call the correct API for status change and update the emandate with the new status', async () => {
    const encryptedId = 'encryptedId-deactivate';
    (useAppStateGetter as Mock).mockReturnValue({
      AFIS: {
        content: {
          businessPartnerIdEncrypted: encryptedId,
        },
      },
    });
    bffApi.get(/\/deactivate/).reply(200, { content: { status: '0' } });
    bffApi
      .get(/\/e-mandates/)
      .twice()
      .reply(200, { content: [{ ...eMandate, status: '0' }] });
    bffApi.get(/\/facturen/).reply(200, {
      content: {
        state: 'open',
        facturen: [
          {
            factuurNummer: 'refreshed',
            link: {
              to: '/facturen-en-betalen/factuur/open/refreshed',
              title: 'Factuur refreshed',
            },
          },
        ],
      },
      status: 'OK',
    });

    const { result } = renderHook(() => ({
      store: useBffApiStateStore(),
      apis: useEmandateApis(eMandate),
    }));

    function getEMandatesStore() {
      return result.current.store.get<AfisEMandateFrontend[]>(
        `http://bff-api-host/services/afis/e-mandates?id=${encryptedId}`
      );
    }
    function getOpenFacturenStore() {
      return result.current.store.get<AfisFacturenResponse>(
        `http://bff-api-host/services/afis/facturen/open?id=${encryptedId}`
      );
    }

    await waitFor(() => {
      expect(getEMandatesStore().isLoading).toBe(false);
    });

    act(() => {
      result.current.apis.deactivateApi.fetch();
    });
    expect(result.current.apis.deactivateApi.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.apis.deactivateApi.isLoading).toBe(false);
    });
    await waitFor(() => {
      expect(getOpenFacturenStore().isDirty).toBe(true);
    });
    await waitFor(() => {
      expect(
        getOpenFacturenStore().data?.content?.facturen[0]?.factuurNummer
      ).toBe('refreshed');
    });
    expect(result.current.apis.lastActiveApi).toBe('deactivateApi');
    expect(getEMandatesStore().data?.content?.[0].status).toBe('0');
  });

  it('should correctly update the lifetime of the eMandate', async () => {
    const newDateValidTo = '2026-12-09';
    bffApi
      .post(/\/lifetime-update/)
      .reply(200, { content: { dateValidTo: newDateValidTo } });

    const { result } = renderHook(() => ({
      store: useBffApiStateStore(),
      apis: useEmandateApis(eMandate),
    }));

    function getEMandatesStore() {
      return result.current.store.get<AfisEMandateFrontend[]>(
        'http://bff-api-host/services/afis/e-mandates?id=encryptedId'
      );
    }

    await waitFor(() => {
      expect(getEMandatesStore().isLoading).toBe(false);
    });

    act(() => {
      result.current.apis.lifetimeUpdateApi.update(newDateValidTo);
    });

    expect(result.current.apis.lifetimeUpdateApi.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.apis.lifetimeUpdateApi.isLoading).toBe(false);
    });

    expect(result.current.apis.lastActiveApi).toBe('lifetimeUpdateApi');
    expect(getEMandatesStore().data?.content?.[0].dateValidTo).toBe(
      newDateValidTo
    );
  });

  it('should handle errors correctly', async () => {
    bffApi.get('/deactivate').reply(500);

    const { result } = renderHook(() => useEmandateApis(eMandate));

    act(() => {
      result.current.deactivateApi.fetch();
    });

    await waitFor(() => {
      expect(result.current.isErrorVisible).toBe(true);
    });
    expect(result.current.lastActiveApi).toBe('deactivateApi');
  });

  it('should hide errors', () => {
    const { result } = renderHook(() => useEmandateApis(eMandate));

    act(() => {
      result.current.hideError();
    });

    expect(result.current.isErrorVisible).toBe(false);
  });
});
