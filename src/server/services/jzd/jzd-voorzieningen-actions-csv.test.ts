import { readFileSync, writeFileSync } from 'node:fs';

import * as XLSX from 'xlsx';

import type {
  LeveringsVormTransformed,
  ZorgnedAanvraagTransformed,
} from '../zorgned/zorgned-types.ts';
import type { JzdApiConfig, maActie } from './jzd-types.ts';
import { jzdVoorzieningenApiConfig } from './jzd-voorzieningen-api-config.ts';
import { forTesting } from './jzd-voorzieningen-api-service.ts';

const OUTPUT_CSV = true;
const USE_EXTENDED_VERSION = true;
const INCLUDE_STOPZETTEN_TIJDELIJK = true;

const actions = [
  'stopzetten',
  'stopzetten-niet-via-formulier',
] as const satisfies readonly maActie[];

const baseVoorziening: ZorgnedAanvraagTransformed = {
  betrokkenen: [],
  datumAanvraag: '2000-01-01',
  datumBeginLevering: '2000-01-01',
  datumBesluit: '2000-01-01',
  datumEindeGeldigheid: null,
  datumEindeLevering: null,
  datumIngangGeldigheid: '2000-01-01',
  datumOpdrachtLevering: null,
  datumToewijzing: null,
  procesAanvraagOmschrijving: null,
  documenten: [],
  id: 'csv-matrix',
  prettyID: 'csv-matrix',
  procesIdentificatie: 'csv-matrix',
  procesMeldingIdentificatie: null,
  isActueel: true,
  leverancier: null,
  leverancierIdentificatie: null,
  leveringsVorm: 'ZIN',
  productsoortCode: 'WMH',
  productIdentificatie: '01A01',
  beschiktProductIdentificatie: null,
  beschikkingNummer: null,
  regelingIdentificatie: null,
  resultaat: null,
  titel: 'CSV matrix',
};

function parseVoorzieningenInput(input: string) {
  const workbook = XLSX.read(input, { type: 'string', FS: '\t', raw: true });
  const [header, ...rows] = XLSX.utils.sheet_to_json<string[]>(
    workbook.Sheets[workbook.SheetNames[0]],
    { header: 1, defval: '', blankrows: false }
  );

  if (!header) {
    throw new Error('The input must contain a header row.');
  }

  const columns = {
    productIdentificatie: header.findIndex(
      (name) => name.trim().toLowerCase() === 'identificatie'
    ),
    productsoortCode: header.findIndex(
      (name) => name.trim().toLowerCase() === 'voorzieningsoortcode'
    ),
    leveringsVorm: header.findIndex(
      (name) => name.trim().toLowerCase() === 'leveringsvorm'
    ),
  };

  if (Object.values(columns).some((index) => index < 0)) {
    throw new Error(
      'The input requires Identificatie, Voorzieningsoortcode and Leveringsvorm columns.'
    );
  }

  return {
    header,
    columns,
    rows: rows.map((row) => header.map((_, index) => row[index] ?? '')),
  };
}

