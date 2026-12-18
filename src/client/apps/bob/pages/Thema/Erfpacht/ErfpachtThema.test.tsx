import { render } from '@testing-library/react';
import { generatePath } from 'react-router';

import ERFPACHT_DOSSIERS from '../../../../../../mocks-server/fixtures/erfpacht/erfpacht-v2-dossiers.json' with {
  type: 'json',
};
import { transformDossierResponse } from '../../../../../../server/services/erfpacht/erfpacht-dossiers.ts';
import type { AppState } from '../../../../../../universal/types/App.types.ts';
import { MockApp } from '../../MockApp.tsx';
import { themaConfig } from './Erfpacht-thema-config.ts';
import { ErfpachtThema } from './ErfpachtThema.tsx';

describe('<Erfpacht />', () => {
  const routeEntry = generatePath(themaConfig.route.path);
  const routePath = themaConfig.route.path;

  function Component({ state }: { state: Partial<AppState> }) {
    return (
      <MockApp
        routeEntry={routeEntry}
        routePath={routePath}
        component={ErfpachtThema}
        state={state}
      />
    );
  }

  test('Renders Overviewpage no data', () => {
    const testState = {
      ERFPACHT: {
        status: 'OK',
        content: null,
      },
      AFIS: {
        status: 'OK',
        content: {
          isKnown: true,
          businessPartnerIdEncrypted: 'bpIDEncrypted-555',
          // I have left the test data regarding invoices in it, as it will come back again MIJN-11703 but in a future stoty it will come back
          facturen: {
            open: {
              count: 0,
              facturen: [],
            },
            afgehandeld: {
              count: 0,
              facturen: [],
            },
            overgedragen: { count: 0, facturen: [] },
          },
        },
      },
    } as unknown as AppState;

    const screen = render(<Component state={testState} />);

    expect(screen.getByText('Erfpachtrechten')).toBeInTheDocument();
    expect(
      screen.getByText('U heeft (nog) geen erfpachtrechten')
    ).toBeInTheDocument();
  });

  test('Renders Overviewpage with error', () => {
    const testState = {
      ERFPACHT: {
        status: 'ERROR',
        content: null,
      },
      AFIS: {
        status: 'OK',
        content: {
          isKnown: true,
          businessPartnerIdEncrypted: 'bpIDEncrypted-555',
          facturen: {
            open: {
              count: 0,
              facturen: [],
            },
            afgehandeld: {
              count: 0,
              facturen: [],
            },
            overgedragen: { count: 0, facturen: [] },
          },
        },
      },
    } as unknown as AppState;

    const screen = render(<Component state={testState} />);

    expect(screen.getByText('Foutmelding')).toBeInTheDocument();
    expect(
      screen.getByText('We kunnen op dit moment niet alle gegevens tonen.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Erfpachtrechten')).not.toBeInTheDocument();
    expect(
      screen.queryByText('U heeft geen erfpachtrechten.')
    ).not.toBeInTheDocument();
  });

  test('Renders Overviewpage with data', () => {
    const testState = {
      ERFPACHT: {
        status: 'OK',
        content: transformDossierResponse(ERFPACHT_DOSSIERS, '123-abc'),
      },
      AFIS: {
        status: 'OK',
        content: {
          isKnown: true,
          businessPartnerIdEncrypted: 'bpIDEncrypted-555',
          facturen: {
            open: {
              count: 1,
              facturen: [
                {
                  id: '1',
                  afzender: 'GO Erfpacht en Uitgi',
                  datePublished: '2023-01-15',
                  datePublishedFormatted: '15 januari 2023',
                  paymentDueDate: '2023-02-15',
                  paymentDueDateFormatted: '15 februari 2023',
                  debtClearingDate: null,
                  debtClearingDateFormatted: null,
                  amountOriginal: '1000.00',
                  amountOriginalFormatted: '€ 1.000,00',
                  factuurNummer: 'F001',
                  status: 'openstaand',
                  statusDescription: 'openstaand',
                  paylink: 'https://payment.example.com/F001',
                  documentDownloadLink: 'https://download.example.com/F001',
                  link: {
                    to: '/facturen-en-betalen/factuur/open/F001',
                    title: 'Factuur F001',
                  },
                },
              ],
            },
          },
        },
      },
    } as unknown as AppState;

    const screen = render(<Component state={testState} />);

    expect(screen.getByText('Erfpachtrechten')).toBeInTheDocument();
    expect(
      screen.queryByText('U heeft geen erfpachtrechten.')
    ).not.toBeInTheDocument();
    expect(screen.getByText('E477/48-3')).toBeInTheDocument();
    expect(screen.getByText('E477/48-2')).toBeInTheDocument();
    expect(screen.getByText('E7418/35-3')).toBeInTheDocument();
  });

  it('Shows a notice when the open invoices could not be retrieved', () => {
    const testState = {
      ERFPACHT: {
        status: 'OK',
        content: null,
      },
      AFIS: {
        status: 'OK',
        content: {
          isKnown: true,
          businessPartnerIdEncrypted: 'bpIDEncrypted-555',
          facturen: {
            open: null,
            afgehandeld: { count: 0, facturen: [] },
            overgedragen: { count: 0, facturen: [] },
          },
        },
        failedDependencies: {
          open: { status: 'ERROR', message: 'Facturen ophalen mislukt.' },
        },
      },
    } as unknown as AppState;

    const screen = render(<Component state={testState} />);

    expect(
      screen.getByText(
        'Niet alle facturen kunnen nu getoond worden. Probeer het later opnieuw.'
      )
    ).toBeInTheDocument();
  });
});
