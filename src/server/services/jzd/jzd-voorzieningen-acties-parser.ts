import * as XLSX from 'xlsx';
import { z } from 'zod';

import { featureToggle } from '../../config/feature-toggles.ts';
import {
  type JzdVoorzieningActiesConfig,
  MA_ACTIE_VALUES,
  MA_CATEGORIE_VALUES,
} from './jzd-types.ts';

const rowSchema = z.object({
  Identificatie: z.string().min(1),
  Voorzieningsoortcode: z.string().min(1),
  Leveringsvorm: z.enum(['ZIN', 'PGB', '']),
  maActies: z.union([z.enum(MA_ACTIE_VALUES), z.literal('')]),
  maCategorie: z.enum(MA_CATEGORIE_VALUES),
});
const columns = rowSchema.keyof().options;

export function parseVoorzieningenCsv(
  csv: string
): JzdVoorzieningActiesConfig[] {
  const workbook = XLSX.read(csv.replace(/^\uFEFF/, ''), {
    type: 'string',
    raw: true,
    FS: '\t',
  });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const [header, ...rows] = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });
  const headers = header?.map((value) => value.trim()) ?? [];

  for (const column of columns) {
    if (headers.filter((header) => header === column).length !== 1) {
      throw new Error(`CSV must contain exactly one "${column}" column.`);
    }
  }
  if (!rows.length) {
    throw new Error('CSV contains no voorzieningen.');
  }

  return rows.map((row, index) => {
    if (
      !featureToggle['JZD.voorziening.allowIncompleteConfigData'] &&
      row.some((value) => value.includes('#N/B'))
    ) {
      throw new Error(
        `Invalid CSV record ${index + 1}: "#N/B" is not allowed in strict config data.`
      );
    }

    const values = Object.fromEntries(
      columns.map((column) => [
        column,
        (row[headers.indexOf(column)] ?? '').trim(),
      ])
    );
    const result = rowSchema.safeParse(values);
    if (!result.success) {
      throw new Error(
        `Invalid CSV record ${index + 1}: ${result.error.message}`
      );
    }
    const value = result.data;
    if (
      !featureToggle['JZD.voorziening.allowIncompleteConfigData'] &&
      value.maActies !== '' &&
      value.maCategorie === ''
    ) {
      throw new Error(
        `Invalid CSV record ${index + 1}: maCategorie is required when maActies has a value.`
      );
    }

    return {
      productIdentificatie: value.Identificatie,
      voorzieningsoortCode: value.Voorzieningsoortcode,
      leveringsVorm: value.Leveringsvorm,
      maActies: value.maActies === '' ? [] : [value.maActies],
      maCategorie: value.maCategorie,
    };
  });
}
