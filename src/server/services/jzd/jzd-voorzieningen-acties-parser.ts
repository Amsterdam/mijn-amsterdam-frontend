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

function parseTsv(tsv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < tsv.length; index++) {
    const character = tsv[index];

    if (inQuotes) {
      if (character === '"') {
        if (tsv[index + 1] === '"') {
          field += '"';
          index++;
        } else {
          inQuotes = false;
        }
      } else if (character !== undefined) {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.trim() === '') {
      field = '';
      inQuotes = true;
    } else if (character === '\t') {
      row.push(field);
      field = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && tsv[index + 1] === '\n') {
        index++;
      }
      row.push(field);
      if (row.some((value) => value !== '')) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else if (character !== undefined) {
      field += character;
    }
  }

  if (inQuotes) {
    throw new Error('TSV contains an unclosed quoted field.');
  }

  row.push(field);
  if (row.some((value) => value !== '')) {
    rows.push(row);
  }

  return rows;
}

export function parseVoorzieningenCsv(
  csv: string
): JzdVoorzieningActiesConfig[] {
  const [header, ...rows] = parseTsv(csv.replace(/^\uFEFF/, ''));
  const headers = header?.map((value) => value.trim()) ?? [];

  for (const column of columns) {
    if (headers.filter((header) => header === column).length !== 1) {
      throw new Error(`CSV must contain exactly one "${column}" column.`);
    }
  }
  if (!rows.length) {
    throw new Error('CSV contains no voorzieningen.');
  }

  const seenRecords = new Map<string, number>();

  return rows.map((row, index) => {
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

    const record = JSON.stringify(columns.map((column) => value[column]));
    const firstOccurrence = seenRecords.get(record);
    if (firstOccurrence !== undefined) {
      throw new Error(
        `Duplicate CSV record ${index + 1}: matches record ${firstOccurrence}.`
      );
    }
    seenRecords.set(record, index + 1);

    return {
      productIdentificatie: value.Identificatie,
      voorzieningsoortCode: value.Voorzieningsoortcode,
      leveringsVorm: value.Leveringsvorm,
      maActies: value.maActies === '' ? [] : [value.maActies],
      maCategorie: value.maCategorie,
    };
  });
}

export const forTesting = {
  parseTsv,
};
