import { describe, expect, it } from 'vitest';

import type { ServiceAlertsOverview } from '../../../../../server/services/service-alerts/service-alerts.types.ts';
import { myThemasMenuItems } from '../../../bob/config/thema.ts';
import {
  getServiceAlertDisplayLocationLabel,
  getServiceAlertGroups,
  getServiceAlertPreviewPeriod,
  getServiceAlertTypeLabel,
} from './ServiceAlerts.helpers.ts';

describe('getServiceAlertPreviewPeriod', () => {
  it('formats the display period', () => {
    expect(
      getServiceAlertPreviewPeriod(
        {
          start: new Date(2024, 1, 12),
          end: new Date(2024, 1, 14),
        },
        '12:22',
        '13:22'
      )
    ).toBe(
      'Getoond van maandag 12 februari 2024 om 12:22 uur tot woensdag 14 februari 2024 om 13:22 uur.'
    );
  });

  it('formats a period within the same day', () => {
    expect(
      getServiceAlertPreviewPeriod(
        {
          start: new Date(2024, 1, 12),
          end: new Date(2024, 1, 12),
        },
        '12:22',
        '13:22'
      )
    ).toBe('Getoond op maandag 12 februari 2024 van 12:22 tot 13:22 uur.');
  });

  it('uses the start date as end date when no end date is selected', () => {
    expect(
      getServiceAlertPreviewPeriod(
        { start: new Date(2024, 1, 12), end: null },
        '12:22',
        '13:22'
      )
    ).toBe('Getoond op maandag 12 februari 2024 van 12:22 tot 13:22 uur.');
  });

  it('returns null without a start date', () => {
    expect(
      getServiceAlertPreviewPeriod({ start: null, end: null }, '12:22', '13:22')
    ).toBeNull();
  });
});

const now = new Date('2026-11-11T12:00:00.000Z');

function createServiceAlert(
  id: string,
  dateStart: string,
  dateEnd: string
): ServiceAlertsOverview[number] {
  return {
    id,
    title: id,
    body: '',
    type: 'info',
    displayLocation: 'theme',
    themaId: 'test',
    createdByEmail: 'maker@example.com',
    updatedByEmail: 'maker@example.com',
    links: [],
    dateStart,
    dateEnd,
    dateUpdated: dateStart,
    dateCreated: dateStart,
  };
}

describe('getServiceAlertGroups', () => {
  it('groups alerts as active, upcoming, or past based on their date range', () => {
    const overview = [
      createServiceAlert(
        'active',
        '2026-11-11T11:00:00.000Z',
        '2026-11-11T13:00:00.000Z'
      ),
      createServiceAlert(
        'upcoming',
        '2026-11-11T13:00:00.000Z',
        '2026-11-11T14:00:00.000Z'
      ),
      createServiceAlert(
        'past',
        '2026-11-11T10:00:00.000Z',
        '2026-11-11T11:00:00.000Z'
      ),
    ];

    expect(getServiceAlertGroups(overview, now)).toEqual({
      active: [overview[0]],
      upcoming: [overview[1]],
      past: [overview[2]],
    });
  });

  describe('getServiceAlertTypeLabel', () => {
    it.each([
      ['info', 'Informatie'],
      ['warning', 'Waarschuwing'],
      ['error', 'Storing'],
    ] as const)('translates %s to %s', (type, label) => {
      expect(getServiceAlertTypeLabel(type)).toBe(label);
    });
  });

  describe('getServiceAlertDisplayLocationLabel', () => {
    it('includes the theme name for theme alerts', () => {
      const thema = myThemasMenuItems.find(
        ({ title }) => typeof title === 'string'
      );

      expect(thema).toBeDefined();
      expect(
        getServiceAlertDisplayLocationLabel('theme', thema?.id ?? null)
      ).toBe(`Thema: ${thema?.title}`);
    });

    it.each([
      ['notification', 'Notificatie'],
      ['landingspagina', 'Landingspagina'],
    ] as const)('translates %s to %s', (displayLocation, label) => {
      expect(getServiceAlertDisplayLocationLabel(displayLocation, null)).toBe(
        label
      );
    });

    it('falls back to the theme ID when the theme is unknown', () => {
      expect(getServiceAlertDisplayLocationLabel('theme', 'unknown')).toBe(
        'Thema: unknown'
      );
    });
  });

  it('considers alerts active at their start and end times', () => {
    const atStart = createServiceAlert(
      'at-start',
      now.toISOString(),
      '2026-11-11T13:00:00.000Z'
    );
    const atEnd = createServiceAlert(
      'at-end',
      '2026-11-11T11:00:00.000Z',
      now.toISOString()
    );

    const groups = getServiceAlertGroups([atStart, atEnd], now);

    expect(groups.active).toEqual([atStart]);
    expect(groups.past).toEqual([atEnd]);
  });
});
