import { getAuthProfileAndToken } from '../../../testing/utils.ts';
import { apiErrorResult } from '../../../universal/helpers/api.ts';
import * as env from '../../helpers/env.ts';
import * as request from '../../helpers/source-api-request.ts';
import * as brp from '../brp/brp.ts';
import type { Adres } from '../brp/brp-types.ts';
import { fetchEnergieLabel, forTesting } from './energie-label.ts';
import type { EnergieLabelSourceData } from './energie-label.types.ts';

const environment = vi.hoisted(() => ({ isProduction: false }));

vi.mock('../../../universal/config/env.ts', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../universal/config/env.ts')>();
  return {
    ...original,
    get IS_PRODUCTION() {
      return environment.isProduction;
    },
  };
});

describe('fetchEnergieLabel', () => {
  const requestData = vi.spyOn(request, 'requestData');
  const fetchBrp = vi.spyOn(brp, 'fetchBrp');
  const getValueFromEnvByKey = vi.spyOn(env, 'getValueFromEnvByKey');

  beforeEach(() => {
    vi.clearAllMocks();
    environment.isProduction = false;
    requestData.mockResolvedValue({ status: 'OK', content: [] });
    fetchBrp.mockResolvedValue(apiErrorResult('BRP unavailable', null));
  });

  it.each([
    ['999991619', '1025rd', '14'],
    ['111111111', '1011AB', '10'],
  ])(
    'uses the configured address for BSN %s',
    async (bsn, postcode, huisnummer) => {
      const authProfileAndToken = getAuthProfileAndToken();
      authProfileAndToken.profile.id = bsn;

      const response = await fetchEnergieLabel(authProfileAndToken);

      expect(response.status).toBe('OK');
      expect(fetchBrp).not.toHaveBeenCalled();
      expect(requestData).toHaveBeenCalledWith(
        expect.objectContaining({
          params: { postcode, huisnummer },
        })
      );
    }
  );

  it('does not override the address in production', async () => {
    environment.isProduction = true;
    const authProfileAndToken = getAuthProfileAndToken();
    authProfileAndToken.profile.id = '999991619';

    const response = await fetchEnergieLabel(authProfileAndToken);

    expect(fetchBrp).toHaveBeenCalledWith(authProfileAndToken);
    expect(response).toEqual(apiErrorResult('BRP unavailable', null));
  });

  it.each([null, '', '1025rd', ':14', '1025rd:', '1025rd:14:extra'])(
    'uses BRP when the override is missing or malformed (%s)',
    async (addressOverride) => {
      getValueFromEnvByKey.mockReturnValueOnce(addressOverride);
      const authProfileAndToken = getAuthProfileAndToken();
      authProfileAndToken.profile.id = '999991619';

      const response = await fetchEnergieLabel(authProfileAndToken);

      expect(fetchBrp).toHaveBeenCalledWith(authProfileAndToken);
      expect(response).toEqual(apiErrorResult('BRP unavailable', null));
    }
  );

  it.each(['999991620'])(
    'does not override unmapped BSN %s and propagates BRP errors',
    async (bsn) => {
      const authProfileAndToken = getAuthProfileAndToken();
      authProfileAndToken.profile.id = bsn;

      const response = await fetchEnergieLabel(authProfileAndToken);

      expect(getValueFromEnvByKey).toHaveReturnedWith(null);
      expect(fetchBrp).toHaveBeenCalledWith(authProfileAndToken);
      expect(response).toEqual(apiErrorResult('BRP unavailable', null));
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
