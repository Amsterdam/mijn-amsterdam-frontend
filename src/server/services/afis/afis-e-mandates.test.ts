import Mockdate from 'mockdate';
import nock from 'nock';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { remoteApi } from '../../../testing/utils.ts';
import type {
  AuthProfile,
  AuthProfileAndToken,
} from '../../auth/auth-types.ts';
import type { DataRequestConfig } from '../../config/source-api.ts';
import * as sourceApiRequest from '../../helpers/source-api-request.ts';
import { decryptPayloadAndValidateSessionID } from '../shared/decrypt-route-param.ts';
import * as emandates from './afis-e-mandates.ts';
import {
  EMANDATE_STATUS_SOURCE,
  EMandateCreditorsGemeenteAmsterdam,
} from './afis-e-mandates-config.ts';
import { routes } from './afis-service-config.ts';
import type {
  AfisEMandateCreditor,
  AfisEMandateFrontend,
  AfisEMandateSource,
  AfisEMandatesResponseDataSource,
} from './afis-types.ts';

const authProfile: AuthProfile = {
  sid: 'sid',
  authMethod: 'digid', // Corrected to match the expected literal type
  profileType: 'private',
  id: 'mockId',
};

const creditor = EMandateCreditorsGemeenteAmsterdam[0];
const validSenderIBAN = 'NL35BOOG9343513650';
const validCreditorIBAN = creditor.iban;
const businessPartnerId = '123';

const validPayload = {
  creditorIBAN: creditor?.iban || 'not-valid',
  businessPartnerId,
  senderIBAN: validSenderIBAN,
  senderBIC: 'BANKNL2A',
  senderName: 'John Doe',
  eMandateSignDate: '2025-07-10T00:00:00.000Z',
};

const validEMandateFrontend: AfisEMandateFrontend = {
  id: 'mockId',
  creditorName: 'Test Creditor',
  creditorIBAN: validCreditorIBAN,
  status: '1',
  displayStatus: 'Active',
  senderIBAN: validSenderIBAN,
  senderName: 'John Doe',
  dateValidFrom: '2024-01-01T00:00:00',
  dateValidFromFormatted: '01-01-2024',
  dateValidTo: '9999-12-31T00:00:00',
  dateValidToFormatted: 'Ongoing',
  link: {
    to: '/mock-link',
    title: 'Mock Link',
  },
  eMandateIdSource: null,
  businessPartnerId: '',
  history: [],
};

// Update test data for AfisEMandateCreditor
const validCreditor: AfisEMandateCreditor = {
  refId: '123',
  iban: validCreditorIBAN,
  name: 'Test',
  subId: 'sub123',
};

// Update test data for AfisEMandateSource
const validSourceMandate: AfisEMandateSource = {
  IMandateId: 1,
  LifetimeFrom: '2024-01-01T00:00:00',
  LifetimeTo: '9999-12-31T00:00:00',
  SndIban: validSenderIBAN,
  SndName1: 'John',
  SndName2: 'Doe',
  PayType: 'type1',
  SndType: 'type2',
  RefType: 'type3',
  RecType: 'type4',
  RecId: 'rec123',
  Status: '1',
  RecName1: 'Receiver Name',
  RecPostal: '1234AB',
  RecStreet: 'Main Street',
  RecHouse: '1A',
  RecCountry: 'NL',
  RecCity: 'Amsterdam',
  SndId: 'snd123',
  SndPostal: '5678CD',
  SndCountry: 'NL',
  SndBic: 'BANKNL2A',
  SndHouse: '2B',
  SndCity: 'Rotterdam',
  SndStreet: 'Sender Street',
  SndDebtorId: '123',
  SignDate: '2024-01-01T00:00:00',
  SignCity: 'Amsterdam',
};

