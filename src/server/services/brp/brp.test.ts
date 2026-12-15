import type { Mock } from 'vitest';
import { describe, expect, it, vi } from 'vitest';

import testPersonenResponse from '../../../mocks-server/fixtures/brp/test-personen.json' with {
  type: 'json',
};
import verblijfplaatsenResponse from '../../../mocks-server/fixtures/brp/verblijfplaatshistorie.json' with {
  type: 'json',
};
import { remoteApi } from '../../../testing/utils.ts';
import * as sourceApi from '../../helpers/source-api-request.ts';
import { fetchAuthTokenHeader } from '../iam-oauth/oauth-token.ts';
import {
  fetchAantalIngeschrevenPersonen,
  fetchBrpByBsn,
  fetchBrpByBsnTransformed,
  fetchBrpVerblijfplaatsHistoryByBsn,
  forTesting,
} from './brp.ts';
import {
  AANTAL_INGESCHREVEN_PERSONEN_NOT_SET,
  ADRES_IN_ONDERZOEK_A,
  ADRES_IN_ONDERZOEK_B,
} from './brp-config.ts';
import {
  DEFAULT_VERBLIJFPLAATSHISTORIE_DATE_FROM,
  DEFAULT_VERBLIJFPLAATSHISTORIE_DATE_TO,
} from './brp-service-config.ts';
import type { PersoonSource } from './brp-types.ts';

const {
  fetchBenkBrpTokenHeader,
  getDatum,
  transformBenkBrpResponse,
  translateBSN,
} = forTesting;

vi.mock('../../helpers/encrypt-decrypt', () => {
  return {
    encryptSessionIdWithRouteIdParam: () => {
      return ['test-encrypted-id'];
    },
  };
});

vi.mock('../iam-oauth/oauth-token', () => ({
  fetchAuthTokenHeader: vi.fn(),
}));

const mocks = vi.hoisted(() => ({
  IS_PRODUCTION: false,
}));

vi.mock('../../../universal/config/env', async (importOriginal) => ({
  ...(await importOriginal()),
  get IS_PRODUCTION() {
    return mocks.IS_PRODUCTION;
  },
}));

