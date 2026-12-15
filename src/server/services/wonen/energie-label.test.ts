import { getAuthProfileAndToken } from '../../../testing/utils.ts';
import { apiErrorResult } from '../../../universal/helpers/api.ts';
import * as request from '../../helpers/source-api-request.ts';
import * as brp from '../brp/brp.ts';
import type { Adres } from '../brp/brp-types.ts';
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

  test.each([
    [null, { postcode: '1011AB', huisnummer: '10' }],
    ['A', { postcode: '1011AB', huisnummer: '10', huisnummertoevoeging: 'A' }],
  ])(
    'sends huisnummertoevoeging only when it is not null',
    async (huisnummertoevoeging, expectedParams) => {
      const adres: Adres = {
        straatnaam: null,
        postcode: '1011AB',
        woonplaatsNaam: null,
        landnaam: null,
        huisnummer: '10',
        huisnummertoevoeging,
        huisletter: null,
        begindatumVerblijf: null,
        isBewoner: true,
        isBriefadres: false,
      };

      await forTesting.fetchEnergieLabelForAddress(adres);

      expect(requestData).toHaveBeenCalledWith(
        expect.objectContaining({ params: expectedParams })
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