function evaluateVoorzieningenInput(
  input: string,
  apiConfig: JzdApiConfig[] = jzdVoorzieningenApiConfig,
  includeStopzettenTijdelijk = false,
  expandDeliveryForms = true
) {
  const { header, columns, rows } = parseVoorzieningenInput(input);
  const routeIndex = header.findIndex(
    (name) => name.trim().toLowerCase() === 'route'
  );

  const outputRows = rows.flatMap((row) => {
    let gewenst = '';
    if (row[routeIndex] === 'tripleforms naar zorgned') {
      gewenst = 'stopzetten';
    } else if (row[routeIndex] === 'verwijzen naar zorgverlener') {
      gewenst = 'stopzetten-niet-via-formulier';
    }

    const evaluate = (leveringsVorm: LeveringsVormTransformed) => {
      const result = forTesting.addMaApiPropsToVoorziening(apiConfig, {
        ...baseVoorziening,
        productIdentificatie: row[columns.productIdentificatie] || undefined,
        productsoortCode: row[columns.productsoortCode] || null,
        leveringsVorm,
      });

      return {
        actions: actions.map((action) =>
          result.maActies?.includes(action) ? action : ''
        ),
        hasStopzettenTijdelijk:
          result.maActies?.includes('stopzetten-tijdelijk') ?? false,
        categories: result.maCategorie ?? [],
      };
    };

    const createRows = (
      leveringsVorm: string,
      evaluation: ReturnType<typeof evaluate>,
      gewenstForRow = gewenst,
      categories = evaluation.categories
    ) => {
      const values = [...row];
      values[columns.leveringsVorm] = leveringsVorm;
      const geimplementeerd = evaluation.actions.find(Boolean) ?? '';
      const controleStatus =
        gewenstForRow === geimplementeerd ? 'OK' : 'Afwijking';

      const outputRow = [
        ...values,
        gewenstForRow,
        geimplementeerd,
        controleStatus,
        [...new Set(categories)].join(', '),
      ];

      if (includeStopzettenTijdelijk && evaluation.hasStopzettenTijdelijk) {
        return [
          outputRow,
          [
            ...values,
            '',
            'stopzetten-tijdelijk',
            'Onbekend',
            [...new Set(categories)].join(', '),
          ],
        ];
      }

      return [outputRow];
    };

    const originalLeveringsVorm = row[columns.leveringsVorm];
    const leveringsVorm = originalLeveringsVorm.trim();
    if (!expandDeliveryForms) {
      if (
        leveringsVorm !== '' &&
        leveringsVorm !== 'PGB' &&
        leveringsVorm !== 'ZIN'
      ) {
        throw new Error('Leveringsvorm must be ZIN, PGB or empty.');
      }

      return createRows(originalLeveringsVorm, evaluate(leveringsVorm));
    }

    const emptyEvaluation = evaluate('');
    let evaluatedRows: string[][];

    if (leveringsVorm === '') {
      return [
        ...createRows(originalLeveringsVorm, emptyEvaluation),
        ...createRows('PGB', evaluate('PGB')),
        ...createRows('ZIN', evaluate('ZIN')),
      ];
    }

    if (leveringsVorm === 'ZIN of PGB') {
      const zin = evaluate('ZIN');
      const pgb = evaluate('PGB');
      const categories = [
        ...zin.categories,
        ...pgb.categories,
        ...emptyEvaluation.categories,
      ];

      return [
        ...createRows('PGB', pgb, gewenst, categories),
        ...createRows('ZIN', zin, gewenst, categories),
        ...createRows('', emptyEvaluation, '', categories),
      ];
    }

    if (leveringsVorm === 'ZIN' || leveringsVorm === 'PGB') {
      evaluatedRows = createRows(
        originalLeveringsVorm,
        evaluate(leveringsVorm)
      );

      const otherLeveringsVorm = leveringsVorm === 'ZIN' ? 'PGB' : 'ZIN';
      const otherEvaluation = evaluate(otherLeveringsVorm);

      if (
        otherEvaluation.actions.some(Boolean) ||
        (includeStopzettenTijdelijk && otherEvaluation.hasStopzettenTijdelijk)
      ) {
        evaluatedRows.push(
          ...createRows(otherLeveringsVorm, otherEvaluation, '')
        );
      }
    } else {
      throw new Error('Leveringsvorm must be ZIN, PGB, ZIN of PGB or empty.');
    }

    if (
      emptyEvaluation.actions.some(Boolean) ||
      (includeStopzettenTijdelijk && emptyEvaluation.hasStopzettenTijdelijk)
    ) {
      evaluatedRows.push(...createRows('', emptyEvaluation, ''));
    }

    return evaluatedRows;
  });

  return {
    header: [
      ...header,
      'gewenst',
      'geimplementeerd',
      'controleStatus',
      'maCategorie',
    ],
    rows: outputRows,
  };
}

