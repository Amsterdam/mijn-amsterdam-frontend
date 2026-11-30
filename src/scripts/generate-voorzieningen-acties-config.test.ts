import ts from 'typescript';

import {
  parseVoorzieningenCsv,
  renderVoorzieningenConfig,
} from './generate-voorzieningen-acties-config.ts';

const header =
  'Identificatie\tVoorzieningsoortcode\tLeveringsvorm\tmaActies\tmaCategorie';

describe('generate voorzieningen config', () => {
  test('maps columns, preserves identifiers and duplicates, and parses quoted cells', () => {
    const row = '002816\tAO1\tPGB\tstopzetten\t"C-02, extra"';
    const voorzieningen = parseVoorzieningenCsv(
      `\uFEFF${header}\r\n${row}\r\n${row}\r\n`
    );
    const expected = {
      productIdentificatie: '002816',
      voorzieningsoortCode: 'AO1',
      leveringsVorm: 'PGB',
      maActies: ['stopzetten'],
      maCategorie: 'C-02, extra',
    };
    expect(voorzieningen).toEqual([expected, expected]);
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
    ['missing identifier', `${header}\n\tAO1\tPGB\tstopzetten\tC-02`],
  ])('rejects %s with record context', (_description, csv) => {
    expect(() => parseVoorzieningenCsv(csv)).toThrow('Invalid CSV record 1');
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

  test('renders an importable TypeScript array with escaped strings', () => {
    const voorzieningen = parseVoorzieningenCsv(
      `${header}\n123\tAO1\tPGB\tstopzetten\t"C-02\\extra"`
    );
    const source = renderVoorzieningenConfig(voorzieningen);
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    });
    const exports: Record<string, unknown> = {};
    new Function('exports', outputText)(exports);
    expect(exports.example).toEqual(voorzieningen);
  });
});
