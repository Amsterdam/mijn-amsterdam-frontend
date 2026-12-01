import { readFileSync } from 'node:fs';

import { jzdVoorzieningActiesConfig } from './jzd-voorzieningen-acties-config.ts';

vi.mock('node:fs', () => ({
  readFileSync: vi.fn(() =>
    [
      'Identificatie\tVoorzieningsoortcode\tLeveringsvorm\tmaActies\tmaCategorie',
      '002816\tAO1\tPGB\tstopzetten\tC-02',
    ].join('\n')
  ),
}));

test('loads the voorzieningen configuration from CSV at module initialization', () => {
  expect(readFileSync).toHaveBeenCalledWith(
    new URL('./data/voorzieningen-acties.csv', import.meta.url),
    'utf8'
  );
  expect(jzdVoorzieningActiesConfig).toEqual([
    {
      productIdentificatie: '002816',
      voorzieningsoortCode: 'AO1',
      leveringsVorm: 'PGB',
      maActies: ['stopzetten'],
      maCategorie: 'C-02',
    },
  ]);
});