function toDelimitedText(rows: string[][], delimiter: string): string {
  return rows
    .map((row) =>
      row.map((value) => `"${value.replaceAll('"', '""')}"`).join(delimiter)
    )
    .join('\r\n');
}

const testHeader = [
  'Num',
  'Identificatie',
  'Voorzieningsoortcode',
  'Leveringsvorm',
  'Omschrijving',
];

function evaluateTestRows(rows: string[][], apiConfig?: JzdApiConfig[]) {
  return evaluateVoorzieningenInput(
    toDelimitedText([testHeader, ...rows], '\t'),
    apiConfig
  );
}

function assertDesiredActions(
  output: ReturnType<typeof evaluateVoorzieningenInput>,
  columns: ReturnType<typeof parseVoorzieningenInput>['columns']
) {
  const gewenstIndex = output.header.lastIndexOf('gewenst');
  const geimplementeerdIndex = output.header.lastIndexOf('geimplementeerd');
  const controleStatusIndex = output.header.lastIndexOf('controleStatus');

  for (const row of output.rows) {
    const gewenst = row[gewenstIndex];
    const geimplementeerd = row[geimplementeerdIndex];

    if (gewenst) {
      expect
        .soft(
          geimplementeerd,
          `Row with leveringsform "${row[columns.leveringsVorm]}", productsoortcode "${row[columns.productsoortCode]}", productIdentificatie "${row[columns.productIdentificatie]}" has an incorrect action`
        )
        .toBe(gewenst);
    }

    expect
      .soft(row[controleStatusIndex])
      .toBe(gewenst === geimplementeerd ? 'OK' : 'Afwijking');
  }
}

