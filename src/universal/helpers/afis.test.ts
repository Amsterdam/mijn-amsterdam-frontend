import { describe, expect, it } from 'vitest';

import { EMANDATE_STATUS_ACTIVE, isEmandateActive } from './afis.ts';

describe('isEmandateActive', () => {
  const dateNow = new Date('2026-12-08T12:00:00');

  it('returns false when no end date is provided', () => {
    expect(isEmandateActive(EMANDATE_STATUS_ACTIVE, null, dateNow)).toBe(false);
  });

  it('returns false for an expired end date', () => {
    expect(
      isEmandateActive(EMANDATE_STATUS_ACTIVE, '2026-12-07', dateNow)
    ).toBe(false);
  });

  it('returns true for a future end date', () => {
    expect(
      isEmandateActive(EMANDATE_STATUS_ACTIVE, '2026-12-31', dateNow)
    ).toBe(true);
  });

  it('returns false for an invalid end date', () => {
    expect(
      isEmandateActive(EMANDATE_STATUS_ACTIVE, 'ongeldige-datum', dateNow)
    ).toBe(false);
  });

  it('returns false when status is not active', () => {
    expect(isEmandateActive('0', '9999-12-31', dateNow)).toBe(false);
  });
});
