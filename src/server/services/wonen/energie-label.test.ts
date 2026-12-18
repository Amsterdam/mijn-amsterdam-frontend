import { getAuthProfileAndToken } from '../../../testing/utils.ts';
import {
  apiErrorResult,
  apiSuccessResult,
} from '../../../universal/helpers/api.ts';
import * as request from '../../helpers/source-api-request.ts';
import * as brp from '../brp/brp.ts';
import type { BrpFrontend } from '../brp/brp-types.ts';
import { fetchEnergieLabel, forTesting } from './energie-label.ts';
import type { EnergieLabelSourceData } from './energie-label.types.ts';

describe('fetchEnergieLabel', () => {
  const requestData = vi.spyOn(request, 'requestData');
  const fetchBrp = vi.spyOn(brp, 'fetchBrp');

  beforeEach(() => {
    vi.clearAllMocks();
    requestData.mockResolvedValue({ status: 'OK', content: [] });
    fetchBrp.mockResolvedValue(apiErrorResult('BRP unavailable', null));
  });

  it.each(['999991619', '111111111', '999991620'])(
    'uses BRP for BSN %s and propagates BRP errors',
    async (bsn) => {
      const authProfileAndToken = getAuthProfileAndToken();
      authProfileAndToken.profile.id = bsn;

      const response = await fetchEnergieLabel(authProfileAndToken);

      expect(fetchBrp).toHaveBeenCalledWith(authProfileAndToken);
      expect(response).toEqual(apiErrorResult('BRP unavailable', null));
      expect(requestData).not.toHaveBeenCalled();
    }
  );

  it.each([true, false])(
    'only queries the energy label for residents (isBewoner: %s)',
    async (isBewoner) => {
      const content = {
        adres: {
          postcode: '1011AB',
          huisnummer: '10',
          huisletter: null,
          huisnummertoevoeging: null,
          isBewoner,
        },
      } as BrpFrontend;
      fetchBrp.mockResolvedValue(apiSuccessResult(content));
      const energyLabelResponse = apiSuccessResult({
        energieklasse: 'A',
        geldigTotDatum: null,
      });
      requestData.mockResolvedValue(energyLabelResponse);

      const response = await fetchEnergieLabel(getAuthProfileAndToken());

      if (isBewoner) {
        expect(requestData).toHaveBeenCalledOnce();
        expect(response).toEqual(energyLabelResponse);
      } else {
        expect(requestData).not.toHaveBeenCalled();
        expect(response).toEqual(apiSuccessResult(null));
      }
    }
  );

  test.each([
    [
      null,
      null,
      { 'huisletter[isnull]': true, 'huisnummertoevoeging[isnull]': true },
    ],
    ['A', null, { huisletter: 'A', 'huisnummertoevoeging[isnull]': true }],
    [null, '1', { 'huisletter[isnull]': true, huisnummertoevoeging: '1' }],
    ['A', '1', { huisletter: 'A', huisnummertoevoeging: '1' }],
    [
      '',
      '',
      { 'huisletter[isnull]': true, 'huisnummertoevoeging[isnull]': true },
    ],
  ])(
    'matches the complete address with huisletter=%j and huisnummertoevoeging=%j',
    async (huisletter, huisnummertoevoeging, expectedSuffixParams) => {
      await forTesting.fetchEnergieLabelForAddress({
        postcode: '1011AB',
        huisnummer: '10',
        huisletter,
        huisnummertoevoeging,
      });

      expect(requestData).toHaveBeenCalledWith(
        expect.objectContaining({
          params: {
            postcode: '1011AB',
            huisnummer: '10',
            ...expectedSuffixParams,
          },
        })
      );
    }
  );
});

describe('transformEnergieLabelDataResponse', () => {
  it('transforms the first energy label fraction correctly', () => {
    const sourceData: EnergieLabelSourceData = {
      _embedded: {
        energielabel: [
          {
            energieklasse: 'A',
            metingGeldigTot: '2030-01-01',
          },
          {
            energieklasse: 'B',
            metingGeldigTot: '2031-01-01',
          },
        ],
      },
    };

    expect(
      forTesting.transformEnergieLabelDataResponse(sourceData)
    ).toStrictEqual({
      energieklasse: 'A',
      geldigTotDatum: '01 januari 2030',
    });
  });
});
