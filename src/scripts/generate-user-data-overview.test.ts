import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { ServiceResults } from '../server/services/content-tips/tip-types.ts';
import { apiSuccessResult } from '../universal/helpers/api.ts';
import { forTesting } from './generate-user-data-overview.ts';

describe('createUserDataFile', () => {
  let outputDir: string;
  let outputFile: string;

  beforeEach(() => {
    outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'userdata-export-'));
    outputFile = path.join(outputDir, 'userdata.json');
  });

  afterEach(() => {
    if (fs.existsSync(outputFile)) {
      fs.unlinkSync(outputFile);
    }
    fs.rmdirSync(outputDir);
  });

  test('exports full collected results keyed by username', () => {
    const resultsByUser: Record<string, ServiceResults> = {
      alice: {
        BRP: apiSuccessResult({ persoon: { bsn: 'different-brp-bsn' } }),
        HLI: apiSuccessResult({ regelingen: [{ id: 'regeling-1' }] }),
      },
      bob: {
        BRP: { status: 'ERROR', content: null, message: 'Unavailable' },
      },
    };
    expect(forTesting.createUserDataFile(resultsByUser, outputFile)).toBe(
      outputFile
    );
    expect(JSON.parse(fs.readFileSync(outputFile, 'utf8'))).toStrictEqual(
      resultsByUser
    );
  });

  test('propagates file write failures', () => {
    const missingDirectoryFile = path.join(
      outputDir,
      'missing',
      'userdata.json'
    );
    expect(() =>
      forTesting.createUserDataFile({ alice: {} }, missingDirectoryFile)
    ).toThrow(/ENOENT/);
    expect(fs.existsSync(outputFile)).toBe(false);
  });
});

describe('getAvailableUserThemas', () => {
  function wrap(results: Record<string, unknown>): ServiceResults {
    const entries = Object.entries(results);
    const wrapped = entries.map(([k, v]) => [k, apiSuccessResult(v)]);
    return Object.fromEntries(wrapped);
  }

  test('Available themas', () => {
    const mockServiceResults: ServiceResults = wrap({
      BRP: { persoon: { geboortedatum: '1990-01-01' } },
      HLI: {
        isKnown: true,
        stadspas: null,
        regelingen: [],
        specificaties: [],
      },
    });

    const availableUserThemas =
      forTesting.getAvailableUserThemas(mockServiceResults);
    expect(availableUserThemas).toStrictEqual({
      BRP: 'Mijn gegevens',
      HLI: 'Stadspas en regelingen bij laag inkomen',
    });
  });

  describe('getDigidTestAccountSelectionProps', () => {
    test.each([
      [{ stadspassen: [{ id: 'pas-1' }] }, 'Ja'],
      [{ stadspassen: [] }, 'Nee'],
      [undefined, 'Nee'],
    ])('returns %s for stadspas data', (stadspas, expected) => {
      const serviceResults: ServiceResults = {
        HLI: apiSuccessResult({ stadspas }),
      };

      expect(
        forTesting.getDigidTestAccountSelectionProps(serviceResults)
          .heeftStadspas
      ).toBe(expected);
    });
  });

  describe('formatOverviewUpdateDate', () => {
    test('formats the date as a lowercase English year-month-day', () => {
      expect(
        forTesting.formatOverviewUpdateDate(new Date('2026-11-01T12:00:00Z'))
      ).toBe('2026 nov 01');
    });
  });

  test('Not available themas', () => {
    const mockServiceResults: ServiceResults = wrap({
      A: [],
      B: {},
      C: null,
      D: {
        isKnown: false,
        url: 'https://mock.mo',
      },
      E: {
        a: null,
      },
      F: {
        a: [],
        b: [],
        c: [],
      },
    });
    const availableUserThemas =
      forTesting.getAvailableUserThemas(mockServiceResults);
    expect(availableUserThemas).toStrictEqual({});
  });

  test('HLI, exceptional case', () => {
    const mockServiceResults: ServiceResults = wrap({
      HLI: {
        regelingen: [],
        stadspas: { stadspassen: [], dateExpiryFormatted: '31 juli 2026' },
        specificaties: [],
      },
    });
    const availableUserThemas =
      forTesting.getAvailableUserThemas(mockServiceResults);
    expect(availableUserThemas).toStrictEqual({});
  });
});
