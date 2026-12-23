import { render, screen } from '@testing-library/react';

import type {
  AfisEMandateFrontend,
  AfisFactuur as AfisFactuurType,
  AfisThemaResponse,
} from '../../../../../../server/services/afis/afis-types.ts';
import { bffApi } from '../../../../../../testing/utils.ts';
import type { ApiSuccessResponse } from '../../../../../../universal/helpers/api.ts';
import { MockApp } from '../../MockApp.tsx';
import { AfisFactuur } from './AfisFactuur.tsx';

const mockFactuur = {
  factuurNummer: '12345',
  paymentDueDateFormatted: '2023-10-01',
  afzender: 'Gemeente Amsterdam',
  statusDescription: 'Betaald',
  eMandateId: '100000078',
  link: {
    to: '/facturen-en-betalen/factuur/open/12345',
    title: 'Factuur 12345',
  },
} as unknown as AfisFactuurType;

const eMandate: AfisEMandateFrontend = {
  id: '100000078',
  eMandateIdSource: '100000078',
  creditorName: '',
  creditorIBAN: '',
  businessPartnerId: '',
  status: '1',
  displayStatus: 'Actief',
  history: [],
  senderIBAN: null,
  senderName: null,
  dateValidFrom: '2023-04-22',
  dateValidFromFormatted: '22 april 2023',
  dateValidTo: '9999-12-31',
  dateValidToFormatted: '31 december 9999',
  link: { to: '', title: '' },
};

const testState: Record<'AFIS', ApiSuccessResponse<AfisThemaResponse>> = {
  AFIS: {
    status: 'OK',
    content: {
      facturen: {
        open: {
          facturen: [mockFactuur],
          count: 1,
          state: 'open',
        },
        afgehandeld: null,
        overgedragen: null,
      },
      isKnown: true,
      businessPartnerIdEncrypted: '123123123',
    },
  },
};

function mockEmandatesApiRequest(content: unknown = []) {
  bffApi
    .get('/services/afis/e-mandates?id=123123123')
    .reply(200, { content, status: 'OK' });
}

describe('<AfisFactuur />', () => {
  const routePath = '/afis/factuur/:factuurNummer/:state';

  function Component({ entry }: { entry: string }) {
    return (
      <MockApp
        routeEntry={entry}
        routePath={routePath}
        component={AfisFactuur}
        state={testState}
      />
    );
  }

  test('renders factuur details correctly', async () => {
    mockEmandatesApiRequest([eMandate]);

    render(
      <Component entry={`/afis/factuur/${mockFactuur.factuurNummer}/open`} />
    );

    expect(await screen.findByText('Factuurnummer')).toBeInTheDocument();
    expect(screen.getByText(mockFactuur.factuurNummer)).toBeInTheDocument();
    expect(screen.getByText('Vervaldatum')).toBeInTheDocument();
    expect(
      screen.getByText(mockFactuur.paymentDueDateFormatted)
    ).toBeInTheDocument();
    expect(screen.getByText('Afzender')).toBeInTheDocument();
    expect(screen.getByText(mockFactuur.afzender)).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.getByText(mockFactuur.statusDescription)).toBeInTheDocument();
    expect(screen.getByText('Incassomachtiging kenmerk')).toBeInTheDocument();
    expect(screen.getByText(eMandate.eMandateIdSource!)).toBeInTheDocument();
  });

  test('renders factuur details correctly when eMandate is not found', async () => {
    mockEmandatesApiRequest([]);

    render(
      <Component entry={`/afis/factuur/${mockFactuur.factuurNummer}/open`} />
    );

    // Wait until the mandates are loaded, the status row shows "Laden..." before that.
    expect(
      await screen.findByRole('heading', {
        name: 'Let op! Deze automatische incasso is gestopt. Betaal de factuur zelf via uw bank:',
      })
    ).toBeInTheDocument();
    expect(screen.getByText('Incassomachtiging kenmerk')).toBeInTheDocument();
    expect(screen.getByText(eMandate.eMandateIdSource!)).toBeInTheDocument();
    expect(
      screen.queryByText('Incassomachtiging status')
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Niet meer actief')).not.toBeInTheDocument();
  });

  test('hides overdue status for termijnen when the eMandate is stopped', async () => {
    const termijnenFactuur: AfisFactuurType = {
      ...mockFactuur,
      status: 'factuur-in-termijnen',
      termijnen: [
        {
          term: '1',
          paymentDueDate: '2023-10-01',
          paymentDueDateFormatted: '2023-10-01',
          debtClearingDate: null,
          debtClearingDateFormatted: null,
          amountOriginal: '10.00',
          amountOriginalFormatted: '€ 10,00',
          paymentStatus: 'Openstaand - termijn verstreken',
          statusDescription: '01 - € 10,00\nOpenstaand - termijn verstreken',
        },
        {
          term: '2',
          paymentDueDate: '2023-10-15',
          paymentDueDateFormatted: '2023-10-15',
          debtClearingDate: '2023-10-01',
          debtClearingDateFormatted: '2023-10-01',
          amountOriginal: '15.00',
          amountOriginalFormatted: '€ 15,00',
          paymentStatus: 'Betaald op 2023-10-01',
          statusDescription: '02 - € 15,00\nBetaald op 2023-10-01',
        },
      ],
    };
    const termijnenTestState: Record<
      'AFIS',
      ApiSuccessResponse<AfisThemaResponse>
    > = {
      AFIS: {
        ...testState.AFIS,
        content: {
          ...testState.AFIS.content!,
          facturen: {
            open: {
              facturen: [termijnenFactuur],
              count: 1,
              state: 'open',
            },
            afgehandeld: null,
            overgedragen: null,
          },
        },
      },
    };
    mockEmandatesApiRequest([{ ...eMandate, status: '0' }]);

    render(
      <MockApp
        routeEntry={`/afis/factuur/${termijnenFactuur.factuurNummer}/open`}
        routePath={routePath}
        component={AfisFactuur}
        state={termijnenTestState}
      />
    );

    expect(
      await screen.findByText(/Deze automatische incasso is gestopt/)
    ).toBeInTheDocument();
    expect(screen.getByText('Termijnen')).toBeInTheDocument();
    expect(
      screen.queryByText('Openstaand - termijn verstreken')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeVisible();
    expect(screen.getByText('Betaald op 2023-10-01')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('€ 10,00')).toBeInTheDocument();
  });

  test('shows warning when factuur is not found', async () => {
    mockEmandatesApiRequest();

    render(<Component entry="/afis/factuur/000/open" />);

    expect(
      await screen.findByText('Factuur niet gevonden')
    ).toBeInTheDocument();
    expect(screen.getByText('Ga terug naar het overzicht')).toBeInTheDocument();
  });

  test('fetches facturen from closed state', async () => {
    mockEmandatesApiRequest();

    bffApi.get('/services/afis/facturen/closed?id=123123123').reply(200, {
      status: 'OK',
      content: {
        count: 1,
        facturen: [mockFactuur],
        state: 'closed',
      },
    });
    render(
      <Component entry={`/afis/factuur/${mockFactuur.factuurNummer}/closed`} />
    );

    expect(await screen.findByText('Factuurnummer')).toBeInTheDocument();
    expect(screen.getByText(mockFactuur.statusDescription)).toBeInTheDocument();
  });
});