describe('afis-e-mandates service (with nock)', () => {
  beforeAll(() => {
    Mockdate.set('2025-07-10');
  });
  afterAll(() => {
    Mockdate.reset();
  });
  beforeEach(() => {
    nock.cleanAll();
  });
  afterEach(() => {
    nock.cleanAll();
    vi.restoreAllMocks();
  });

  describe('createAfisEMandate - Happy scenario', () => {
    it('creates an Emandate and Bankdetails', async () => {
      const requestDataMock = vi.spyOn(sourceApiRequest, 'requestData');

      // Read existing mandates for business partner
      remoteApi.get(/Mandate_readSet/).reply(200, {
        feed: {
          entry: [
            {
              content: {
                '@type': 'application/xml',
                properties: {
                  IMandateId: 1,
                  LifetimeTo: '2024-12-31T00:00:00',
                  SndIban: validSenderIBAN,
                  Status: EMANDATE_STATUS_SOURCE.Actief,
                  SndDebtorId: creditor.refId,
                },
              },
            },
          ],
        },
      });
      // Get the business partner
      remoteApi.get(/A_BusinessPartner/).reply(200, {
        status: 'OK',
        content: null,
      });
      // Get the address
      remoteApi.get(/A_BusinessPartnerAddress/).reply(200, {
        feed: {
          entry: [
            {
              content: {
                '@type': 'application/xml',
                properties: {
                  AddressID: 123123,
                  CityName: 'Amsterdam',
                  Country: 'NL',
                  HouseNumber: 20,
                  HouseNumberSupplementText: '',
                  PostalCode: '1011 BB',
                  Region: '',
                  StreetName: 'Kwakelstrevenkade',
                  StreetPrefixName: '',
                  StreetSuffixName: '',
                },
              },
            },
          ],
        },
      });
      // No bankaccount found
      remoteApi.get(/A_BusinessPartnerBank/).reply(200);
      // Create bankaccount
      remoteApi.post(/A_BusinessPartnerBank/).reply(200);
      // Deactivate other active mandates for creditor
      remoteApi.put(/Mandate_changeSet/).reply(200);
      // Create the mandate
      remoteApi.post(/CreateMandate/).reply(200);

      const result =
        await emandates.createEMandateFromStatusNotificationPayload(
          validPayload
        );

      expect(requestDataMock.mock.calls.map((x) => x[0].url)).toStrictEqual([
        // read existing mandates for business partner
        "http://remote-api-host/afis/RESTAdapter/Mandate/ZGW_FI_MANDATE_SRV_01/Mandate_readSet?$filter=SndId eq '0000000123'",
        // get business partner details
        'http://remote-api-host/afis/RESTAdapter/API/ZAPI_BUSINESS_PARTNER_DET_SRV/A_BusinessPartner',
        // get business partner address
        'http://remote-api-host/afis/RESTAdapter/API/ZAPI_BUSINESS_PARTNER_DET_SRV/A_BusinessPartnerAddress',
        // check if bank account exists
        "http://remote-api-host/afis/RESTAdapter/API/ZAPI_BUSINESS_PARTNER_DET_SRV/A_BusinessPartnerBank?$filter=IBAN eq 'NL35BOOG9343513650' and BusinessPartner eq '0000000123'&$orderBy=BankIdentification desc",
        // create bank account
        'http://remote-api-host/afis/RESTAdapter/BusinessPartner/ZAPI_BUSINESS_PARTNER_DET_SRV/A_BusinessPartnerBank',
        // Deactivate other active mandates for creditor
        "http://remote-api-host/afis/RESTAdapter/ChangeMandate/ZGW_FI_MANDATE_SRV_01/Mandate_changeSet(IMandateId='1')",
        // create mandate
        'http://remote-api-host/afis/RESTAdapter/CreateMandate/ZGW_FI_MANDATE_SRV_01/Mandate_createSet',
      ]);

      const bankCreateData =
        // Third to last call is the create bank account call
        (requestDataMock.mock.calls?.at(-3)?.at(-1) as DataRequestConfig)?.data;

      const emandateCreateData = // Last call is the create mandate call
        (requestDataMock.mock.calls?.at(-1)?.at(-1) as DataRequestConfig)?.data;

      expect(bankCreateData).toStrictEqual({
        BankAccount: '9343513650',
        BankAccountHolderName: 'John Doe',
        BankAccountReferenceText: 'MA EMandaat Afval',
        BankCountryKey: 'NL',
        BankName: 'BOOG',
        BankNumber: 'BOOG',
        BusinessPartner: '0000000123',
        CollectionAuthInd: true,
        IBAN: validSenderIBAN,
        SWIFTCode: 'BANKNL2A',
      });
      expect(emandateCreateData).toStrictEqual({
        LifetimeFrom: '2025-07-10T02:00:00',
        LifetimeTo: '9999-12-31T00:00:00',
        PayType: '',
        RecCity: 'Amsterdam',
        RecCountry: 'NL',
        RecHouse: '1',
        RecId: '',
        RecName1: 'Gemeente Amsterdam',
        RecPostal: '1011 PN',
        RecStreet: 'Amstel',
        RecType: '',
        RefType: '',
        SignCity: 'Amsterdam',
        SignDate: '2025-07-10T00:00:00.000Z',
        SndBic: 'BANKNL2A',
        SndCity: 'Amsterdam',
        SndCountry: 'NL',
        SndDebtorId: 'AFVAL',
        SndHouse: '20',
        SndIban: 'NL35BOOG9343513650',
        SndId: '0000000123',
        SndName1: 'John Doe',
        SndName2: '',
        SndPostal: '1011 BB',
        SndStreet: 'Kwakelstrevenkade',
        SndType: '',
        Status: '',
      });
      expect(result.status).toBe('OK');
    });

    it('does not create an Emandate if it already exists', async () => {
      const requestDataMock = vi.spyOn(sourceApiRequest, 'requestData');

      remoteApi.get(/Mandate_readSet/).reply(200, {
        feed: {
          entry: [
            {
              content: {
                '@type': 'application/xml',
                properties: {
                  LifetimeTo: '9999-12-31T00:00:00',
                  SndIban: validSenderIBAN,
                  Status: EMANDATE_STATUS_SOURCE.Actief,
                  SndDebtorId: creditor.refId,
                },
              },
            },
          ],
        },
      });

      const result =
        await emandates.createEMandateFromStatusNotificationPayload(
          validPayload
        );
      expect(result.status).toBe('OK');
      expect(result.content).toBe('Already exists');
      expect(requestDataMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('createAfisEMandate - Error Scenarios', () => {
    it('throws an error if creditor IBAN is invalid', async () => {
      await expect(
        emandates.createEMandateFromStatusNotificationPayload({
          ...validPayload,
          creditorIBAN: 'invalid',
        })
      ).rejects.toThrow(/Invalid creditor IBAN/);
    });

    it('throws an error if fetching business partner details fails', async () => {
      remoteApi.get(/A_BusinessPartnerAddress/).reply(500);
      remoteApi.get(/A_BusinessPartner/).reply(500);

      await expect(
        emandates.createEMandateFromStatusNotificationPayload(validPayload)
      ).rejects.toThrow(/Error fetching business partner details/);
    });

    it('throws an error if checking bank account existence fails', async () => {
      remoteApi.get(/A_BusinessPartner/).reply(200, {
        status: 'OK',
        content: {
          address: {},
          firstName: 'A',
          lastName: 'B',
          fullName: 'A B',
        },
      });

      remoteApi.get(/A_BusinessPartnerAddress/).reply(200);

      remoteApi.get(/A_BusinessPartnerBank/).reply(500, {
        status: 'ERROR',
        message: expect.stringContaining('fail'),
      });

      await expect(
        emandates.createEMandateFromStatusNotificationPayload(validPayload)
      ).rejects.toThrow(/Error checking if bank account exists/);
    });

    it('throws an error if creating bank account fails', async () => {
      remoteApi.get(/A_BusinessPartner/).reply(200, {
        status: 'OK',
        content: {
          address: {},
          firstName: 'A',
          lastName: 'B',
          fullName: 'A B',
        },
      });

      remoteApi.get(/A_BusinessPartnerAddress/).reply(200);

      remoteApi
        .get(/A_BusinessPartnerBank/)
        .reply(200, { status: 'OK', content: false });

      remoteApi.post(/CreateBankAccount/).reply(500);

      await expect(
        emandates.createEMandateFromStatusNotificationPayload(validPayload)
      ).rejects.toThrow(/Error creating bank account/);
    });

    it('throws an error if creating e-mandate fails', async () => {
      remoteApi.get(/A_BusinessPartner/).reply(200, {
        status: 'OK',
        content: {
          address: {},
          firstName: 'A',
          lastName: 'B',
          fullName: 'A B',
        },
      });

      remoteApi.get(/A_BusinessPartnerAddress/).reply(200);

      remoteApi.get(/A_BusinessPartnerBank/).reply(200, {
        feed: {
          entry: [
            {
              content: {
                '@type': 'application/xml',
                properties: {
                  foo: 'bar',
                },
              },
            },
          ],
        },
      });

      remoteApi
        .post(/CreateMandate/)
        .reply(500, { status: 'ERROR', message: 'fail' });

      await expect(
        emandates.createEMandateFromStatusNotificationPayload(validPayload)
      ).rejects.toThrow(/Error creating e-mandate/);
    });
  });

  describe('fetchAfisEMandates', () => {
    it('fetches mandates successfully', async () => {
      remoteApi.get(/Mandate_readSet/).reply(200, {
        feed: {
          entry: [
            {
              content: {
                properties: {
                  IMandateId: '1',
                  SndDebtorId: creditor.refId,
                  LifetimeFrom: '2024-01-01T00:00:00',
                  LifetimeTo: '9999-12-31T00:00:00',
                  SndIban: validSenderIBAN,
                  SndName1: 'A',
                  SndName2: 'B',
                  Status: '1',
                },
              },
            },
          ],
        },
      });

      const result = await emandates.fetchEMandates(
        { businessPartnerId: '123' },
        authProfile.sid
      );
      expect(result.status).toBe('OK');
      expect(result.content?.length).toBe(
        EMandateCreditorsGemeenteAmsterdam.length
      );

      expect(result.content?.[0].status).toBe('1');
      expect(result.content?.[0].senderIBAN).toBe(validSenderIBAN);
      expect(result.content?.[0].senderName).toBe('A B');

      expect(result.content?.[1].status).toBe('0');
      expect(result.content?.[1].senderIBAN).toBe(null);
      expect(result.content?.[1].senderName).toBe(null);
    });

    it('transforms status to inactive if mandate is not expired but status is other than 1', async () => {
      remoteApi.get(/Mandate_readSet/).reply(200, {
        feed: {
          entry: [
            {
              content: {
                properties: {
                  IMandateId: '1',
                  SndDebtorId: creditor.refId,
                  LifetimeFrom: '2024-01-01T00:00:00',
                  LifetimeTo: '9999-12-31T00:00:00',
                  SndIban: validSenderIBAN,
                  SndName1: 'A',
                  SndName2: 'B',
                  Status: '3',
                },
              },
            },
          ],
        },
      });

      const result = await emandates.fetchEMandates(
        { businessPartnerId: '123' },
        authProfile.sid
      );
      expect(result.status).toBe('OK');
      expect(result.content?.length).toBe(
        EMandateCreditorsGemeenteAmsterdam.length
      );

      expect(result.content?.[0].status).toBe('0');
    });

    it('handles error response from AFIS, still shows available mandates but all inactive, not regarding api data', async () => {
      remoteApi.get(/Mandate_readSet/).reply(500);

      const result = await emandates.fetchEMandates(
        { businessPartnerId: '123' },
        authProfile.sid
      );
      expect(result.status).toBe('OK');
      expect(result.content?.length).toBe(
        EMandateCreditorsGemeenteAmsterdam.length
      );
    });
  });

  describe('fetchEmandateRedirectUrlFromProvider', () => {
    it('returns error if creditor not found', async () => {
      const result =
        await emandates.fetchEmandateSignRequestRedirectUrlFromPaymentProvider({
          ...validPayload,
          creditorIBAN: 'notfound',
        });
      expect(result.status).toBe('ERROR');
    });

    it('returns error if fetching business partner details fails', async () => {
      // Creditor exists, but business partner fetch fails
      remoteApi.get(/A_BusinessPartner/).reply(500);

      const result =
        await emandates.fetchEmandateSignRequestRedirectUrlFromPaymentProvider({
          ...validPayload,
          creditorIBAN: validCreditorIBAN,
        });
      expect(result.status).toBe('ERROR');
      expect(result.status === 'ERROR' && result.message).toBe(
        'Could not get full name or address for business partner 123'
      );
    });

    it('returns error if provider API returns error', async () => {
      remoteApi.get(/A_BusinessPartner/).reply(200);
      remoteApi.get(/A_BusinessPartnerAddress/).reply(200);
      remoteApi.post(/paylinks/).reply(500);

      const result =
        await emandates.fetchEmandateSignRequestRedirectUrlFromPaymentProvider({
          ...validPayload,
          creditorIBAN: validCreditorIBAN,
        });
      expect(result.status).toBe('ERROR');
      expect(result.status === 'ERROR' && result.message).toBe(
        'AxiosError in requestData: Request failed with status code 500'
      );
    });

    it('returns null content if provider returns no paylinkId', async () => {
      remoteApi.get(/A_BusinessPartner/).reply(200);
      remoteApi.get(/A_BusinessPartnerAddress/).reply(200);
      remoteApi.post(/paylinks/).reply(200);

      const result =
        await emandates.fetchEmandateSignRequestRedirectUrlFromPaymentProvider({
          ...validPayload,
          creditorIBAN: validCreditorIBAN,
        });
      expect(result.status).toBe('OK');
      expect(result.content).toBeNull();
    });

    it('returns redirectUrl and statusCheckUrl if provider returns paylinkId and paylink', async () => {
      remoteApi.get(/A_BusinessPartner/).reply(200);
      remoteApi.get(/A_BusinessPartnerAddress/).reply(200);

      remoteApi.post(/paylinks/).reply(200, {
        paylinkId: 'paylinkId123',
        paylink: 'https://pay.example.com',
      });

      const result =
        await emandates.fetchEmandateSignRequestRedirectUrlFromPaymentProvider({
          ...validPayload,
          creditorIBAN: validCreditorIBAN,
        });
      expect(result.content).toMatchObject({
        redirectUrl: 'https://pay.example.com',
      });
    });
  });

  describe('forTesting helpers', () => {
    it('addEmandateApiUrls adds URLs', () => {
      const eMandate: AfisEMandateFrontend = { ...validEMandateFrontend };
      expect(eMandate).not.toHaveProperty('signRequestUrl');

      emandates.forTesting.addEmandateApiUrls(
        authProfile.sid,
        '123',
        eMandate,
        creditor,
        {
          IMandateId: 1,
        } as AfisEMandateSource
      );
      expect(eMandate).toHaveProperty('signRequestUrl');
    });

    it('deactivateEmandate updates status', async () => {
      remoteApi.put(/ChangeMandate/).reply(200);

      const result = await emandates.forTesting.deactivateEmandate({
        IMandateId: '1',
      });

      expect(result.content).toStrictEqual({
        dateValidTo: '2025-07-10',
        dateValidToFormatted: '10 juli 2025',
        displayStatus: 'Niet actief',
        status: '0',
      });
    });

    it('createEMandateProviderPayload generates payload', () => {
      const payload = emandates.forTesting.createEMandateSignRequestPayload(
        { firstName: 'John', lastName: 'Doe', businessPartnerId: '123' },
        {
          iban: validSenderIBAN,
          name: 'Test',
          refId: 'ref',
          subId: 'sub123',
        },
        validPayload
      );

      expect(payload).toStrictEqual({
        batch_name: 'mijnamsterdam-emandates-batch-2025-07-10',
        cid: null,
        company_name: 'Gemeente Amsterdam',
        concerning: 'Automatische incasso Test',
        debtor_number: '123',
        due_date: '2025-07-11',
        last_name: 'Doe',
        payment_modules: ['emandate_recurring'],
        payment_reference: 'ref-123',
        request_id: 'ref-123-2025-07-10T00:00:00.000Z',
        return_url:
          'http://frontend-host/facturen-en-betalen/betaalvoorkeuren/emandate/test?iban=NL35BOOG9343513650',
        variable1: 'NL21RABO0110055004',
        invoices: [
          {
            invoice_amount: 1,
            invoice_date: '2025-07-10',
            invoice_description: 'Automatische incasso Test',
            invoice_due_date: '2025-07-11',
            invoice_number: 'EMandaat-ref-2025-07-10',
          },
        ],
      });
    });

    it('createEMandateProviderPayload returns commercial users to their vestiging', () => {
      const payload = emandates.forTesting.createEMandateSignRequestPayload(
        { firstName: 'John', lastName: 'Doe', businessPartnerId: '123' },
        {
          iban: validSenderIBAN,
          name: 'Test',
          refId: 'ref',
          subId: 'sub123',
        },
        { ...validPayload, vestigingId: '000038509490' }
      );

      // The return url contains the vestigingsnummer, never the debiteurnummer.
      expect(payload.return_url).toBe(
        'http://frontend-host/facturen-en-betalen/vestiging/000038509490/betaalvoorkeuren/emandate/test?iban=NL35BOOG9343513650'
      );
    });

    it('getEMandateSourceByCreditor finds the correct source', () => {
      const sourceMandates = [validSourceMandate];
      const result = emandates.forTesting.getEMandateSourceByCreditor(
        sourceMandates,
        validCreditor
      );
      expect(result).toStrictEqual([validSourceMandate]);
    });

    it('getEMandateSourceByCreditor does not find the correct source', () => {
      const sourceMandates = [validSourceMandate];
      const result = emandates.forTesting.getEMandateSourceByCreditor(
        sourceMandates,
        { ...validCreditor, refId: 'x' }
      );
      expect(result).toStrictEqual([]);
    });

    it('getSignRequestApiUrl generates URL', () => {
      const url = emandates.forTesting.getSignRequestApiUrl(
        authProfile.sid,
        '123',
        validCreditor
      );
      expect(
        url.startsWith(
          'http://bff-api-host/api/v1/services/afis/e-mandates/sign-request-url?payload='
        )
      ).toBe(true);

      expect(
        decryptPayloadAndValidateSessionID(
          new URL(url).searchParams.get('payload')!,
          { profile: authProfile } as AuthProfileAndToken
        )
      ).toStrictEqual({
        content: {
          payload: {
            creditorIBAN: 'NL21RABO0110055004',
            businessPartnerId: '123',
            eMandateSignDate: '2025-07-10T00:00:00.000Z',
          },
          sessionID: 'sid',
        },
        status: 'OK',
      });
    });

    it('getEmandateApiUrl generates URL', () => {
      const url = emandates.forTesting.getEmandateApiUrl(
        routes.protected.AFIS_EMANDATES_UPDATE_LIFETIME,
        authProfile.sid,
        '123',
        validSourceMandate
      );
      expect(
        url.startsWith(
          'http://bff-api-host/api/v1/services/afis/e-mandates/update-lifetime?payload='
        )
      ).toBe(true);

      expect(
        decryptPayloadAndValidateSessionID(
          new URL(url).searchParams.get('payload')!,
          { profile: authProfile } as AuthProfileAndToken
        )
      ).toStrictEqual({
        content: {
          payload: {
            businessPartnerId: '123',
            IMandateId: '1',
          },
          sessionID: 'sid',
        },
        status: 'OK',
      });
    });

    it('transformEMandateSource transforms source', () => {
      const result = emandates.forTesting.transformEMandateSource(
        authProfile.sid,
        '123',
        {
          refId: '123',
          iban: validSenderIBAN,
          name: 'Test',
          subId: '',
        },
        [
          {
            LifetimeFrom: '2024-01-01T00:00:00',
            LifetimeTo: '9999-12-31T00:00:00',
            SndIban: validSenderIBAN,
            SndName1: 'John',
            SndName2: 'Doe',
            Status: '1',
            IMandateId: 22,
          },
        ] as AfisEMandateSource[]
      );
      expect(result).toMatchObject({
        creditorName: 'Test',
        creditorDescription: undefined,
        creditorIBAN: 'NL35BOOG9343513650',
        dateValidFrom: '2024-01-01',
        dateValidFromFormatted: '01 januari 2024',
        dateValidTo: '9999-12-31',
        dateValidToFormatted: 'Doorlopend',
        displayStatus: 'Actief sinds 01 januari 2024',
        id: 'test',
        link: {
          title: 'Test',
          to: '/facturen-en-betalen/betaalvoorkeuren/emandate/test',
        },
        senderIBAN: 'NL35BOOG9343513650',
        senderName: 'John Doe',
        signRequestUrl: expect.stringContaining(
          'http://bff-api-host/api/v1/services/afis/e-mandates/sign-request-url?payload='
        ),
        status: '1',
      });
    });

    it('transformEMandatesResponse returns per-creditor eMandates with history entries', () => {
      const responseData = {
        feed: {
          entry: [
            {
              content: {
                properties: {
                  IMandateId: '1',
                  SndDebtorId: creditor.refId,
                  LifetimeFrom: '2023-01-01T00:00:00',
                  LifetimeTo: '2024-01-01T00:00:00',
                  SndIban: 'OLDIBAN',
                  SndName1: 'Old',
                  SndName2: 'Name',
                  Status: '0',
                },
              },
            },
            {
              content: {
                properties: {
                  IMandateId: '2',
                  SndDebtorId: creditor.refId,
                  LifetimeFrom: '2024-01-01T00:00:00',
                  LifetimeTo: '9999-12-31T00:00:00',
                  SndIban: validSenderIBAN,
                  SndName1: 'John',
                  SndName2: 'Doe',
                  Status: '1',
                },
              },
            },
          ],
        },
      } as unknown as AfisEMandatesResponseDataSource;

      const result = emandates.forTesting.transformEMandatesResponse(
        responseData,
        authProfile.sid,
        businessPartnerId
      );

      expect(result.length).toBe(EMandateCreditorsGemeenteAmsterdam.length);
      const first = result.find((r) => r.creditorName === creditor.name)!;
      expect(first.eMandateIdSource).toBe('2');
      expect(first.history.length).toBe(1);
      expect(first.history[0].eMandateIdSource).toBe('1');
    });

    it('transformEMandatesRedirectUrlResponse transforms response', () => {
      const result = emandates.forTesting.transformEMandatesRedirectUrlResponse(
        { paylink_id: '123', paylink: 'https://example.com' }
      );
      expect(result).toHaveProperty('redirectUrl', 'https://example.com');
    });
  });
});
