import '../../../config/thema.ts';

import {
  screen as documentScreen,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react';
import { generatePath, useLocation } from 'react-router';

import type {
  AfisBusinessPartnerDetailsTransformed,
  AfisFacturenOverviewResponse,
  AfisVestiging,
} from '../../../../../../server/services/afis/afis-types.ts';
import { bffApi } from '../../../../../../testing/utils.ts';
import type { AppState } from '../../../../../../universal/types/App.types.ts';
import { ApplicationRoutes } from '../../../../../components/ApplicationRoutes/ApplicationRoutes.tsx';
import { useProfileTypeStore } from '../../../../../hooks/useProfileType.ts';
import { MockApp } from '../../MockApp.tsx';
import { AfisRoutes } from './Afis-render-config.tsx';
import { getAfisVestigingPath, themaConfig } from './Afis-thema-config.ts';
import { AfisThema } from './AfisThema.tsx';

const businessPartnerIdEncrypted = 'xxx-123-xxx';

const mockFacturen: AfisFacturenOverviewResponse = {
  open: {
    count: 2,
    facturen: [
      {
        id: '1',
        afzender: 'Company A',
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
        eMandateId: null,
        paylink: 'https://payment.example.com/F001',
        documentDownloadLink: 'https://download.example.com/F001',
        factuurDocumentId: '1',
        link: {
          to: '/facturen-en-betalen/factuur/open/F001',
          title: 'Bekijk uw openstaande facturen',
        },
        amountPayed: '',
        amountPayedFormatted: '',
      },
      {
        id: '2',
        afzender: 'Company C',
        datePublished: '2023-03-10',
        datePublishedFormatted: '10 maart 2023',
        paymentDueDate: '2023-04-10',
        paymentDueDateFormatted: '10 april 2023',
        debtClearingDate: null,
        debtClearingDateFormatted: null,
        amountOriginal: '2000.00',
        amountOriginalFormatted: '€ 2.000,00',
        factuurNummer: 'F003',
        status: 'openstaand',
        statusDescription: 'openstaand',
        eMandateId: null,
        paylink: 'https://payment.example.com/F003',
        documentDownloadLink: 'https://download.example.com/F003',
        factuurDocumentId: '2',
        link: {
          to: '/facturen-en-betalen/factuur/open/F003',
          title: 'Bekijk uw openstaande facturen',
        },
        amountPayed: '',
        amountPayedFormatted: '',
      },
    ],
    state: 'open',
  },
  afgehandeld: {
    count: 1,
    facturen: [
      {
        id: '3',
        afzender: 'Company B',
        datePublished: '2023-02-01',
        datePublishedFormatted: '1 februari 2023',
        paymentDueDate: '2023-03-01',
        paymentDueDateFormatted: '1 maart 2023',
        debtClearingDate: '2023-02-15',
        debtClearingDateFormatted: '15 februari 2023',
        amountOriginal: '0',
        amountOriginalFormatted: '€ 0,00',
        factuurNummer: 'F002',
        status: 'betaald',
        statusDescription: 'betaald',
        eMandateId: null,
        paylink: null,
        documentDownloadLink: 'https://download.example.com/F002',
        factuurDocumentId: '3',
        link: {
          to: '/facturen-en-betalen/factuur/afgehandeld/F002',
          title: 'Bekijk uw afgehandelde facturen',
        },
        amountPayed: '',
        amountPayedFormatted: '',
      },
    ],
    state: 'open',
  },
  overgedragen: {
    count: 0,
    facturen: [],
    state: 'open',
  },
};

const testState = {
  AFIS: {
    status: 'OK',
    content: {
      isKnown: true,
      businessPartnerIdEncrypted,
      facturen: mockFacturen,
    },
  },
  BELASTINGEN: {
    status: 'OK',
    content: {
      isKnown: true,
      url: 'https://belastingbalie.amsterdam.nl',
    },
  },
} as AppState;

const businessPartnerDetails: AfisBusinessPartnerDetailsTransformed = {
  businessPartnerId: '000515177',
  fullName: 'Taxon Expeditions BV',
  phone: null,
  email: null,
};

describe('<Afis />', () => {
  bffApi
    .get(`/services/afis/businesspartner?id=${businessPartnerIdEncrypted}`)
    .reply(200, {
      content: businessPartnerDetails,
      status: 'OK',
    });

  const routeEntry = generatePath(themaConfig.route.path);
  const routePath = themaConfig.route.path;

  function Component({ state = testState }: { state?: AppState }) {
    return (
      <MockApp
        routeEntry={routeEntry}
        routePath={routePath}
        component={AfisThema}
        state={state}
      />
    );
  }

  it('Matches the Full Page snapshot', async () => {
    const screen = render(<Component />);
    expect(screen.asFragment()).toMatchSnapshot();

    await waitFor(() => {
      expect(screen.getByText('Company B')).toBeInTheDocument();
    });
  });
});

/** Invoices as the server returns them for a vestiging: links point into the vestiging. */
function facturenInVestiging(
  vestigingId: string
): AfisFacturenOverviewResponse {
  return Object.fromEntries(
    Object.entries(mockFacturen).map(([state, response]) => [
      state,
      response && {
        ...response,
        facturen: response.facturen.map((factuur) => ({
          ...factuur,
          link: {
            ...factuur.link,
            to: getAfisVestigingPath(factuur.link.to, vestigingId),
          },
        })),
      },
    ])
  ) as AfisFacturenOverviewResponse;
}

function createVestiging(
  id: string,
  overrides: Partial<AfisVestiging> = {}
): AfisVestiging {
  const isOnbekend = id === 'onbekend';
  return {
    id,
    vestigingsnummer: isOnbekend ? null : id,
    name: null,
    title: isOnbekend ? 'Overige facturen' : `Vestiging ${id}`,
    accountCount: 1,
    businessPartnerIdEncrypted: `bp-${id}`,
    facturenScopeEncrypted: `scope-${id}`,
    facturen: facturenInVestiging(id),
    facturenCount: { total: 3, open: 2 },
    failedStates: [],
    ...overrides,
  };
}

function commercialState(vestigingen: AfisVestiging[]): AppState {
  return {
    ...testState,
    AFIS: {
      status: 'OK',
      content: {
        isKnown: true,
        businessPartnerIdEncrypted: null,
        facturen: null,
        vestigingen,
        facturenScopeEncrypted: 'scope-all',
        selectionKey: 'test-selection',
      },
    },
  } as AppState;
}

function RoutedComponent() {
  const { pathname, search } = useLocation();
  return (
    <>
      <output data-testid="current-path">{`${pathname}${search}`}</output>
      <ApplicationRoutes routes={[...AfisRoutes]} />
    </>
  );
}

function renderRoute(state: AppState, entry: string) {
  return render(
    <MockApp
      routeEntry={entry}
      routePath="*"
      component={RoutedComponent}
      state={state}
    />
  );
}

function breadcrumbs() {
  return within(documentScreen.getByRole('navigation', { name: 'Kruimelpad' }));
}

/** The hrefs of the breadcrumb trail, without the hidden link to the current page. */
function breadcrumbHrefs() {
  const links = breadcrumbs().getAllByRole('link');
  return links.slice(0, -1).map((link) => link.getAttribute('href'));
}

const VESTIGING_A = '000000000001';
const VESTIGING_B = '000000000002';

describe('<Afis /> for commercial users', () => {
  beforeEach(() => {
    useProfileTypeStore.setState({ profileType: 'commercial' });
  });

  afterEach(() => {
    useProfileTypeStore.setState({ profileType: 'private' });
  });

  it.each(['/facturen-en-betalen', '/facturen-en-betalen/'])(
    'lists every vestiging with its invoice counts on the selection page at %s',
    async (entry) => {
      const screen = renderRoute(
        commercialState([
          createVestiging(VESTIGING_A, {
            name: 'Bedrijf A BV',
            title: 'Bedrijf A BV',
            facturenCount: { total: 7, open: 4 },
          }),
          createVestiging('onbekend', {
            facturen: null,
            facturenCount: { total: null, open: null },
            failedStates: ['open', 'afgehandeld', 'overgedragen'],
          }),
        ]),
        entry
      );

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: themaConfig.title,
        })
      ).toBeInTheDocument();
      expect(document.title).toBe('Kies een vestiging | Facturen en betalen');
      expect(screen.getByText('Bedrijf A BV')).toHaveAttribute(
        'href',
        `/facturen-en-betalen/vestiging/${VESTIGING_A}`
      );
      expect(screen.getByText(VESTIGING_A)).toBeInTheDocument();
      expect(screen.getByText('7')).toBeInTheDocument();
      expect(screen.getByText('4')).toBeInTheDocument();
      expect(screen.getByText('Overige facturen')).toHaveAttribute(
        'href',
        '/facturen-en-betalen/vestiging/onbekend'
      );
      // Unavailable counts are never shown as zero, and the page says why.
      expect(screen.getAllByText('Niet beschikbaar')).toHaveLength(2);
      expect(
        screen.getByText('Niet alle gegevens beschikbaar')
      ).toBeInTheDocument();
      // No invoices are shown before a vestiging is chosen.
      expect(screen.queryByText('Company A')).not.toBeInTheDocument();
    }
  );

  it('opens the overview of the chosen vestiging with a breadcrumb to the selection page', async () => {
    const screen = renderRoute(
      commercialState([
        createVestiging(VESTIGING_A),
        createVestiging(VESTIGING_B),
      ]),
      themaConfig.route.path
    );

    fireEvent.click(await screen.findByText(`Vestiging ${VESTIGING_B}`));

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent(
        `/facturen-en-betalen/vestiging/${VESTIGING_B}`
      );
    });
    expect(await screen.findByText('Company A')).toBeInTheDocument();
    expect(
      screen.getByText(`Vestigingsnummer ${VESTIGING_B}`, {
        selector: 'strong',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: `Vestiging ${VESTIGING_B}`,
      })
    ).toBeInTheDocument();
    expect(breadcrumbHrefs()).toEqual(['/', '/facturen-en-betalen']);
    expect(screen.getByText('F001')).toHaveAttribute(
      'href',
      `/facturen-en-betalen/vestiging/${VESTIGING_B}/factuur/open/F001`
    );
    expect(
      screen.getByRole('link', { name: 'Ga naar betaalvoorkeuren' })
    ).toHaveAttribute(
      'href',
      `/facturen-en-betalen/vestiging/${VESTIGING_B}/betaalvoorkeuren`
    );
  });

  it('always shows the selection page at the thema root, even after a vestiging was opened', async () => {
    const state = commercialState([
      createVestiging(VESTIGING_A),
      createVestiging(VESTIGING_B),
    ]);
    renderRoute(
      state,
      `/facturen-en-betalen/vestiging/${VESTIGING_A}`
    ).unmount();

    const screen = renderRoute(state, themaConfig.route.path);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: themaConfig.title,
      })
    ).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent(
      /^\/facturen-en-betalen$/
    );
  });

  it('skips the selection page when there is one vestiging, also when it is the unknown vestiging', async () => {
    const screen = renderRoute(
      commercialState([createVestiging('onbekend')]),
      themaConfig.route.path
    );

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent(
        '/facturen-en-betalen/vestiging/onbekend'
      );
    });
    expect(await screen.findByText('Company A')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: themaConfig.title })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Overige facturen' })
    ).toBeInTheDocument();
    expect(breadcrumbHrefs()).toEqual(['/']);
  });

  it('shows the not found page for a vestiging that does not exist or is not authorized', async () => {
    const screen = renderRoute(
      commercialState([createVestiging(VESTIGING_A)]),
      `/facturen-en-betalen/vestiging/${VESTIGING_B}`
    );

    expect(
      await screen.findByRole('heading', { name: 'Pagina niet gevonden' })
    ).toBeInTheDocument();
    expect(screen.queryByText('Company A')).not.toBeInTheDocument();
  });

  it('asks for a vestiging for an existing invoice link and continues to that invoice', async () => {
    const screen = renderRoute(
      commercialState([
        createVestiging(VESTIGING_A),
        createVestiging(VESTIGING_B),
      ]),
      '/facturen-en-betalen/factuur/open/F001'
    );

    const link = await screen.findByText(`Vestiging ${VESTIGING_A}`);
    expect(link).toHaveAttribute(
      'href',
      `/facturen-en-betalen/vestiging/${VESTIGING_A}/factuur/open/F001`
    );
    fireEvent.click(link);

    expect(
      await screen.findByRole('heading', { name: 'Factuurgegevens F001' })
    ).toBeInTheDocument();
    // Breadcrumbs keep the selection page and the vestiging.
    expect(
      breadcrumbs().getByRole('link', { name: themaConfig.title })
    ).toHaveAttribute('href', '/facturen-en-betalen');
    expect(
      breadcrumbs().getByRole('link', { name: `Vestiging ${VESTIGING_A}` })
    ).toHaveAttribute('href', `/facturen-en-betalen/vestiging/${VESTIGING_A}`);
  });

  it('continues an existing link directly when there is one vestiging', async () => {
    const screen = renderRoute(
      commercialState([createVestiging(VESTIGING_A)]),
      '/facturen-en-betalen/factuur/open/F003'
    );

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent(
        `/facturen-en-betalen/vestiging/${VESTIGING_A}/factuur/open/F003`
      );
    });
    expect(
      await screen.findByRole('heading', { name: 'Factuurgegevens F003' })
    ).toBeInTheDocument();
    expect(breadcrumbHrefs()).toEqual(['/', '/facturen-en-betalen']);
  });

  it('preserves query parameters when continuing a legacy invoice link', async () => {
    const screen = renderRoute(
      commercialState([
        createVestiging(VESTIGING_A),
        createVestiging(VESTIGING_B),
      ]),
      '/facturen-en-betalen/factuur/open/F001?source=notification'
    );

    fireEvent.click(await screen.findByText(`Vestiging ${VESTIGING_A}`));

    expect(
      await screen.findByRole('heading', { name: 'Factuurgegevens F001' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent(
      `/facturen-en-betalen/vestiging/${VESTIGING_A}/factuur/open/F001?source=notification`
    );
  });

  it.each([
    '/facturen/lijst/open',
    '/factuur/open/F001',
    '/betaalvoorkeuren',
    '/betaalvoorkeuren/emandate/test',
  ])('rejects an invalid vestiging before rendering %s', async (path) => {
    const screen = renderRoute(
      commercialState([createVestiging(VESTIGING_A)]),
      `/facturen-en-betalen/vestiging/${VESTIGING_B}${path}`
    );

    expect(
      await screen.findByRole('heading', { name: 'Pagina niet gevonden' })
    ).toBeInTheDocument();
    expect(screen.queryByText('Company A')).not.toBeInTheDocument();
  });

  it.each([
    '/facturen/lijst/open/2',
    '/factuur/open/F001',
    '/betaalvoorkeuren',
    '/betaalvoorkeuren/emandate/test',
  ])(
    'keeps the legacy %s destination when selecting a vestiging',
    async (path) => {
      const screen = renderRoute(
        commercialState([
          createVestiging(VESTIGING_A),
          createVestiging(VESTIGING_B),
        ]),
        `/facturen-en-betalen${path}`
      );

      expect(
        await screen.findByRole('heading', { name: themaConfig.title })
      ).toBeInTheDocument();
      expect(screen.getByText(`Vestiging ${VESTIGING_A}`)).toHaveAttribute(
        'href',
        `/facturen-en-betalen/vestiging/${VESTIGING_A}${path}`
      );
    }
  );

  it.each([
    '/Facturen-en-betalen?next=/factuur/open/F001',
    '/Facturen-en-betalen/factuur/open/F001',
  ])(
    'keeps the destination of %s when selecting a vestiging',
    async (entry) => {
      const screen = renderRoute(
        commercialState([
          createVestiging(VESTIGING_A),
          createVestiging(VESTIGING_B),
        ]),
        entry
      );

      expect(
        await screen.findByRole('heading', { name: themaConfig.title })
      ).toBeInTheDocument();
      expect(screen.getByText(`Vestiging ${VESTIGING_A}`)).toHaveAttribute(
        'href',
        `/facturen-en-betalen/vestiging/${VESTIGING_A}/factuur/open/F001`
      );
    }
  );

  it('ignores a next destination inside another vestiging', async () => {
    const screen = renderRoute(
      commercialState([
        createVestiging(VESTIGING_A),
        createVestiging(VESTIGING_B),
      ]),
      `/facturen-en-betalen?next=/Vestiging/${VESTIGING_B}`
    );

    expect(
      await screen.findByRole('heading', { name: themaConfig.title })
    ).toBeInTheDocument();
    expect(screen.getByText(`Vestiging ${VESTIGING_A}`)).toHaveAttribute(
      'href',
      `/facturen-en-betalen/vestiging/${VESTIGING_A}`
    );
  });

  it('says the invoice is not found in the chosen vestiging instead of showing another one', async () => {
    const screen = renderRoute(
      commercialState([
        createVestiging(VESTIGING_A),
        createVestiging(VESTIGING_B),
      ]),
      `/facturen-en-betalen/vestiging/${VESTIGING_A}/factuur/open/DOES-NOT-EXIST`
    );

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Factuur niet gevonden',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'kies een andere vestiging' })
    ).toHaveAttribute('href', '/facturen-en-betalen');
  });

  describe('multiple debiteurnummers', () => {
    const MULTIPLE_DEBITEURNUMMERS = {
      accountCount: 2,
      businessPartnerIdEncrypted: null,
    };
    const state = commercialState([
      createVestiging(VESTIGING_A, MULTIPLE_DEBITEURNUMMERS),
      createVestiging('onbekend', MULTIPLE_DEBITEURNUMMERS),
    ]);

    const VESTIGING_TEXT = /Deze vestiging heeft meerdere debiteurnummers/;
    const OVERIGE_TEXT =
      /Uw overige facturen horen bij meerdere debiteurnummers/;

    it.each([
      { path: '', vestigingId: VESTIGING_A, text: VESTIGING_TEXT },
      {
        path: '/betaalvoorkeuren',
        vestigingId: VESTIGING_A,
        text: VESTIGING_TEXT,
      },
      {
        path: '/betaalvoorkeuren/emandate/test',
        vestigingId: VESTIGING_A,
        text: VESTIGING_TEXT,
      },
      {
        path: '/betaalvoorkeuren',
        vestigingId: 'onbekend',
        text: OVERIGE_TEXT,
      },
    ])(
      'shows the invoices and explains the missing payment preferences for $vestigingId$path',
      async ({ path, vestigingId, text }) => {
        const overviewPath = `/facturen-en-betalen/vestiging/${vestigingId}`;
        const screen = renderRoute(state, `${overviewPath}${path}`);

        expect(await screen.findByText('Company A')).toBeInTheDocument();
        expect(screen.getByTestId('current-path').textContent).toBe(
          overviewPath
        );
        expect(
          screen.queryByRole('link', { name: 'Ga naar betaalvoorkeuren' })
        ).not.toBeInTheDocument();
        expect(screen.getByText(text)).toBeInTheDocument();
      }
    );
  });
});

