import { getAuthProfileAndToken } from '../../../testing/utils.ts';
import {
  apiErrorResult,
  apiSuccessResult,
} from '../../../universal/helpers/api.ts';
import * as energieLabel from './energie-label.ts';
import { fetchWonen } from './wonen.ts';
import * as zwd from './zwd.ts';
import type { VvEDataFrontend } from './zwd.types.ts';

describe('fetchWonen', () => {
  const fetchVVEData = vi.spyOn(zwd, 'fetchVVEData');
  const fetchEnergieLabel = vi.spyOn(energieLabel, 'fetchEnergieLabel');
  const vveData: VvEDataFrontend = {
    name: 'VvE Test',
    bagId: '0363010000801903',
    monumentStatus: 'Geen monument',
    numberOfApartments: 10,
    kvkNummer: '12345678',
    district: 'Centrum',
    buildYear: 2000,
    ligtInBeschermdGebied: 'Nee',
    beschermdStadsdorpsgezicht: 'Nee',
    isPriorityNeighborhood: false,
    cases: [],
  };
  const energieLabelData = {
    energieklasse: 'A',
    geldigTotDatum: '01 januari 2030',
  };
  const vveResponse = apiSuccessResult(vveData);
  const energieLabelResponse = apiSuccessResult(energieLabelData);

  beforeEach(() => {
    vi.clearAllMocks();
    fetchVVEData.mockResolvedValue(vveResponse);
    fetchEnergieLabel.mockResolvedValue(energieLabelResponse);
  });

  it('starts both calls before either completes', async () => {
    const vve = Promise.withResolvers<typeof vveResponse>();
    const label = Promise.withResolvers<typeof energieLabelResponse>();
    fetchVVEData.mockReturnValue(vve.promise);
    fetchEnergieLabel.mockReturnValue(label.promise);
    const authProfileAndToken = getAuthProfileAndToken();

    const response = fetchWonen(authProfileAndToken);

    expect(fetchVVEData).toHaveBeenCalledWith(authProfileAndToken);
    expect(fetchEnergieLabel).toHaveBeenCalledWith(authProfileAndToken);

    label.resolve(energieLabelResponse);
    vve.resolve(vveResponse);

    expect(await response).toEqual({
      status: 'OK',
      content: { vve: vveData, energieLabel: energieLabelData },
    });
  });

  it('combines successful responses', async () => {
    const response = await fetchWonen(getAuthProfileAndToken());

    expect(response).toEqual({
      status: 'OK',
      content: { vve: vveData, energieLabel: energieLabelData },
    });
  });

  it.each(['vve', 'energieLabel'] as const)(
    'preserves the other service data when %s returns ERROR',
    async (failedService) => {
      const error = apiErrorResult('Service unavailable', null, 503);
      if (failedService === 'vve') {
        fetchVVEData.mockResolvedValue(error);
      } else {
        fetchEnergieLabel.mockResolvedValue(error);
      }

      const response = await fetchWonen(getAuthProfileAndToken());

      expect(response).toEqual({
        status: 'OK',
        content: {
          vve: failedService === 'vve' ? null : vveData,
          energieLabel:
            failedService === 'energieLabel' ? null : energieLabelData,
        },
        failedDependencies: { [failedService]: error },
      });
    }
  );

  it('records both failed dependencies when both services return ERROR', async () => {
    const vveError = apiErrorResult('VvE unavailable', null, 503);
    const energieLabelError = apiErrorResult(
      'Energy label unavailable',
      null,
      502
    );
    fetchVVEData.mockResolvedValue(vveError);
    fetchEnergieLabel.mockResolvedValue(energieLabelError);

    const response = await fetchWonen(getAuthProfileAndToken());

    expect(response).toEqual({
      status: 'OK',
      content: { vve: null, energieLabel: null },
      failedDependencies: {
        vve: vveError,
        energieLabel: energieLabelError,
      },
    });
  });
});
