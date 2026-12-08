import { describe, expect, it } from 'vitest';

import type { ServiceAlertsOverview } from '../../../../../server/services/service-alerts/service-alerts.types.ts';
import { getServiceAlertFormInitialValues } from './ServiceAlertForm.hooks.ts';

describe('getServiceAlertFormInitialValues', () => {
  it('converts an existing HTML body to plain text', () => {
    const serviceAlert: ServiceAlertsOverview[number] = {
      id: 'service-alert-id',
      title: 'Storing',
      body: '<p>Er is een <strong>storing</strong>.</p>',
      type: 'info',
      displayLocation: 'notification',
      themaId: null,
      createdByEmail: 'admin@example.com',
      updatedByEmail: 'admin@example.com',
      links: [],
      dateStart: '2026-01-01T10:00:00.000Z',
      dateEnd: '2026-01-01T12:00:00.000Z',
      dateUpdated: '2026-01-01T09:00:00.000Z',
      dateCreated: '2026-01-01T09:00:00.000Z',
    };

    expect(getServiceAlertFormInitialValues(serviceAlert).body).toBe(
      'Er is een storing.'
    );
  });
});