describe('brp.ts', () => {
  afterAll(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  describe('fetchBenkBrpTokenHeader', () => {
    it('should call fetchAuthTokenHeader with correct parameters', () => {
      fetchBenkBrpTokenHeader();

      expect(fetchAuthTokenHeader).toHaveBeenCalledWith(
        'IAM_MS_OAUTH',
        {
          sourceApiName: 'BENK_BRP',
          tokenValidityMS: expect.any(Number),
        },
        {
          clientID: 'test-client-id',
          clientSecret: 'test-client-secret',
          tenantID: 'test-tenant',
          scope: 'test-app-id/.default',
        }
      );
    });
  });

  describe('fetchAantalIngeschrevenPersonen', () => {
    beforeEach(() => {
      (fetchAuthTokenHeader as Mock).mockResolvedValueOnce({
        status: 'OK',
        content: 'xxx',
      });
    });
    // {"detail":"Meer dan maximum van 30 zoekresultaten gevonden. Verfijn de zoekopdracht.","type":"https://datatracker.ietf.org/doc/html/rfc7231#section-6.5.1","title":"Teveel zoekresultaten.","status":400,"code":"tooManyResults","instance":"/bevragingen/v1/personen"}
    it('should return >30 when response is 400 - tooManyResults', async () => {
      remoteApi.post(/\/personen/).reply(400, {
        detail:
          'Meer dan maximum van 30 zoekresultaten gevonden. Verfijn de zoekopdracht.',
        type: 'https://datatracker.ietf.org/doc/html/rfc7231#section-6.5.1',
        title: 'Teveel zoekresultaten.',
        status: 400,
        code: 'tooManyResults',
        instance: '/bevragingen/v1/personen',
      });

      const response = await fetchAantalIngeschrevenPersonen(
        'test-session-id',
        'test-bag-id'
      );

      expect(response.content).toBe('Meer dan 30');
    });

    it('should return AANTAL_BEWONERS_NOT_SET when response is null', async () => {
      remoteApi.post(/\/personen/).reply(200, null);

      const response = await fetchAantalIngeschrevenPersonen(
        'test-session-id',
        'test-bag-id'
      );
      expect(response.content).toBe(`${AANTAL_INGESCHREVEN_PERSONEN_NOT_SET}`);
    });

    it('should return AANTAL_BEWONERS_NOT_SET when no personen in response', async () => {
      remoteApi.post(/\/personen/).reply(200, {});

      const response = await fetchAantalIngeschrevenPersonen(
        'test-session-id',
        'test-bag-id'
      );
      expect(response.content).toBe(`${AANTAL_INGESCHREVEN_PERSONEN_NOT_SET}`);
    });

    it('should return null when server error occurs', async () => {
      remoteApi.post(/\/personen/).reply(400, {
        status: 400,
        code: 'someOtherCode',
      });

      const response = await fetchAantalIngeschrevenPersonen(
        'test-session-id',
        'test-bag-id'
      );
      expect(response.content).toBe(null);
    });

    it('should return correct aantal ingeschreven personen from response', async () => {
      const responseData = {
        personen: [
          { naam: { volledigeNaam: 'John Doe' } },
          { naam: { volledigeNaam: 'Jane Smith' } },
        ],
      };
      remoteApi.post(/\/personen/).reply(200, responseData);

      const response = await fetchAantalIngeschrevenPersonen(
        'test-session-id',
        'test-bag-id'
      );
      expect(response.content).toBe('2');
    });

    it('should filter out personen with opschortingBijhouding datum in the past', async () => {
      const pastDate = '2020-01-01';
      const futureDate = '2099-01-01';

      const responseData = {
        personen: [
          {
            naam: { volledigeNaam: 'John Doe' },
            opschortingBijhouding: {
              datum: {
                type: 'Datum',
                datum: pastDate,
                langFormaat: '',
              },
              reden: { code: 'O', omschrijving: 'overlijden' },
            },
          },
          {
            naam: { volledigeNaam: 'Jane Smith' },
            opschortingBijhouding: {
              datum: {
                type: 'Datum',
                datum: futureDate,
                langFormaat: '',
              },
              reden: { code: 'O', omschrijving: 'andere-reden' },
            },
          },
          {
            naam: { volledigeNaam: 'Alice Johnson' },
          },
        ],
      };
      remoteApi.post(/\/personen/).reply(200, responseData);

      const response = await fetchAantalIngeschrevenPersonen(
        'test-session-id',
        'test-bag-id'
      );
      expect(response.content).toBe('2'); // Jane Smith and Alice Johnson
    });
  });

  describe('getDatum', () => {
    it('should return null for undefined datum', () => {
      expect(getDatum(undefined)).toBeNull();
    });

    it('should return formatted date for JaarDatum', () => {
      expect(
        getDatum({
          type: 'JaarDatum',
          jaar: 2023,
          langFormaat: '',
        })
      ).toBe('2023-01-01');
    });

    it('should return formatted date for JaarMaandDatum', () => {
      expect(
        getDatum({
          type: 'JaarMaandDatum',
          jaar: 2023,
          maand: 5,
          langFormaat: '',
        })
      ).toBe('2023-05-01');
    });

    it('should return date for Datum', () => {
      expect(
        getDatum({
          type: 'Datum',
          datum: '2023-05-15',
          langFormaat: '',
        })
      ).toBe('2023-05-15');
    });

    it('should return null for DatumOnbekend', () => {
      expect(
        getDatum({
          type: 'DatumOnbekend',
          langFormaat: '',
          onbekend: true,
        })
      ).toBeNull();
    });
  });

  describe('transformBenkBrpResponse', () => {
    it.each([
      ['999991619', false, '1025rd', '14', null, null],
      ['999991619', true, '1060LW', '2', 'B', '3'],
    ])(
      'applies address overrides for BSN %s only outside production (%s)',
      (bsn, isProduction, postcode, huisnummer, huisletter, toevoeging) => {
        const persoon = {
          burgerservicenummer: bsn,
          verblijfplaats: {
            verblijfadres: {
              korteStraatnaam: 'Cycladenlaan',
              postcode: '1060LW',
              huisnummer: 2,
              huisletter: 'B',
              huisnummertoevoeging: '3',
            },
            functieAdres: { omschrijving: 'woonadres' },
          },
        } as PersoonSource;

        mocks.IS_PRODUCTION = isProduction;
        try {
          const result = transformBenkBrpResponse('xx-aa', persoon);

          expect(result.adres).toMatchObject({
            straatnaam: 'Cycladenlaan',
            postcode,
            huisnummer,
            huisletter,
            huisnummertoevoeging: toevoeging,
            isBewoner: true,
          });
        } finally {
          mocks.IS_PRODUCTION = false;
        }
      }
    );

    it('looks up the address override using the original BSN before translation', () => {
      const persoon = {
        burgerservicenummer: '999991620',
        verblijfplaats: {
          verblijfadres: { postcode: '1060LW', huisnummer: 2 },
        },
      } as PersoonSource;

      const result = transformBenkBrpResponse('xx-aa', persoon, {
        from: '999991619',
        to: '999991620',
      });

      expect(result.adres).toMatchObject({
        postcode: '1025rd',
        huisnummer: '14',
      });
    });

    it('should only expose the BSN in non-production', () => {
      const persoon = {
        naam: { volledigeNaam: 'John Doe' },
        burgerservicenummer: '123456789',
        verblijfplaats: { type: 'VerblijfplaatsOnbekend' },
        gemeenteVanInschrijving: { code: '0363' },
      } as PersoonSource;

      expect(transformBenkBrpResponse('xx-aa', persoon).persoon.bsn).toBe(
        '123456789'
      );

      mocks.IS_PRODUCTION = true;
      try {
        expect(
          transformBenkBrpResponse('xx-aa', persoon).persoon.bsn
        ).toBeNull();
      } finally {
        mocks.IS_PRODUCTION = false;
      }
    });

    it('should transform response data correctly', () => {
      const responseData = {
        personen: [
          {
            naam: { volledigeNaam: 'John Doe' },
            verblijfplaats: { type: 'VerblijfplaatsOnbekend' },
            gemeenteVanInschrijving: { code: '0363' },
          },
        ],
      };

      const result = transformBenkBrpResponse(
        'xx-aa',
        responseData.personen[0] as PersoonSource
      );
      expect(result).toHaveProperty('persoon.opgemaakteNaam', 'John Doe');
      expect(result).toHaveProperty('persoon.vertrokkenOnbekendWaarheen', true);
      expect(result).toHaveProperty('persoon.mokum', true);
    });

    it('should set fetchUrlAantalIngeschrevenPersonen to null and mokum to false if not mokum', () => {
      const persoon = {
        naam: { volledigeNaam: 'John Doe' },
        verblijfplaats: { type: 'VerblijfplaatsOnbekend' },
        gemeenteVanInschrijving: { code: '9999' },
      };

      const result = transformBenkBrpResponse(
        'xx-aa',
        persoon as PersoonSource
      );
      expect(result).toHaveProperty('fetchUrlAantalIngeschrevenPersonen', null);
      expect(result).toHaveProperty('persoon.mokum', false);
    });

    it('should set fetchUrlAantalIngeschrevenPersonen to null and isBewoner to false if functieAdres is briefadres', () => {
      const persoon = {
        naam: { volledigeNaam: 'John Doe' },
        verblijfplaats: {
          type: 'Adres',
          verblijfadres: {
            officieleStraatnaam: 'Cycladenlaan',
            korteStraatnaam: 'Cycladenlaan',
            huisnummer: 2,
            postcode: '1060LW',
            woonplaats: 'Amsterdam',
          },
          functieAdres: {
            omschrijving: 'briefadres',
          },
        },
        gemeenteVanInschrijving: { code: '0363' },
      };

      const result = transformBenkBrpResponse(
        'xx-aa',
        persoon as PersoonSource
      );
      expect(result).toHaveProperty('fetchUrlAantalIngeschrevenPersonen', null);
      expect(result).toHaveProperty('adres.isBewoner', false);
      expect(result).toHaveProperty('adres.isBriefadres', true);
    });

    it('should set fetchUrlAantalIngeschrevenPersonen and isBewoner to true if functieAdres is woonadres', () => {
      const persoon = {
        naam: { volledigeNaam: 'John Doe' },
        verblijfplaats: {
          type: 'Adres',
          verblijfadres: {
            officieleStraatnaam: 'Cycladenlaan',
            korteStraatnaam: 'Cycladenlaan',
            huisnummer: 2,
            postcode: '1060LW',
            woonplaats: 'Amsterdam',
          },
          functieAdres: {
            omschrijving: 'woonadres',
          },
        },
        gemeenteVanInschrijving: { code: '0363' },
      };

      const result = transformBenkBrpResponse(
        'xx-aa',
        persoon as PersoonSource
      );
      expect(result).toHaveProperty('fetchUrlAantalIngeschrevenPersonen', null);
      expect(result).toHaveProperty('adres.isBewoner', true);
      expect(result).toHaveProperty('adres.isBriefadres', false);
    });

    it('should not return overlijdensdatum for ouders and kinderen', () => {
      const persoon = {
        naam: { volledigeNaam: 'John Doe' },
        geboorte: {
          datum: {
            type: 'Datum',
            datum: '1980-01-01',
            langFormaat: '1 januari 1980',
          },
        },
        overlijden: {
          datum: {
            type: 'Datum',
            datum: '2024-06-01',
            langFormaat: '1 juni 2024',
          },
        },
        verblijfplaats: { type: 'VerblijfplaatsOnbekend' },
        gemeenteVanInschrijving: { code: '0363' },
        ouders: [
          {
            naam: { volledigeNaam: 'Parent Doe' },
            geboorte: {
              datum: {
                type: 'Datum',
                datum: '1950-01-01',
                langFormaat: '1 januari 1950',
              },
            },
            overlijden: {
              datum: {
                type: 'Datum',
                datum: '2022-10-10',
                langFormaat: '10 oktober 2022',
              },
            },
          },
        ],
        kinderen: [
          {
            naam: { volledigeNaam: 'Child Doe' },
            geboorte: {
              datum: {
                type: 'Datum',
                datum: '2010-08-08',
                langFormaat: '8 augustus 2010',
              },
            },
            overlijden: {
              datum: {
                type: 'Datum',
                datum: '2023-09-09',
                langFormaat: '9 september 2023',
              },
            },
          },
        ],
      };

      const result = transformBenkBrpResponse(
        'xx-aa',
        persoon as unknown as PersoonSource
      );

      expect(result.persoon).toHaveProperty('overlijdensdatum', '2024-06-01');
      expect(result.ouders[0]).not.toHaveProperty('overlijdensdatum');
      expect(result.ouders[0]).not.toHaveProperty('overlijdensdatumFormatted');
      expect(result.kinderen[0]).not.toHaveProperty('overlijdensdatum');
      expect(result.kinderen[0]).not.toHaveProperty(
        'overlijdensdatumFormatted'
      );
    });
  });

  describe('translateBSN', () => {
    it('should return the same BSN if translations are not set', () => {
      expect(translateBSN('123456789')).toBe('123456789');
    });

    it('should translate BSN if translations are set', () => {
      const envValue = process.env.BFF_BENK_BSN_TRANSLATIONS;
      process.env.BFF_BENK_BSN_TRANSLATIONS =
        '123456789=987654321,111111111=222222222';
      expect(translateBSN('123456789')).toBe('987654321');
      expect(translateBSN('111111111')).toBe('222222222');

      process.env.BFF_BENK_BSN_TRANSLATIONS = envValue;
    });
  });

  describe('getAdresInOnderzoek', () => {
    test('if a person is under investigation', () => {
      const verblijfplaats = {
        verblijfadres: {
          inOnderzoek: {
            datumIngangOnderzoek: {
              type: 'Datum',
              datum: '2000-12-01',
              langFormaat: '01 december 2000',
            },
          },
        },
        datumVan: {
          type: 'Datum',
          datum: '2000-12-02',
          langFormaat: '02 december 2000',
        },
        inOnderzoek: {
          datumIngangOnderzoek: {
            type: 'Datum',
            datum: '2000-12-03',
            langFormaat: '03 december 2000',
          },
        },
      } as PersoonSource['verblijfplaats'];

      expect(forTesting.getAdresInOnderzoek(verblijfplaats)).toMatchObject({
        type: ADRES_IN_ONDERZOEK_A,
        datumIngangOnderzoek: '2000-12-03',
      });

      expect(
        forTesting.getAdresInOnderzoek({
          ...verblijfplaats,
          indicatieVastgesteldVerblijftNietOpAdres: true,
        })
      ).toMatchObject({
        type: ADRES_IN_ONDERZOEK_B,
        datumIngangOnderzoek: '2000-12-03',
      });
    });

    it('if a person is not under investigation', () => {
      expect(
        forTesting.getAdresInOnderzoek({} as PersoonSource['verblijfplaats'])
      ).toBeNull();
    });
  });

  describe('fetchBrpByBsn', () => {
    it('should return response if fetchAuthTokenHeader fails', async () => {
      (fetchAuthTokenHeader as Mock).mockResolvedValue({ status: 'ERROR' });

      const result = await fetchBrpByBsn('test-session-id', ['123456789']);
      expect(result).toEqual({ status: 'ERROR' });
    });

    describe('Should format response data correctly', () => {
      test('Formatting for test BSN 1, with verblijfplaatshistorie', async () => {
        (fetchAuthTokenHeader as Mock).mockResolvedValue({
          content: { Authorization: 'Bearer test-token' },
          status: 'OK',
        });

        const BSN = '999971074';
        const testPersoon = testPersonenResponse.personen.find(
          (p) => p.burgerservicenummer === BSN
        );
        remoteApi.post(/\/personen/).reply(200, { personen: [testPersoon] });
        remoteApi
          .post(/\/verblijfplaatshistorie/)
          .reply(200, verblijfplaatsenResponse);

        const response = await fetchBrpByBsnTransformed('test-session-id', BSN);

        expect(response).toMatchSnapshot();
        expect(response.status).toBe('OK');
        expect(response.content?.persoon.bsn).toBe(BSN);
      });

      test('Formatting for test BSN 2, with verblijfplaatshistorie returning an error', async () => {
        (fetchAuthTokenHeader as Mock).mockResolvedValue({
          content: { Authorization: 'Bearer test-token' },
          status: 'OK',
        });

        const BSN = '999990810';
        const testPersoon = testPersonenResponse.personen.find(
          (p) => p.burgerservicenummer === BSN
        );
        remoteApi.post(/\/personen/).reply(200, { personen: [testPersoon] });
        remoteApi
          .post(/\/verblijfplaatshistorie/)
          .reply(500, 'Internal Server Error');

        const response = await fetchBrpByBsnTransformed('test-session-id', BSN);

        expect(response).toMatchObject({
          failedDependencies: {
            adresHistorisch: {
              code: 500,
              content: null,
              message: expect.stringContaining('AxiosError in requestData'),
              status: 'ERROR',
            },
          },
          status: 'OK',
        });
        expect(response.status).toBe('OK');
        expect(response.content?.persoon.bsn).toBe(BSN);
      });
    });
  });

  describe('fetchBrpVerblijfplaatsHistoryByBsn', () => {
    const BSN = '999990810';
    const SID = 'xx-yy-zz';
    const requestSpy = vi.spyOn(sourceApi, 'requestData');

    beforeEach(() => {
      requestSpy.mockClear();
    });

    test('Uses passed dateFrom and dateTo', async () => {
      (fetchAuthTokenHeader as Mock).mockResolvedValue({
        content: { Authorization: 'Bearer test-token' },
        status: 'OK',
      });
      remoteApi.post(/benk_brp/).reply(200);

      await fetchBrpVerblijfplaatsHistoryByBsn(
        SID,
        BSN,
        '2020-01-01',
        '2021-01-01'
      );
      expect(requestSpy.mock.calls[0][0].data).toStrictEqual({
        burgerservicenummer: BSN,
        datumTot: '2021-01-01',
        datumVan: '2020-01-01',
        type: 'RaadpleegMetPeriode',
      });
    });

    test('Subtracts 1 year from dateFrom if dateFrom and dateTo are the same', async () => {
      (fetchAuthTokenHeader as Mock).mockResolvedValue({
        content: { Authorization: 'Bearer test-token' },
        status: 'OK',
      });
      remoteApi.post(/benk_brp/).reply(200);

      await fetchBrpVerblijfplaatsHistoryByBsn(
        SID,
        BSN,
        '2021-01-01',
        '2021-01-01'
      );
      expect(requestSpy.mock.calls[0][0].data).toStrictEqual({
        burgerservicenummer: '999990810',
        datumTot: '2021-01-01',
        datumVan: '2020-01-01',
        type: 'RaadpleegMetPeriode',
      });
    });

    test('Uses default dateFrom and dateTo if omitted', async () => {
      (fetchAuthTokenHeader as Mock).mockResolvedValue({
        content: { Authorization: 'Bearer test-token' },
        status: 'OK',
      });
      remoteApi.post(/benk_brp/).reply(200);

      await fetchBrpVerblijfplaatsHistoryByBsn(SID, BSN);
      expect(requestSpy.mock.calls[0][0].data).toStrictEqual({
        burgerservicenummer: '999990810',
        datumTot: DEFAULT_VERBLIJFPLAATSHISTORIE_DATE_TO,
        datumVan: DEFAULT_VERBLIJFPLAATSHISTORIE_DATE_FROM,
        type: 'RaadpleegMetPeriode',
      });
    });
  });
});