describe('voorzieningen action CSV', () => {
  test.each([
    ['tripleforms naar zorgned', 'stopzetten'],
    ['verwijzen naar zorgverlener', 'stopzetten-niet-via-formulier'],
    ['andere route', 'stopzetten-niet-via-formulier'],
    ['', ''],
    ['Tripleforms naar zorgned', 'stopzetten-niet-via-formulier'],
  ])('derives gewenst from the exact route value %s', (route, gewenst) => {
    const original = ['355', 'LLVAVG', 'LLV', 'ZIN', 'Vervoer', route];
    const inputHeader = [...testHeader, 'route'];
    const input = toDelimitedText([inputHeader, original], '\t');

    expect(evaluateVoorzieningenInput(input)).toEqual({
      header: [
        ...inputHeader,
        'gewenst',
        'geimplementeerd',
        'controleStatus',
        'maCategorie',
      ],
      rows: [
        [
          ...original,
          gewenst,
          'stopzetten',
          gewenst === 'stopzetten' ? 'OK' : 'Afwijking',
          'A-LLV',
        ],
        [
          '355',
          'LLVAVG',
          'LLV',
          'PGB',
          'Vervoer',
          route,
          '',
          'stopzetten',
          'Afwijking',
          'A-LLV',
        ],
        [
          '355',
          'LLVAVG',
          'LLV',
          '',
          'Vervoer',
          route,
          '',
          'stopzetten',
          'Afwijking',
          'A-LLV',
        ],
      ],
    });
  });

  test('preserves the desired action on split rows and clears it on added empty rows', () => {
    const input = toDelimitedText(
      [
        ['route', ...testHeader],
        [
          'tripleforms naar zorgned',
          '755',
          '01A01',
          'WMH',
          'ZIN of PGB',
          'Hulp',
        ],
      ],
      '\t'
    );
    const { rows } = evaluateVoorzieningenInput(input);

    expect(rows.map((row) => row.slice(-4))).toEqual([
      ['stopzetten', 'stopzetten', 'OK', 'B-WMO, C-01'],
      [
        'stopzetten',
        'stopzetten-niet-via-formulier',
        'Afwijking',
        'B-WMO, C-01',
      ],
      ['', 'stopzetten-niet-via-formulier', 'Afwijking', 'B-WMO, C-01'],
    ]);
    expect(rows.map((row) => row[0])).toEqual([
      'tripleforms naar zorgned',
      'tripleforms naar zorgned',
      'tripleforms naar zorgned',
    ]);
  });

  test('adds applicable delivery-form rows without a desired action', () => {
    const input =
      'Code\tZoeknaam\tRegeling\tIdentificatie\tRoute \tVoorzieningsoortcode\tLeveringsvorm\r\n' +
      '711\t250 extra kilometers AOV\tWMO\t711\ttripleforms naar zorgned\tAOV\tZIN\r\n';

    expect(evaluateVoorzieningenInput(input)).toEqual({
      header: [
        'Code',
        'Zoeknaam',
        'Regeling',
        'Identificatie',
        'Route ',
        'Voorzieningsoortcode',
        'Leveringsvorm',
        'gewenst',
        'geimplementeerd',
        'controleStatus',
        'maCategorie',
      ],
      rows: [
        [
          '711',
          '250 extra kilometers AOV',
          'WMO',
          '711',
          'tripleforms naar zorgned',
          'AOV',
          'ZIN',
          'stopzetten',
          'stopzetten',
          'OK',
          'E-01',
        ],
        [
          '711',
          '250 extra kilometers AOV',
          'WMO',
          '711',
          'tripleforms naar zorgned',
          'AOV',
          'PGB',
          '',
          'stopzetten',
          'Afwijking',
          'E-01',
        ],
        [
          '711',
          '250 extra kilometers AOV',
          'WMO',
          '711',
          'tripleforms naar zorgned',
          'AOV',
          '',
          '',
          'stopzetten',
          'Afwijking',
          'E-01',
        ],
      ],
    });
  });

  test('writes the Deurautomaat CSV with separate PGB, ZIN and empty delivery forms', () => {
    const input =
      'Code\tZoeknaam\tRegeling\tIdentificatie\tRoute \tVoorzieningsoortcode\tLeveringsvorm\r\n' +
      'W18\tDeurautomaat\tWMO\t13W18\ttripleforms naar zorgned\tWRA2\tZIN of PGB\r\n';
    const { header, rows } = evaluateVoorzieningenInput(input);

    expect(toDelimitedText([header, ...rows], ',')).toBe(
      [
        '"Code","Zoeknaam","Regeling","Identificatie","Route ","Voorzieningsoortcode","Leveringsvorm","gewenst","geimplementeerd","controleStatus","maCategorie"',
        '"W18","Deurautomaat","WMO","13W18","tripleforms naar zorgned","WRA2","PGB","stopzetten","stopzetten","OK","D-03, D-04"',
        '"W18","Deurautomaat","WMO","13W18","tripleforms naar zorgned","WRA2","ZIN","stopzetten","stopzetten","OK","D-03, D-04"',
        '"W18","Deurautomaat","WMO","13W18","tripleforms naar zorgned","WRA2","","","","OK","D-03, D-04"',
      ].join('\r\n')
    );
  });

  test('splits combined delivery forms and shares categories across all three rows', () => {
    expect(
      evaluateTestRows([['755', '01A01', 'WMH', 'ZIN of PGB', 'Hulp']])
    ).toEqual({
      header: [
        ...testHeader,
        'gewenst',
        'geimplementeerd',
        'controleStatus',
        'maCategorie',
      ],
      rows: [
        [
          '755',
          '01A01',
          'WMH',
          'PGB',
          'Hulp',
          'stopzetten-niet-via-formulier',
          'stopzetten',
          'Afwijking',
          'B-WMO, C-01',
        ],
        [
          '755',
          '01A01',
          'WMH',
          'ZIN',
          'Hulp',
          'stopzetten-niet-via-formulier',
          'stopzetten-niet-via-formulier',
          'OK',
          'B-WMO, C-01',
        ],
        [
          '755',
          '01A01',
          'WMH',
          '',
          'Hulp',
          '',
          'stopzetten-niet-via-formulier',
          'Afwijking',
          'B-WMO, C-01',
        ],
      ],
    });
  });

  test('splits combined delivery forms even when their actions are identical', () => {
    expect(
      evaluateTestRows([['290', '12H13', 'FIE', 'ZIN of PGB', 'Fiets']]).rows
    ).toEqual([
      [
        '290',
        '12H13',
        'FIE',
        'PGB',
        'Fiets',
        'stopzetten-niet-via-formulier',
        'stopzetten',
        'Afwijking',
        'D-01, D-02',
      ],
      [
        '290',
        '12H13',
        'FIE',
        'ZIN',
        'Fiets',
        'stopzetten-niet-via-formulier',
        'stopzetten',
        'Afwijking',
        'D-01, D-02',
      ],
      ['290', '12H13', 'FIE', '', 'Fiets', '', '', 'OK', 'D-01, D-02'],
    ]);
  });

  test('ignores temporary stopping actions when splitting delivery-form-independent rows', () => {
    expect(
      evaluateTestRows([['355', 'LLVAVG', 'LLV', 'ZIN of PGB', 'Vervoer']]).rows
    ).toEqual([
      [
        '355',
        'LLVAVG',
        'LLV',
        'PGB',
        'Vervoer',
        'stopzetten-niet-via-formulier',
        'stopzetten',
        'Afwijking',
        'A-LLV',
      ],
      [
        '355',
        'LLVAVG',
        'LLV',
        'ZIN',
        'Vervoer',
        'stopzetten-niet-via-formulier',
        'stopzetten',
        'Afwijking',
        'A-LLV',
      ],
      [
        '355',
        'LLVAVG',
        'LLV',
        '',
        'Vervoer',
        '',
        'stopzetten',
        'Afwijking',
        'A-LLV',
      ],
    ]);
  });

  test('ignores temporary actions on split rows and includes an empty row without actions', () => {
    const config: JzdApiConfig[] = [
      {
        'include.every': { leveringsVorm: 'ZIN' },
        assign: { maActies: ['stopzetten'], maCategorie: ['same'] },
      },
      {
        'include.every': { leveringsVorm: 'PGB' },
        assign: {
          maActies: ['stopzetten', 'stopzetten-tijdelijk'],
          maCategorie: ['same'],
        },
      },
    ];

    expect(
      evaluateTestRows([['1', '010', 'AUT', 'ZIN of PGB', 'Auto']], config).rows
    ).toEqual([
      [
        '1',
        '010',
        'AUT',
        'PGB',
        'Auto',
        'stopzetten-niet-via-formulier',
        'stopzetten',
        'Afwijking',
        'same',
      ],
      [
        '1',
        '010',
        'AUT',
        'ZIN',
        'Auto',
        'stopzetten-niet-via-formulier',
        'stopzetten',
        'Afwijking',
        'same',
      ],
      ['1', '010', 'AUT', '', 'Auto', '', '', 'OK', 'same'],
    ]);
  });

  test.each([
    ['ZIN', '010', 'AUT', 'D-01'],
    ['PGB', '08705', 'VVD', 'C-03'],
  ])(
    'evaluates a single %s delivery form without adding an inapplicable empty form',
    (leveringsVorm, productIdentificatie, productsoortCode, category) => {
      expect(
        evaluateTestRows([
          [
            '1',
            productIdentificatie,
            productsoortCode,
            leveringsVorm,
            'Original',
          ],
        ]).rows
      ).toEqual([
        [
          '1',
          productIdentificatie,
          productsoortCode,
          leveringsVorm,
          'Original',
          'stopzetten-niet-via-formulier',
          'stopzetten',
          'Afwijking',
          category,
        ],
      ]);
    }
  );

  test('expands empty delivery forms while evaluating each action separately', () => {
    expect(
      evaluateTestRows([['277', '', 'DBS', '', 'Dagbesteding']]).rows
    ).toEqual([
      [
        '277',
        '',
        'DBS',
        '',
        'Dagbesteding',
        'stopzetten-niet-via-formulier',
        'stopzetten-niet-via-formulier',
        'OK',
        'B-WMO',
      ],
      [
        '277',
        '',
        'DBS',
        'PGB',
        'Dagbesteding',
        'stopzetten-niet-via-formulier',
        'stopzetten',
        'Afwijking',
        'C-02',
      ],
      [
        '277',
        '',
        'DBS',
        'ZIN',
        'Dagbesteding',
        'stopzetten-niet-via-formulier',
        'stopzetten-niet-via-formulier',
        'OK',
        'B-WMO',
      ],
    ]);
  });

  test('splits combined delivery forms without applicable stopping actions', () => {
    expect(
      evaluateTestRows([['1', '', 'unknown', 'ZIN of PGB', 'Original']]).rows
    ).toEqual([
      [
        '1',
        '',
        'unknown',
        'PGB',
        'Original',
        'stopzetten-niet-via-formulier',
        '',
        'Afwijking',
        '',
      ],
      [
        '1',
        '',
        'unknown',
        'ZIN',
        'Original',
        'stopzetten-niet-via-formulier',
        '',
        'Afwijking',
        '',
      ],
      ['1', '', 'unknown', '', 'Original', '', '', 'OK', ''],
    ]);
  });

  test('retains repeated input rows and every original value when expanding', () => {
    const originalRows = [
      ['771', '', 'WRA2', 'ZIN of PGB', 'Eerste'],
      ['776', '', 'WRA2', 'ZIN of PGB', 'Tweede'],
    ];

    expect(evaluateTestRows(originalRows).rows).toEqual(
      originalRows.flatMap((row) =>
        ['PGB', 'ZIN', ''].map((leveringsVorm) => [
          ...row.slice(0, 3),
          leveringsVorm,
          row[4],
          leveringsVorm ? 'stopzetten-niet-via-formulier' : '',
          leveringsVorm ? 'stopzetten' : '',
          leveringsVorm ? 'Afwijking' : 'OK',
          'D-03, D-04',
        ])
      )
    );
  });

  test.each([false, true])(
    'includes separate temporary-action rows only when enabled: %s',
    (includeStopzettenTijdelijk) => {
      const config: JzdApiConfig[] = [
        {
          assign: {
            maActies: ['stopzetten-tijdelijk'],
            maCategorie: ['temporary'],
          },
        },
        {
          'include.every': { leveringsVorm: 'ZIN' },
          assign: { maActies: ['stopzetten'] },
        },
      ];
      const input = toDelimitedText(
        [testHeader, ['1', '010', 'AUT', 'ZIN', 'Auto']],
        '\t'
      );
      const output = evaluateVoorzieningenInput(
        input,
        config,
        includeStopzettenTijdelijk
      );
      const originalRow = [
        '1',
        '010',
        'AUT',
        'ZIN',
        'Auto',
        'stopzetten-niet-via-formulier',
        'stopzetten',
        'Afwijking',
        'temporary',
      ];

      expect(output.rows).toEqual(
        includeStopzettenTijdelijk
          ? [
              originalRow,
              [
                '1',
                '010',
                'AUT',
                'ZIN',
                'Auto',
                '',
                'stopzetten-tijdelijk',
                'Onbekend',
                'temporary',
              ],
              ['1', '010', 'AUT', 'PGB', 'Auto', '', '', 'OK', 'temporary'],
              [
                '1',
                '010',
                'AUT',
                'PGB',
                'Auto',
                '',
                'stopzetten-tijdelijk',
                'Onbekend',
                'temporary',
              ],
              ['1', '010', 'AUT', '', 'Auto', '', '', 'OK', 'temporary'],
              [
                '1',
                '010',
                'AUT',
                '',
                'Auto',
                '',
                'stopzetten-tijdelijk',
                'Onbekend',
                'temporary',
              ],
            ]
          : [originalRow]
      );
    }
  );

  test('does not add empty delivery-form rows for temporary actions alone', () => {
    const config: JzdApiConfig[] = [
      { assign: { maActies: ['stopzetten-tijdelijk'] } },
    ];

    expect(
      evaluateTestRows([['1', '010', 'AUT', 'ZIN', 'Auto']], config).rows
    ).toEqual([
      [
        '1',
        '010',
        'AUT',
        'ZIN',
        'Auto',
        'stopzetten-niet-via-formulier',
        '',
        'Afwijking',
        '',
      ],
    ]);
  });

  test('rejects unsupported delivery forms', () => {
    expect(() =>
      evaluateTestRows([['1', '010', 'AUT', 'invalid', 'Auto']])
    ).toThrow('Leveringsvorm must be ZIN, PGB, ZIN of PGB or empty.');
  });

  test('writes CSV that preserves quoted tabs, newlines and leading zeroes', () => {
    const output = evaluateTestRows([
      ['001', '010', 'AUT', 'ZIN', 'Fiets\t"a,b"\nExtra'],
    ]);
    const csv = toDelimitedText([output.header, ...output.rows], ',');
    const workbook = XLSX.read(csv, { type: 'string', FS: ',', raw: true });

    expect(
      XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
        header: 1,
        defval: '',
      })
    ).toEqual([output.header, ...output.rows]);
  });

  test('parses tab-separated input while preserving original columns and values', () => {
    const input =
      'Num\tIdentificatie\tVoorzieningsoortcode\tLeveringsvorm\tOmschrijving\r\n' +
      '001\t010\tAUT\tZIN\t"Fiets\t""a,b""\nExtra"\r\n' +
      '277\t\tDBS\tZIN of PGB\t\r\n';

    expect(parseVoorzieningenInput(input)).toEqual({
      header: [
        'Num',
        'Identificatie',
        'Voorzieningsoortcode',
        'Leveringsvorm',
        'Omschrijving',
      ],
      columns: {
        productIdentificatie: 1,
        productsoortCode: 2,
        leveringsVorm: 3,
      },
      rows: [
        ['001', '010', 'AUT', 'ZIN', 'Fiets\t"a,b"\nExtra'],
        ['277', '', 'DBS', 'ZIN of PGB', ''],
      ],
    });
  });

  test('parses reordered input columns without losing empty delivery forms', () => {
    const input =
      'Leveringsvorm\tVoorzieningsoortcode\tIdentificatie\tNum\r\n' +
      '\tDBS\t\t277\r\n';

    expect(parseVoorzieningenInput(input)).toMatchObject({
      columns: {
        productIdentificatie: 2,
        productsoortCode: 1,
        leveringsVorm: 0,
      },
      rows: [['', 'DBS', '', '277']],
    });
  });

  test('parses input only when the required columns are present', () => {
    expect(() => parseVoorzieningenInput('Num\tIdentificatie\n1\t010')).toThrow(
      'The input requires Identificatie, Voorzieningsoortcode and Leveringsvorm columns.'
    );
  });

  test.each([
    ['include.every', 'WMH', 'different-id', false],
    ['include.every', 'WMH', '01A01', true],
    ['include.some', 'different-code', '01A01', true],
    ['include.some', 'different-code', 'different-id', false],
    ['exclude.every', 'WMH', 'different-id', true],
    ['exclude.every', 'WMH', '01A01', false],
    ['exclude.some', 'different-code', '01A01', false],
    ['exclude.some', 'different-code', 'different-id', true],
  ] as const)(
    '%s for code %s and identification %s allows stopzetten: %s',
    (matchType, productsoortCode, productIdentificatie, expected) => {
      const config: JzdApiConfig = {
        [matchType]: {
          productsoortCode: ['WMH'],
          productIdentificatie: ['01A01'],
        },
        assign: { maActies: ['stopzetten'] },
      };

      const result = forTesting.addMaApiPropsToVoorziening([config], {
        ...baseVoorziening,
        productsoortCode,
        productIdentificatie,
      });

      expect(result.maActies?.includes('stopzetten') ?? false).toBe(expected);
    }
  );

  test('matches the desired action for every evaluated input row', () => {
    const input = readFileSync(
      new URL('./test-fixtures/jzd-voorzieningen-input.csv', import.meta.url),
      'utf8'
    );
    const original = parseVoorzieningenInput(input);
    const { header, rows } = evaluateVoorzieningenInput(
      input,
      jzdVoorzieningenApiConfig,
      INCLUDE_STOPZETTEN_TIJDELIJK
    );

    expect(original.rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeGreaterThanOrEqual(original.rows.length);
    expect(rows.every((row) => row.length === header.length)).toBe(true);
    expect(header.slice(-4)).toEqual([
      'gewenst',
      'geimplementeerd',
      'controleStatus',
      'maCategorie',
    ]);

    if (!USE_EXTENDED_VERSION && OUTPUT_CSV) {
      const csv = toDelimitedText([header, ...rows], ',');
      writeFileSync('jzd-voorzieningen-actions.csv', `${csv}\r\n`, 'utf8');
    }

    assertDesiredActions({ header, rows }, original.columns);
  });

  test.each([
    ['PGB', 'tripleforms naar zorgned', 'stopzetten', 'C-02'],
    [
      'ZIN',
      'verwijzen naar zorgverlener',
      'stopzetten-niet-via-formulier',
      'B-WMO',
    ],
    [
      '',
      'verwijzen naar zorgverlener',
      'stopzetten-niet-via-formulier',
      'B-WMO',
    ],
  ])(
    'evaluates only delivery form "%s" for the specified input row',
    (leveringsVorm, route, expectedAction, expectedCategory) => {
      const inputHeader = [
        'Code',
        'Zoeknaam',
        'Regeling',
        'Identificatie',
        'Route ',
        'Voorzieningsoortcode',
        'Leveringsvorm',
      ];
      const inputRow = [
        '816',
        'Ao vinger mw SOM',
        'WMO',
        '2816',
        route,
        'AO1',
        leveringsVorm,
      ];
      const output = evaluateVoorzieningenInput(
        toDelimitedText([inputHeader, inputRow], '\t'),
        jzdVoorzieningenApiConfig,
        false,
        false
      );

      expect(output).toEqual({
        header: [
          ...inputHeader,
          'gewenst',
          'geimplementeerd',
          'controleStatus',
          'maCategorie',
        ],
        rows: [
          [...inputRow, expectedAction, expectedAction, 'OK', expectedCategory],
        ],
      });
    }
  );

  if (USE_EXTENDED_VERSION) {
    test('exports only the specified delivery form for each extended input row', () => {
      const input = readFileSync(
        new URL(
          './test-fixtures/jzd-voorzieningen-input-extended-version.csv',
          import.meta.url
        ),
        'utf8'
      );

      const output = evaluateVoorzieningenInput(
        input,
        jzdVoorzieningenApiConfig,
        false,
        false
      );

      const original = parseVoorzieningenInput(input);
      expect(original.rows.length).toBeGreaterThan(0);
      expect(output.header).toEqual([
        ...original.header,
        'gewenst',
        'geimplementeerd',
        'controleStatus',
        'maCategorie',
      ]);
      expect(
        output.rows.map((row) => row.slice(0, original.header.length))
      ).toEqual(original.rows);
      assertDesiredActions(output, original.columns);

      if (OUTPUT_CSV) {
        const csv = toDelimitedText([output.header, ...output.rows], ',');
        writeFileSync('jzd-voorzieningen-actions.csv', `${csv}\r\n`, 'utf8');
      }
    });
  }
});
