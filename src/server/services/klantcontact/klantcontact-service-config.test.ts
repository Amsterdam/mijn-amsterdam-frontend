import { afterEach, describe, expect, test, vi } from 'vitest';

describe('profieldienstRequestConfig', () => {
  afterEach(() => {
    vi.doUnmock('../../config/azure-appconfiguration.ts');
    vi.doUnmock('../../helpers/env.ts');
    vi.resetModules();
  });

  test('does not read the profiel API URL when communicatievoorkeuren is disabled', async () => {
    vi.resetModules();
    const getFromEnv = vi.fn();
    vi.doMock('../../config/azure-appconfiguration.ts', () => ({
      isEnabled: () => false,
    }));
    vi.doMock('../../helpers/env.ts', () => ({ getFromEnv }));

    const { profieldienstRequestConfig } = await import(
      './klantcontact-service-config.ts'
    );

    expect(getFromEnv).not.toHaveBeenCalledWith('BFF_PROFIEL_API_BASE_URL');
    expect(profieldienstRequestConfig.url).toBeUndefined();
  });
});
