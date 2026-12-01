import { readFileSync } from 'node:fs';

import { parseVoorzieningenCsv } from './jzd-voorzieningen-acties-parser.ts';

export const jzdVoorzieningActiesConfig = parseVoorzieningenCsv(
  readFileSync(
    new URL('./data/voorzieningen-acties.csv', import.meta.url),
    'utf8'
  )
);
