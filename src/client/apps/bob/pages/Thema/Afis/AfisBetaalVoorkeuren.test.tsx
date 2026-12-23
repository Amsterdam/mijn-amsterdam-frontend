import { render, waitFor } from '@testing-library/react';
import { generatePath } from 'react-router';

import type {
  AfisBusinessPartnerDetailsTransformed,
  AfisVestiging,
} from '../../../../../../server/services/afis/afis-types.ts';
import { bffApi } from '../../../../../../testing/utils.ts';
import type { AppState } from '../../../../../../universal/types/App.types.ts';
import { MockApp } from '../../MockApp.tsx';
import {
  afisVestigingRoutePatterns,
  themaConfig,
} from './Afis-thema-config.ts';
import { AfisBetaalVoorkeuren } from './AfisBetaalVoorkeuren.tsx';

const businessPartnerIdEncrypted = 'q7Zk2VxP9mLr4TnB8sWd1A';

const testState = {
  AFIS: {
    status: 'OK',
    content: {
      isKnown: true,
      businessPartnerIdEncrypted,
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

describe('<AfisBetaalVoorkeuren />', () => {
  const businessPartnerDetails: AfisBusinessPartnerDetailsTransformed = {
    businessPartnerId: '0000515177',
    fullName: 'Bakkerij De Gouden Korenaar B.V.',
    phone: null,
    email: 'administratie@example.org',
  };

  beforeEach(() => {
    bffApi
      .get(`/services/afis/businesspartner?id=${businessPartnerIdEncrypted}`)
      .times(2)
      .reply(200, {
        content: businessPartnerDetails,
        status: 'OK',
      });

    bffApi
      .get(`/services/afis/e-mandates?id=${businessPartnerIdEncrypted}`)
      .times(2)
      .reply(200, {
        content: [],
        status: 'OK',
      });
  });

  const routePath = themaConfig.detailPageBetaalvoorkeuren.route.path;
  const routeEntry = generatePath(routePath);

  function Component({ state = testState }: { state?: AppState }) {
    return (
      <MockApp
        routeEntry={routeEntry}
        routePath={routePath}
        component={AfisBetaalVoorkeuren}
        state={state}
      />
    );
  }

  test('Display business partner details', async () => {
    const screen = render(<Component />);

    await waitFor(() => {
      expect(screen.getByText('administratie@example.org')).toBeInTheDocument();
      expect(
        screen.getByText('Bakkerij De Gouden Korenaar B.V.')
      ).toBeInTheDocument();
    });
  });

  it('shows the account data of the vestiging in the url', async () => {
    const vestiging: AfisVestiging = {
      id: '000038509490',
      vestigingsnummer: '000038509490',
      name: 'Bakkerij De Gouden Korenaar B.V.',
      title: 'Bakkerij De Gouden Korenaar B.V.',
      accountCount: 1,
      businessPartnerIdEncrypted,
      facturenScopeEncrypted: 'h3Yc6RfJ0uGe5KvN2xQa7M',
      facturen: {
        open: { state: 'open', count: 0, facturen: [] },
        afgehandeld: { state: 'afgehandeld', count: 0, facturen: [] },
        overgedragen: { state: 'overgedragen', count: 0, facturen: [] },
      },
      facturenCount: { total: 0, open: 0 },
      failedStates: [],
    };
    const stateWithVestiging = {
      ...testState,
      AFIS: {
        status: 'OK',
        content: {
          isKnown: true,
          businessPartnerIdEncrypted: null,
          facturen: null,
          vestigingen: [vestiging],
          facturenScopeEncrypted: 'b9Dw4HsX1oCi8PzE6tUj3F',
          selectionKey: 'e4a1c07f9b52d836',
        },
      },
    } as AppState;

    const screen = render(
      <MockApp
        routeEntry={generatePath(afisVestigingRoutePatterns.betaalVoorkeuren, {
          vestiging: vestiging.id,
        })}
        routePath={afisVestigingRoutePatterns.betaalVoorkeuren}
        component={AfisBetaalVoorkeuren}
        state={stateWithVestiging}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('administratie@example.org')).toBeInTheDocument();
      expect(
        screen.getByText('Bakkerij De Gouden Korenaar B.V.')
      ).toBeInTheDocument();
    });
  });
});
