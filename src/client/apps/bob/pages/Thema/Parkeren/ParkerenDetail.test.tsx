import { render } from '@testing-library/react';
import { generatePath } from 'react-router';

import type { ParkeerVergunningFrontend } from '../../../../../../server/services/parkeren/config-and-types.ts';
import { bffApiHost } from '../../../../../../testing/setup.ts';
import { bffApi } from '../../../../../../testing/utils.ts';
import type { AppState } from '../../../../../../universal/types/App.types.ts';
import { componentCreator } from '../../MockApp.tsx';
import { themaConfig } from './Parkeren-thema-config.ts';
import { ParkerenDetail } from './ParkerenDetail.tsx';

const ID = 'Z-24-2233516';
const ID_WITH_SLASHES = 'Z/24/2233516';

const DOC_API_PATH =
  '/api/v1/services/vergunningen/v2/962cCLy-d6nz4-85Cfyb2CaOKclPxVWCXF9L8T1lYamfgI25euHU1vf5OsA-qeyGYVuukIOquMqEFhww68MWxEW5LjLvu6jwplz4Hgs1LyE';

const GPPbaseVergunning: ParkeerVergunningFrontend = {
  caseType: 'GPP',
  dateDecision: null,
  dateDecisionFormatted: null,
  dateEnd: null,
  dateRequest: '2024-06-05T00:00:00',
  dateRequestFormatted: '05 juni 2024',
  dateStart: null,
  decision: null,
  fetchDocumentsUrl: `${bffApiHost}${DOC_API_PATH}`,
  id: ID,
  key: 'D8DEC5AD3C6F456D954C53DEF791EAA3',
  link: {
    to: `/vergunningen/gpp/${ID}`,
    title: 'Bekijk hoe het met uw aanvraag staat',
  },
  location: 'Ravenstein',
  processed: false,
  title: 'Vergunning 1',
  isVerleend: true,
  identifier: ID_WITH_SLASHES,
  kentekens: 'KO123',
  kentekenNieuw: 'KN123',
  steps: [],
  displayStatus: 'Verleend',
};

function createParkerenState(fields: {
  vergunningen: ParkeerVergunningFrontend[];
}): AppState {
  const parkerenState: AppState['PARKEREN'] = {
    status: 'OK',
    content: {
      url: 'https://parkeervergunningen.amsterdam.nl/',
      isKnown: true,
      vergunningen: fields.vergunningen,
    },
  };

  const appState = {
    PARKEREN: parkerenState,
  } as unknown as AppState;

  return appState;
}

describe('Kenteken tests', () => {
  const createParkerenDetail = componentCreator({
    component: ParkerenDetail,
    routeEntry: generatePath(themaConfig.detailPage.route.path, {
      caseType: 'GPP',
      id: ID,
    }),
    routePath: themaConfig.detailPage.route.path,
  });
  const createEigenParkeerplaatsDetail = componentCreator({
    component: ParkerenDetail,
    routeEntry: generatePath(themaConfig.detailPage.route.path, {
      caseType: 'eigen-parkeerplaats',
      id: ID,
    }),
    routePath: themaConfig.detailPage.route.path,
  });

  const nieuwKentekenLabelName = 'Nieuw kenteken';

  test('Both old and new kentekens are visible', () => {
    bffApi.get(DOC_API_PATH).reply(200, {
      content: [],
      status: 'OK',
    });

    const vergunningen: ParkeerVergunningFrontend[] = [
      {
        ...GPPbaseVergunning,
        kentekens: 'KO123',
        kentekenNieuw: 'KN123',
      },
    ];
    const state = createParkerenState({ vergunningen });
    const ParkerenDetailComponent = createParkerenDetail(state);

    const screen = render(<ParkerenDetailComponent />);
    screen.getByText('Ravenstein');
    expect(
      screen.queryByRole('button', { name: 'Bekijk op de kaart' })
    ).toBeNull();
    screen.getByText('KO123');

    screen.getByText(nieuwKentekenLabelName);
    screen.getByText('KN123');
  });

  test('kentekenNieuw label is not visible when no kentekenNieuw present', () => {
    bffApi.get(DOC_API_PATH).reply(200, {
      content: [],
      status: 'OK',
    });

    const vergunningen: ParkeerVergunningFrontend[] = [
      {
        ...GPPbaseVergunning,
        kentekens: 'KO123',
        kentekenNieuw: null,
      },
    ];
    const state = createParkerenState({ vergunningen });
    const ParkerenDetailComponent = createParkerenDetail(state);

    const screen = render(<ParkerenDetailComponent />);
    expect(screen.queryByText(nieuwKentekenLabelName)).toBeNull();
  });

  test('Eigen parkeerplaats displays the address without a map button', () => {
    bffApi.get(DOC_API_PATH).reply(200, {
      content: [],
      status: 'OK',
    });

    const vergunningen: ParkeerVergunningFrontend[] = [
      {
        ...GPPbaseVergunning,
        caseType: 'Eigen parkeerplaats',
        dateEnd: null,
        dateStart: null,
        locations: [
          {
            street: 'Middenweg',
            houseNumber: '113',
            type: 'Algemene plek',
            fiscalNumber: null,
            url: null,
          },
        ],
        requestTypes: ['Nieuwe aanvraag'],
        vorigeKentekens: null,
      },
    ];
    const state = createParkerenState({ vergunningen });
    const ParkerenDetailComponent = createEigenParkeerplaatsDetail(state);

    const screen = render(<ParkerenDetailComponent />);
    screen.getByText('Middenweg 113');
    expect(
      screen.queryByRole('button', { name: 'Bekijk op de kaart' })
    ).toBeNull();
  });
});
