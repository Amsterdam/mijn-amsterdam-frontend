import { remoteApi } from '../../../testing/utils.ts';
import type { ZorgnedAanvraagTransformed } from '../zorgned/zorgned-types.ts';
import type { JzdApiConfig, JzdVoorzieningActiesConfig } from './jzd-types.ts';
import {
  jzdVoorzieningenApiConfig,
  transformStopzettenConfig,
} from './jzd-voorzieningen-api-config.ts';
import {
  fetchMaApiVoorzieningen,
  forTesting,
} from './jzd-voorzieningen-api-service.ts';

vi.mock('./data/voorzieningen-acties.ts', () => ({
  jzdVoorzieningActiesConfig: [
    {
      productIdentificatie: '002816',
      voorzieningsoortCode: 'AO1',
      leveringsVorm: 'PGB',
      maActies: ['stopzetten'],
      maCategorie: 'C-02',
    },
    {
      productIdentificatie: 'TEST-WRA',
      voorzieningsoortCode: 'WRA',
      leveringsVorm: 'ZIN',
      maActies: ['stopzetten'],
      maCategorie: 'C-02',
    },
  ] satisfies JzdVoorzieningActiesConfig[],
}));

describe('jzd-voorzieningen-api-service', () => {
  describe('jzdVoorzieningenApiConfig', () => {
    it('uses the typed voorzieningen data as action rules', () => {
      expect(jzdVoorzieningenApiConfig).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            'include.every': {
              isActueel: true,
              productIdentificatie: '002816',
              productsoortCode: 'AO1',
              leveringsVorm: 'PGB',
            },
            assign: {
              maActies: ['stopzetten'],
              maCategorie: ['C-02'],
              maActieUrls: { stopzetten: expect.any(Function) },
            },
          }),
        ])
      );
    });
  });

  describe('transformStopzettenConfig', () => {
    const voorziening: JzdVoorzieningActiesConfig = {
      productIdentificatie: '2816',
      voorzieningsoortCode: 'AO1',
      leveringsVorm: 'PGB',
      maActies: ['stopzetten', 'stopzetten-tijdelijk'],
      maCategorie: 'C-02',
    };

    it('maps a product to an active-only rule with actions, category and form URL', () => {
      const config = transformStopzettenConfig(voorziening);

      expect(config).toEqual({
        'include.every': {
          isActueel: true,
          productIdentificatie: '2816',
          productsoortCode: 'AO1',
          leveringsVorm: 'PGB',
        },
        'exclude.some': {
          productIdentificatie: expect.arrayContaining(['13W13']),
        },
        assign: {
          maCategorie: ['C-02'],
          maActies: ['stopzetten', 'stopzetten-tijdelijk'],
          maActieUrls: { stopzetten: expect.any(Function) },
        },
      });
    });

    it('does not add a form URL for stopping outside the form', () => {
      const config = transformStopzettenConfig({
        ...voorziening,
        leveringsVorm: '',
        maActies: ['stopzetten-niet-via-formulier'],
      });

      expect(config.assign).toEqual({
        maCategorie: ['C-02'],
        maActies: ['stopzetten-niet-via-formulier'],
      });
      expect(config['include.every']?.leveringsVorm).toBe('');
    });

    it('preserves an empty action list', () => {
      const config = transformStopzettenConfig({
        ...voorziening,
        maActies: [],
      });

      expect(config.assign).toEqual({
        maCategorie: ['C-02'],
        maActies: [],
      });
    });
  });

  describe('isMaApiPropertyConfigMatch', () => {
    const baseVoorziening: ZorgnedAanvraagTransformed = {
      betrokkenen: [],
      datumAanvraag: '2023-01-01',
      datumBeginLevering: null,
      datumBesluit: '2023-01-02',
      datumEindeGeldigheid: null,
      datumEindeLevering: null,
      datumIngangGeldigheid: null,
      datumOpdrachtLevering: null,
      datumToewijzing: null,
      procesAanvraagOmschrijving: null,
      documenten: [],
      id: 'test-id',
      prettyID: 'test-id',
      procesIdentificatie: 'proces-1',
      procesMeldingIdentificatie: null,
      isActueel: true,
      leverancier: null,
      leverancierIdentificatie: null,
      leveringsVorm: 'ZIN',
      leveringsVormUitgeschreven: 'Zorg in natura',
      productsoortCode: 'WRA',
      beschiktProductIdentificatie: null,
      beschikkingNummer: null,
      regelingIdentificatie: null,
      resultaat: 'toegewezen',
      titel: 'Test voorziening',
    };

    it('should return true when all matchers match the voorziening', () => {
      const voorziening = {
        ...baseVoorziening,
        type: 'example',
        status: 'active',
      };

      const actionConfig = {
        'include.every': {
          type: 'example',
          status: 'active',
        },
        assign: {},
      };

      expect(
        forTesting.isMaApiPropertyConfigMatch(voorziening, actionConfig)
      ).toBe(true);
    });

    it('should return false when at least one matcher does not match the voorziening', () => {
      const voorziening = {
        ...baseVoorziening,
        type: 'example',
        status: 'inactive',
      };

      const actionConfig = {
        'include.every': {
          type: 'example',
          status: 'active',
        },
        assign: {},
      };

      expect(
        forTesting.isMaApiPropertyConfigMatch(voorziening, actionConfig)
      ).toBe(false);
    });

    it('should return true if there are no matchers', () => {
      const voorziening = {
        ...baseVoorziening,
        type: 'example',
        status: 'active',
      };

      const actionConfig = {
        'include.every': {},
        assign: {},
      };

      expect(
        forTesting.isMaApiPropertyConfigMatch(voorziening, actionConfig)
      ).toBe(true);
    });

    it('should return false if there are no exclude matchers', () => {
      const voorziening = {
        ...baseVoorziening,
        type: 'example',
        status: 'active',
      };

      const actionConfig = {
        'include.every': {},
        'exclude.some': {},
        assign: {},
      };

      expect(
        forTesting.isMaApiPropertyConfigMatch(
          voorziening,
          actionConfig,
          'exclude.some'
        )
      ).toBe(false);
    });

    it('should return false if there are no exclude matchers that match the voorziening', () => {
      const voorziening = {
        ...baseVoorziening,
        type: 'example',
        status: 'active',
      };

      const actionConfig = {
        'include.every': {},
        'exclude.some': {
          type: 'differentExample',
          status: 'inactive',
        },
        assign: {},
      };

      expect(
        forTesting.isMaApiPropertyConfigMatch(
          voorziening,
          actionConfig,
          'exclude.some'
        )
      ).toBe(false);
    });

    it('should return true when all exclude matchers match the voorziening', () => {
      const voorziening = {
        ...baseVoorziening,
        type: 'example',
        status: 'active',
      };

      const actionConfig = {
        'include.every': {},
        'exclude.some': {
          type: 'example',
          status: 'active',
        },
        assign: {},
      };

      expect(
        forTesting.isMaApiPropertyConfigMatch(
          voorziening,
          actionConfig,
          'exclude.some'
        )
      ).toBe(true);
    });

    it('should include 2 voorzieningen based on productsoortCode and exclude 1 based on productIdentificatie', () => {
      const voorziening1 = {
        productsoortCode: 'WRA',
        productIdentificatie: 'not-excluded-id',
      } as unknown as ZorgnedAanvraagTransformed;

      const voorziening2 = {
        productsoortCode: 'WRA',
        productIdentificatie: 'excluded-id',
      } as unknown as ZorgnedAanvraagTransformed;

      const actionConfig = {
        'include.every': {
          productsoortCode: 'WRA',
        },
        'exclude.some': {
          productIdentificatie: 'excluded-id',
        },
        assign: {},
      };

      expect(
        forTesting.isMaApiPropertyConfigMatch(
          voorziening1,
          actionConfig,
          'include.every'
        )
      ).toBe(true);
      expect(
        forTesting.isMaApiPropertyConfigMatch(
          voorziening1,
          actionConfig,
          'exclude.some'
        )
      ).toBe(false);
      expect(
        forTesting.isMaApiPropertyConfigMatch(
          voorziening2,
          actionConfig,
          'include.every'
        )
      ).toBe(true);
      expect(
        forTesting.isMaApiPropertyConfigMatch(
          voorziening2,
          actionConfig,
          'exclude.some'
        )
      ).toBe(true);
    });

    describe('should exclude (or not) voorziening based on every exclude', () => {
      const voorziening1 = {
        productsoortCode: 'WRA',
        productIdentificatie: 'excluded-id',
        foo: 'bar',
      } as unknown as ZorgnedAanvraagTransformed;

      const actionConfig1 = {
        'include.every': {
          productsoortCode: 'WRA',
        },
        'exclude.every': {
          productIdentificatie: 'excluded-id',
          foo: 'bar',
        },
        assign: {},
      };

      const actionConfig2 = {
        'include.every': {
          productsoortCode: 'WRA',
        },
        'exclude.every': {
          productIdentificatie: 'excluded-id',
          baz: 'qux',
        },
        assign: {},
      };

      test('Should exclude voorziening that matches every property defined in the exclude.every config', () => {
        expect(
          forTesting.isMaApiPropertyConfigMatch(
            voorziening1,
            actionConfig1,
            'exclude.every'
          )
        ).toBe(true);
      });

      test('Should not exclude voorziening that does not match every property defined in the exclude.every config', () => {
        expect(
          forTesting.isMaApiPropertyConfigMatch(
            voorziening1,
            actionConfig2,
            'exclude.every'
          )
        ).toBe(false);
      });

      test('Should exclude voorziening that matches some property defined in the exclude.some config', () => {
        const actionConfig3 = {
          'include.every': {
            productsoortCode: 'WRA',
          },
          'exclude.some': {
            productIdentificatie: 'excluded-id',
            baz: 'qux',
          },
          assign: {},
        };
        expect(
          forTesting.isMaApiPropertyConfigMatch(
            voorziening1,
            actionConfig3,
            'exclude.some'
          )
        ).toBe(true);
      });
    });

    it('should match different configurations based on property values', () => {
      const withLeveringsVorm = {
        ...baseVoorziening,
        productsoortCode: 'ABC',
        leveringsVorm: 'ZIN' as const,
      };
      const actionConfig1 = {
        'include.every': {
          productsoortCode: 'ABC',
          leveringsVorm: 'ZIN',
        },
        assign: {},
      };

      const noLeveringsVorm = {
        ...baseVoorziening,
        productsoortCode: 'ABC',
        leveringsVorm: '' as const,
      };
      const actionConfig2 = {
        'include.every': {
          productsoortCode: 'ABC',
          leveringsVorm: '',
        },
        assign: {},
      };

      expect(
        forTesting.isMaApiPropertyConfigMatch(withLeveringsVorm, actionConfig1)
      ).toBe(true);
      expect(
        forTesting.isMaApiPropertyConfigMatch(noLeveringsVorm, actionConfig1)
      ).toBe(false);
      expect(
        forTesting.isMaApiPropertyConfigMatch(withLeveringsVorm, actionConfig2)
      ).toBe(false);
      expect(
        forTesting.isMaApiPropertyConfigMatch(noLeveringsVorm, actionConfig2)
      ).toBe(true);
    });

    it('should handle function matchers correctly', () => {
      const voorziening = {
        ...baseVoorziening,
        type: 'example',
        status: 'active',
        date: new Date('2023-01-01'),
      };

      const actionConfig: JzdApiConfig<typeof voorziening> = {
        'include.every': {
          type: 'example',
          status: 'active',
          date: (voorziening) => voorziening.date < new Date('2024-01-01'),
        },
        assign: {},
      };

      expect(
        forTesting.isMaApiPropertyConfigMatch(voorziening, actionConfig)
      ).toBe(true);
    });
  });

  describe('addMaApiPropsToVoorziening', () => {
    it('should add properties from matching action configs', () => {
      const voorziening = {
        type: 'example',
        status: 'active',
      } as unknown as ZorgnedAanvraagTransformed;

      const apiPropsConfig = {
        'include.every': {
          type: 'example',
          status: 'active',
        },
        assign: {
          maActies: ['reparatieverzoek'],
          maProductgroep: 'WRA',
        },
      } as JzdApiConfig<ZorgnedAanvraagTransformed>;

      const result = forTesting.addMaApiPropsToVoorziening(
        [apiPropsConfig],
        voorziening
      );

      expect(result).toEqual({
        ...voorziening,
        maActies: ['reparatieverzoek'],
        maProductgroep: 'WRA',
      });
    });

    it('should include / exclude voorzieningen based on multiple configs and their include and exclude matchers', () => {
      const voorziening = {
        type: 'example',
        status: 'active',
      } as unknown as ZorgnedAanvraagTransformed;
      const voorziening2 = {
        type: 'example',
        status: 'active',
        id: 'excluded-id',
      } as unknown as ZorgnedAanvraagTransformed;

      const apiPropsConfig = {
        'include.every': {
          type: 'example',
          status: 'active',
        },
        'exclude.some': {
          id: 'excluded-id',
        },
        assign: {
          maActies: ['stopzetten'],
        },
      } as JzdApiConfig<ZorgnedAanvraagTransformed>;

      const voorzieningTransformed1 = forTesting.addMaApiPropsToVoorziening(
        [apiPropsConfig],
        voorziening
      );

      expect(voorzieningTransformed1).toHaveProperty('maActies', [
        'stopzetten',
      ]);

      const voorzieningTransformed2 = forTesting.addMaApiPropsToVoorziening(
        [apiPropsConfig],
        voorziening2
      );

      expect(voorzieningTransformed2).not.toHaveProperty('maActies');
    });

    it('should merge and deduplicate array properties if they already exist', () => {
      const voorziening = {
        type: 'example',
        status: 'active',
      } as unknown as ZorgnedAanvraagTransformed;

      const apiPropsConfig1 = {
        'include.every': {
          type: 'example',
          status: 'active',
        },
        assign: {
          maActies: ['reparatieverzoek'],
        },
      } as JzdApiConfig<ZorgnedAanvraagTransformed>;

      const apiPropsConfig2 = {
        'include.every': {
          type: 'example',
          status: 'active',
        },
        assign: {
          maActies: ['stopzetten'],
        },
      } as JzdApiConfig<ZorgnedAanvraagTransformed>;

      const result = forTesting.addMaApiPropsToVoorziening(
        [apiPropsConfig1, apiPropsConfig2],
        voorziening
      );

      expect(result).toEqual({
        ...voorziening,
        maActies: ['reparatieverzoek', 'stopzetten'],
      });
    });

    it('should not modify the voorziening if no configs match', () => {
      const voorziening = {
        type: 'example',
        status: 'active',
      } as unknown as ZorgnedAanvraagTransformed;

      const apiPropsConfig: JzdApiConfig<typeof voorziening> = {
        'include.every': {
          type: 'differentExample',
          status: 'inactive',
        },
        assign: {
          maActies: ['reparatieverzoek'],
        },
      } as JzdApiConfig<ZorgnedAanvraagTransformed>;

      const result = forTesting.addMaApiPropsToVoorziening(
        [apiPropsConfig],
        voorziening
      );

      expect(result).toEqual(voorziening);
    });

    it('should not modify the voorziening if assign values are undefined', () => {
      const voorziening = {
        type: 'example',
        status: 'active',
      } as unknown as ZorgnedAanvraagTransformed;

      const apiPropsConfig: JzdApiConfig<typeof voorziening> = {
        'include.every': {
          type: 'example',
          status: 'active',
        },
        assign: {
          maActies: undefined,
          maProductgroep: undefined,
        },
      } as JzdApiConfig<ZorgnedAanvraagTransformed>;

      const result = forTesting.addMaApiPropsToVoorziening(
        [apiPropsConfig],
        voorziening
      );

      expect(result).toEqual(voorziening);
    });

    it('should not mutate the input voorziening', () => {
      const voorziening = {
        type: 'example',
        status: 'active',
        maActies: ['reparatieverzoek'],
      } as unknown as ZorgnedAanvraagTransformed;

      const apiPropsConfig1 = {
        'include.every': {
          type: 'example',
          status: 'active',
        },
        assign: {
          maActies: ['stopzetten'],
        },
      } as JzdApiConfig<ZorgnedAanvraagTransformed>;

      const apiPropsConfig2 = {
        'include.every': {
          type: 'example',
          status: 'active',
        },
        assign: {
          maActies: ['reparatieverzoek'],
        },
      } as JzdApiConfig<ZorgnedAanvraagTransformed>;

      const originalSnapshot = structuredClone(voorziening);

      const r1 = forTesting.addMaApiPropsToVoorziening(
        [apiPropsConfig1, apiPropsConfig2],
        voorziening
      );
      const r1Snapshot = structuredClone(r1);
      const r2 = forTesting.addMaApiPropsToVoorziening(
        [apiPropsConfig1, apiPropsConfig2],
        voorziening
      );

      expect(voorziening).toEqual(originalSnapshot);
      expect(r1).toEqual(r2);
      expect(r2).toEqual(r1Snapshot);
    });
  });

  describe('fetch voorzieningen', () => {
    function getAanvraag(
      productsoortCode: string = 'WRA',
      leveringsvorm: string = 'ZIN',
      identificatie: string | null = null,
      datumEindeGeldigheid: string | null = null
    ) {
      return {
        identificatie: '912837sdfsdf198723',
        datumAanmelding: '2023-04-25',
        datumAanvraag: '2025-11-25',
        beschikking: {
          beschikkingNummer: 300111429,
          datumAfgifte: '2023-05-17',
          beschikteProducten: [
            {
              identificatie: '116841',
              product: {
                productsoortCode,
                identificatie,
              },
              resultaat: 'toegewezen',
              toegewezenProduct: {
                datumIngangGeldigheid: '2023-05-06',
                datumEindeGeldigheid,
                leveringsvorm,
                leverancier: {
                  identificatie: 'LA0994',
                  omschrijving: 'Gebr Koenen B.V.',
                },
                actueel: true,
                toewijzingen: [
                  {
                    leveringen: [
                      {
                        begindatum: '2023-05-06',
                        einddatum: null,
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
        documenten: [],
      };
    }

    function getZorgnedAanvragenResponse(
      aanvragen: ReturnType<typeof getAanvraag>[]
    ) {
      return {
        _embedded: {
          aanvraag: aanvragen,
        },
      };
    }

    describe('fetchMaApiVoorzieningen', () => {
      test('should fetch voorzieningen and add MA API props based on config', async () => {
        remoteApi.post('/zorgned/aanvragen').reply(200);
        remoteApi
          .post('/zorgned/aanvragen')
          .reply(
            200,
            getZorgnedAanvragenResponse([
              getAanvraag('LLV', 'ZIN', 'LLVAVG', null),
            ])
          );

        const response = await fetchMaApiVoorzieningen('123456789', undefined, [
          {
            'include.every': {
              isActueel: true,
              productIdentificatie: ['LLVAVG'],
            },
            assign: {
              maActies: ['stopzetten-tijdelijk'],
              maProductgroep: 'een-naam',
            },
          },
        ]);

        expect(response.content?.[0]).toMatchObject({
          maActies: ['stopzetten-tijdelijk'],
          maProductgroep: 'een-naam',
          leverancier: 'Gebr Koenen B.V.',
          leverancierIdentificatie: 'LA0994',
          leveringsVorm: 'ZIN',
          productsoortCode: 'LLV',
          productIdentificatie: 'LLVAVG',
        });
      });

      test('Does not apply assignments to voorzieningen that do not match the isActueel flag', async () => {
        remoteApi
          .post('/zorgned/aanvragen')
          .reply(
            200,
            getZorgnedAanvragenResponse([
              getAanvraag('WRA', 'ZIN', null, '2023-01-01'),
            ])
          );
        remoteApi.post('/zorgned/aanvragen').reply(200);

        const response = await fetchMaApiVoorzieningen('123456789', undefined, [
          {
            'include.every': {
              leveringsVorm: 'ZIN',
              isActueel: true,
              productsoortCode: ['WRA'],
            },
            assign: {
              maActies: ['reparatieverzoek'],
              maProductgroep: 'een-naam',
            },
          },
        ]);

        expect(response.content?.[0]).not.toMatchObject({
          maActies: ['reparatieverzoek'],
          maProductgroep: 'een-naam',
        });
      });

      test('should filter voorzieningen based on options', async () => {
        remoteApi
          .post('/zorgned/aanvragen')
          .reply(
            200,
            getZorgnedAanvragenResponse([getAanvraag(), getAanvraag('ABC')])
          );
        remoteApi.post('/zorgned/aanvragen').reply(200);

        const response = await fetchMaApiVoorzieningen(
          '123456789',
          {
            maActies: ['reparatieverzoek'],
            maProductgroep: ['een-naam'] as unknown as ['WRA'],
          },
          [
            {
              'include.every': {
                leveringsVorm: 'ZIN',
                isActueel: true,
                productsoortCode: ['WRA'],
                datumEindeLevering: null,
              },
              assign: {
                maActies: ['reparatieverzoek'],
                maProductgroep: 'een-naam',
              },
            },
          ]
        );

        expect(response.content?.length).toBe(1);
        expect(response.content?.[0].productsoortCode).toBe('WRA');
      });

      test('should return empty array if no voorzieningen match the filters', async () => {
        remoteApi
          .post('/zorgned/aanvragen')
          .reply(
            200,
            getZorgnedAanvragenResponse([getAanvraag(), getAanvraag('ABC')])
          );
        remoteApi.post('/zorgned/aanvragen').reply(200);

        const response = await fetchMaApiVoorzieningen(
          '123456789',
          {
            maActies: ['non-existing-action'] as unknown as [
              'reparatieverzoek',
            ],
            maProductgroep: ['non-existing-productgroep'] as unknown as ['WRA'],
          },
          [
            {
              'include.every': {
                leveringsVorm: 'ZIN',
              },
              assign: {
                maActies: ['reparatieverzoek'],
                maProductgroep: 'een-naam',
              },
            },
          ]
        );

        expect(response.content).toEqual([]);
      });

      test('should handle API errors gracefully', async () => {
        remoteApi
          .post('/zorgned/aanvragen')
          .replyWithError('Something went wrong');

        const response = await fetchMaApiVoorzieningen('123456789');

        expect(response.status).toBe('ERROR');
        expect(response.content).toBeNull();
      });
    });

    describe('fetchMaApiVoorzieningById', () => {
      test('should fetch a single voorziening by ID and add MA API props based on config', async () => {
        const aanvraag = getAanvraag('WRA', 'ZIN', 'TEST-WRA');
        remoteApi
          .post('/zorgned/aanvragen')
          .reply(200, getZorgnedAanvragenResponse([aanvraag]));
        remoteApi.post('/zorgned/aanvragen').reply(200);

        const response = await forTesting.fetchMaApiVoorzieningById(
          '123456789',
          '300111429-116841'
        );

        expect(response.content).toMatchObject({
          maActies: ['reparatieverzoek', 'stopzetten'],
          maProductgroep: 'WRA',
          leverancier: 'Gebr Koenen B.V.',
          leverancierIdentificatie: 'LA0994',
          leveringsVorm: 'ZIN',
          productsoortCode: 'WRA',
        });
      });

      test('should return an error if the voorziening with the specified ID is not found', async () => {
        const aanvraag = getAanvraag();
        remoteApi
          .post('/zorgned/aanvragen')
          .reply(200, getZorgnedAanvragenResponse([aanvraag]));
        remoteApi.post('/zorgned/aanvragen').reply(200);

        const response = await forTesting.fetchMaApiVoorzieningById(
          '123456789',
          'non-existing-id'
        );

        expect(response.status).toBe('ERROR');
        expect(response.status === 'ERROR' && response.message).toBe(
          'No voorziening found with id non-existing-id'
        );
        expect(response.status === 'ERROR' && response.code).toBe(404);
      });
    });
  });
});
