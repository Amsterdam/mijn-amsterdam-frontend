import { featureToggle } from '../../config/feature-toggles.ts';
import {
  jzdVoorzieningActiesConfig,
  jzdVoorzieningenActiesCsvData,
} from './data/voorzieningen-acties.ts';
import { parseVoorzieningenCsv } from './jzd-voorzieningen-acties-parser.ts';

const header =
  'Identificatie\tVoorzieningsoortcode\tLeveringsvorm\tmaActies\tmaCategorie';
const strictConfigDataToggle =
  'JZD.voorziening.stopzettenStrictConfigData' as const;

function withStrictConfigDataEnabled<T>(callback: () => T): T {
  const isEnabled = featureToggle[strictConfigDataToggle];
  featureToggle[strictConfigDataToggle] = true;
  try {
    return callback();
  } finally {
    featureToggle[strictConfigDataToggle] = isEnabled;
  }
}

describe('parseVoorzieningenCsv', () => {
  test('it should parse successfully', () => {
    expect(
      parseVoorzieningenCsv(`${header}\n123\tAO1\tPGB\tstopzetten\tC-02`)
    ).toHaveLength(1);
  });

  test('validates every bundled row and preserves empty trailing fields', () => {
    expect(jzdVoorzieningActiesConfig).toHaveLength(
      jzdVoorzieningenActiesCsvData.split('\n').length - 1
    );
    expect(jzdVoorzieningActiesConfig[0]).toEqual({
      productIdentificatie: '112120',
      voorzieningsoortCode: 'GBW',
      leveringsVorm: 'PGB',
      maActies: ['stopzetten'],
      maCategorie: '',
    });
  });

  test('maps columns, preserves identifiers and duplicates, and parses quoted cells', () => {
    const row = '002816\tAO1\tPGB\tstopzetten\t"C-02"';
    const voorzieningen = parseVoorzieningenCsv(
      `\uFEFF${header}\r\n${row}\r\n${row}\r\n`
    );
    const expected = {
      productIdentificatie: '002816',
      voorzieningsoortCode: 'AO1',
      leveringsVorm: 'PGB',
      maActies: ['stopzetten'],
      maCategorie: 'C-02',
    };
    expect(voorzieningen).toEqual([expected, expected]);
  });

  test('rejects #N/B in any column when strict config data is enabled', () => {
    withStrictConfigDataEnabled(() => {
      expect(() =>
        parseVoorzieningenCsv(
          `${header}\tExtra\n123\tAO1\tPGB\tstopzetten\tC-02\t#N/B`
        )
      ).toThrow('Invalid CSV record 1: "#N/B"');
    });
  });

  test('requires maCategorie for maActies when strict config data is enabled', () => {
    withStrictConfigDataEnabled(() => {
      expect(() =>
        parseVoorzieningenCsv(`${header}\n123\tAO1\tPGB\tstopzetten\t`)
      ).toThrow('Invalid CSV record 1: maCategorie is required');
    });
  });

  test('allows empty maActies and maCategorie when strict config data is enabled', () => {
    withStrictConfigDataEnabled(() => {
      expect(
        parseVoorzieningenCsv(`${header}\n123\tAO1\tPGB\t\t`)[0]
      ).toMatchObject({
        productIdentificatie: '123',
        maActies: [],
        maCategorie: '',
      });
    });
  });

  test('matches columns by name and allows empty actions and delivery forms', () => {
    expect(
      parseVoorzieningenCsv(
        'maActies\tmaCategorie\tLeveringsvorm\tVoorzieningsoortcode\tIdentificatie\tUnused\n\tD-06\t\tFIN\t123\tignored'
      )
    ).toEqual([
      {
        productIdentificatie: '123',
        voorzieningsoortCode: 'FIN',
        leveringsVorm: '',
        maActies: [],
        maCategorie: 'D-06',
      },
    ]);
  });

  test.each([
    ['unknown action', `${header}\n123\tAO1\tPGB\tunknown\tC-02`],
    ['invalid delivery form', `${header}\n123\tAO1\tunknown\tstopzetten\tC-02`],
    ['unknown category', `${header}\n123\tAO1\tPGB\tstopzetten\tUNKNOWN`],
    ['missing identifier', `${header}\n\tAO1\tPGB\tstopzetten\tC-02`],
  ])('rejects %s with record context', (_description, csv) => {
    expect(() => parseVoorzieningenCsv(csv)).toThrow('Invalid CSV record 1');
  });

  test('allows an empty category', () => {
    expect(
      parseVoorzieningenCsv(`${header}\n123\tAO1\tPGB\tstopzetten\t`)[0]
        ?.maCategorie
    ).toBe('');
  });

  test.each([
    ['missing column', 'Identificatie\n123'],
    [
      'duplicate column',
      `${header}\tmaActies\n123\tAO1\tPGB\tstopzetten\tC-02\t`,
    ],
    ['empty input', ''],
    ['header only', header],
  ])('rejects %s', (_description, csv) => {
    expect(() => parseVoorzieningenCsv(csv)).toThrow();
  });
});