describe('<Afis /> for commercial users without vestigingen in the response', () => {
  beforeEach(() => {
    useProfileTypeStore.setState({ profileType: 'commercial' });
  });

  afterEach(() => {
    useProfileTypeStore.setState({ profileType: 'private' });
  });

  it('shows the disclaimer instead of invoices for multiple vestigingen', async () => {
    const screen = renderRoute(
      {
        ...testState,
        AFIS: {
          status: 'OK',
          content: {
            isKnown: true,
            businessPartnerIdEncrypted: null,
            facturen: null,
            showMultipleVestigingenDisclaimer: true,
          },
        },
      } as AppState,
      themaConfig.route.path
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Inzage in uw facturen van de gemeente Amsterdam',
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Kies een vestiging' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Ga naar betaalvoorkeuren' })
    ).not.toBeInTheDocument();
  });

  it('keeps the routes without a vestiging', async () => {
    const screen = renderRoute(
      testState,
      '/facturen-en-betalen/factuur/open/F001'
    );

    expect(
      await screen.findByRole('heading', { name: 'Factuurgegevens F001' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent(
      '/facturen-en-betalen/factuur/open/F001'
    );
  });
});

describe('<Afis /> for private users', () => {
  it('keeps the existing routes', async () => {
    const screen = renderRoute(
      testState,
      '/facturen-en-betalen/factuur/open/F001'
    );

    expect(
      await screen.findByRole('heading', { name: 'Factuurgegevens F001' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent(
      '/facturen-en-betalen/factuur/open/F001'
    );
  });

  it.each([
    '/facturen-en-betalen',
    '/facturen-en-betalen/',
    '/facturen-en-betalen?next=/factuur/open/F001',
    '/Facturen-en-betalen',
    '/facturen-en-betalen/facturen/lijst/open',
    '/Facturen-en-betalen/factuur/open/F001',
  ])('stays on %s without asking for a vestiging', async (entry) => {
    const screen = renderRoute(testState, entry);

    expect(
      await screen.findByRole('heading', { level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Kies een vestiging' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Pagina niet gevonden' })
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent(entry);
  });

  it.each([
    '',
    '/facturen/lijst/open',
    '/factuur/open/F001',
    '/betaalvoorkeuren',
  ])('shows the not found page for the vestiging url %s', async (path) => {
    const screen = renderRoute(
      testState,
      `/facturen-en-betalen/vestiging/${VESTIGING_A}${path}`
    );

    expect(
      await screen.findByRole('heading', { name: 'Pagina niet gevonden' })
    ).toBeInTheDocument();
  });
});
