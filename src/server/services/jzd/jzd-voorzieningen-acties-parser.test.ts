import { featureToggle } from '../../config/feature-toggles.ts';
import {
  jzdVoorzieningActiesConfig,
  jzdVoorzieningenActiesCsvData,
} from './data/voorzieningen-acties.ts';
import {
  forTesting,
  parseVoorzieningenCsv,
} from './jzd-voorzieningen-acties-parser.ts';

const header =
  'Identificatie\tVoorzieningsoortcode\tLeveringsvorm\tmaActies\tmaCategorie';
const allowIncompleteConfigData =
  'JZD.voorziening.allowIncompleteConfigData' as const;

function withStrictConfigData<T>(callback: () => T): T {
  const isEnabled = featureToggle[allowIncompleteConfigData];
  featureToggle[allowIncompleteConfigData] = false;
  try {
    return callback();
  } finally {
    featureToggle[allowIncompleteConfigData] = isEnabled;
  }
}

describe('parseTsv', () => {
  test.each([
    [
      'tab-separated fields and LF rows',
      'a\tb\nc\td',
      [
        ['a', 'b'],
        ['c', 'd'],
      ],
    ],
    [
      'CRLF rows and trailing newline',
      'a\tb\r\nc\td\r\n',
      [
        ['a', 'b'],
        ['c', 'd'],
      ],
    ],
    [
      'quoted tabs, newlines, and escaped quotes',
      '"a\tb"\t"say ""hi"""\n"multi\nline"\tvalue',
      [
        ['a\tb', 'say "hi"'],
        ['multi\nline', 'value'],
      ],
    ],
    ['blank rows', '\n a\tb\n\r\n', [[' a', 'b']]],
    [
      'empty fields',
      'a\t\tc\n\tb\t',
      [
        ['a', '', 'c'],
        ['', 'b', ''],
      ],
    ],
  ])('parses %s', (_description, tsv, expected) => {
    expect(forTesting.parseTsv(tsv)).toEqual(expected);
  });

  test('rejects an unclosed quoted field', () => {
    expect(() => forTesting.parseTsv('a\t"b')).toThrow(
      'TSV contains an unclosed quoted field.'
    );
  });
});

describe('parseVoorzieningenCsv', () => {
  test('it should parse successfully', () => {
    expect(
      parseVoorzieningenCsv(`${header}\n123\tAO1\tPGB\tstopzetten\tC-02`)
    ).toHaveLength(1);
  });

  test('validates amount of voorziening acties configs', () => {
    expect(jzdVoorzieningActiesConfig).toHaveLength(
      jzdVoorzieningenActiesCsvData.split('\n').length - 1
    );
  });
  test('maps columns, preserves identifiers, and parses quoted cells', () => {
    const row = '002816\tAO1\tPGB\tstopzetten\t"C-02"';
    const voorzieningen = parseVoorzieningenCsv(
      `\uFEFF${header}\r\n${row}\r\n`
    );
    const expected = {
      productIdentificatie: '002816',
      voorzieningsoortCode: 'AO1',
      leveringsVorm: 'PGB',
      maActies: ['stopzetten'],
      maCategorie: 'C-02',
    };
    expect(voorzieningen).toEqual([expected]);
  });

  test('rejects duplicate rows', () => {
    const row = '123\tAO1\tPGB\tstopzetten\tC-02';

    expect(() => parseVoorzieningenCsv(`${header}\n${row}\n${row}`)).toThrow(
      'Duplicate CSV record 2: matches record 1.'
    );
  });

  test('requires maCategorie for maActies when strict config data is enabled', () => {
    withStrictConfigData(() => {
      expect(() =>
        parseVoorzieningenCsv(`${header}\n123\tAO1\tPGB\tstopzetten\t`)
      ).toThrow(
        'Invalid CSV record 1: maCategorie is required when maActies has a value.'
      );
    });
  });

  test('allows empty maActies and maCategorie when strict config data is enabled', () => {
    withStrictConfigData(() => {
      expect(
        parseVoorzieningenCsv(`${header}\n123\tAO1\tPGB\t\t`)[0]
      ).toMatchObject({
        productIdentificatie: '123',
        maActies: [],
        maCategorie: '',
      });
    });
  });

  test('returns valid items when incomplete config data is disabled', () => {
    withStrictConfigData(() => {
      expect(
        parseVoorzieningenCsv(
          `${header}\n123\tAO1\tPGB\tstopzetten\tC-02\n456\tAO2\t\t\t`
        )
      ).toEqual([
        {
          productIdentificatie: '123',
          voorzieningsoortCode: 'AO1',
          leveringsVorm: 'PGB',
          maActies: ['stopzetten'],
          maCategorie: 'C-02',
        },
        {
          productIdentificatie: '456',
          voorzieningsoortCode: 'AO2',
          leveringsVorm: '',
          maActies: [],
          maCategorie: '',
        },
      ]);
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

  test.each(header.split('\t'))('rejects missing "%s" column', (column) => {
    const csvHeader = header
      .split('\t')
      .filter((headerColumn) => headerColumn !== column)
      .join('\t');

    expect(() =>
      parseVoorzieningenCsv(`${csvHeader}\n123\tAO1\tPGB\tstopzetten\tC-02`)
    ).toThrow(`CSV must contain exactly one "${column}" column.`);
  });

  test.each(header.split('\t'))('rejects duplicate "%s" column', (column) => {
    expect(() =>
      parseVoorzieningenCsv(
        `${header}\t${column}\n123\tAO1\tPGB\tstopzetten\tC-02\tC-02`
      )
    ).toThrow(`CSV must contain exactly one "${column}" column.`);
  });

  test('rejects empty input for missing required header', () => {
    expect(() => parseVoorzieningenCsv('')).toThrow(
      'CSV must contain exactly one "Identificatie" column.'
    );
  });

  test('rejects a header without records', () => {
    expect(() => parseVoorzieningenCsv(header)).toThrow(
      'CSV contains no voorzieningen.'
    );
  });
});
