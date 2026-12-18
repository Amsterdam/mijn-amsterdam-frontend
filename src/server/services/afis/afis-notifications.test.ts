import Mockdate from 'mockdate';
import type { Mock } from 'vitest';
import { describe, expect, it, vi } from 'vitest';

import { themaConfig } from '../../../client/apps/bob/pages/Thema/Afis/Afis-thema-config.ts';
import { getAuthProfileAndToken } from '../../../testing/utils.ts';
import type { ApiErrorResponse } from '../../../universal/helpers/api.ts';
import {
  apiDependencyError,
  apiSuccessResult,
} from '../../../universal/helpers/api.ts';
import { fetchIsKnownInAFIS } from './afis.ts';
import {
  createAfisFacturenNotification,
  fetchAfisNotifications,
} from './afis-notifications.ts';
import type {
  AfisFactuur,
  AfisFactuurStatus,
  AfisVestiging,
} from './afis-types.ts';

vi.mock('./afis', () => ({
  fetchIsKnownInAFIS: vi.fn(),
}));

function createAfisFactuur(
  id: string,
  status: AfisFactuurStatus,
  factuurNummer: string,
  datePublished: string
): AfisFactuur {
  return {
    id,
    factuurNummer,
    datePublished,
    status,
    afzender: '',
    datePublishedFormatted: null,
    paymentDueDate: '',
    paymentDueDateFormatted: '',
    debtClearingDate: null,
    debtClearingDateFormatted: null,
    amountPayed: '',
    amountPayedFormatted: '',
    amountOriginal: '',
    amountOriginalFormatted: '',
    factuurDocumentId: '',
    paylink: null,
    documentDownloadLink: null,
    statusDescription: '',
    link: {
      to: '/facturen-en-betalen',
      title: 'Bekijk uw openstaande facturen',
    },
  } as AfisFactuur;
}

describe('createAfisFacturenNotification', () => {
  beforeAll(() => {
    Mockdate.set('2023-01-01');
  });

  it('should return null if there are no open facturen', () => {
    const facturen: AfisFactuur[] = [];
    const notification = createAfisFacturenNotification(facturen);
    expect(notification).toBeNull();
  });

  it('should create a notification for open facturen', () => {
    const facturen: AfisFactuur[] = [
      createAfisFactuur('1', 'openstaand', '123', '2023-01-01'),
    ];
    const notification = createAfisFacturenNotification(facturen);
    expect(notification).not.toBeNull();
    expect(notification?.title).toBe(
      'Betaal tijdig om extra kosten te voorkomen'
    );
    expect(notification?.description).toContain(
      'U heeft 1 openstaande facturen.'
    );
  });

  it('should include herinnering count in the notification description', () => {
    const facturen: AfisFactuur[] = [
      createAfisFactuur('1', 'openstaand', '123', '2023-01-01'),
      createAfisFactuur('2', 'herinnering', '321', '2022-12-01'),
    ];
    const notification = createAfisFacturenNotification(facturen);
    expect(notification).not.toBeNull();
    expect(notification?.description).toMatchInlineSnapshot(
      `"U heeft 2 openstaande facturen. Van 1 factuur heeft u inmiddels een herinnering ontvangen per e-mail of post."`
    );
  });

  it('should use the most recent datePublished for the notification datePublished', () => {
    const facturen: AfisFactuur[] = [
      createAfisFactuur('1', 'openstaand', '123', '2022-12-31'),
      createAfisFactuur('2', 'betaald', '321', '2024-05-01'),
      {
        ...createAfisFactuur('3', 'openstaand', '999', '2023-12-31'),
        datePublished: null,
      },
    ];

    const notification = createAfisFacturenNotification(facturen);
    expect(notification).not.toBeNull();
    expect(notification?.datePublished).toBe('2024-05-01');

    const facturen2: AfisFactuur[] = [
      createAfisFactuur('1', 'openstaand', '123', '2024-05-01'),
      createAfisFactuur('2', 'betaald', '321', '2022-12-31'),
    ];

    const notification2 = createAfisFacturenNotification(facturen2);
    expect(notification2).not.toBeNull();
    expect(notification2?.datePublished).toBe('2024-05-01');
  });
});

function vestiging(
  id: string,
  facturen: AfisFactuur[],
  failedStates: AfisVestiging['failedStates'] = []
): AfisVestiging {
  return {
    id,
    vestigingsnummer: id === 'onbekend' ? null : id,
    name: null,
    title: id,
    accountCount: 1,
    businessPartnerIdEncrypted: `encrypted-${id}`,
    facturenScopeEncrypted: `scope-${id}`,
    facturen: failedStates.includes('open')
      ? null
      : {
          open: { state: 'open', count: facturen.length, facturen },
          afgehandeld: null,
          overgedragen: null,
        },
    facturenCount: { total: null, open: facturen.length },
    failedStates,
  };
}

describe('fetchAfisNotifications', () => {
  const authProfileAndToken = getAuthProfileAndToken();

  it('should return notifications if fetchIsKnownInAFIS is successful', async () => {
    const facturen: AfisFactuur[] = [
      createAfisFactuur('1', 'openstaand', '123', '2022-12-31'),
    ];
    (fetchIsKnownInAFIS as Mock).mockResolvedValue({
      status: 'OK',
      content: { facturen: { open: { facturen } } },
    });

    const result = await fetchAfisNotifications(authProfileAndToken);
    expect(result).toEqual(
      apiSuccessResult({
        notifications: [
          {
            id: 'facturen-open-notification',
            datePublished: '2022-12-31',
            hideDatePublished: true,
            sortPriority: 6,
            themaID: themaConfig.id,
            themaTitle: 'Facturen en betalen',
            title: 'Betaal tijdig om extra kosten te voorkomen',
            description: `U heeft 1 openstaande facturen.`,
            link: {
              to: '/facturen-en-betalen',
              title: 'Bekijk uw openstaande facturen',
            },
          },
        ],
      })
    );
  });

  it('should return an error if fetchIsKnownInAFIS fails', async () => {
    const errorResponse: ApiErrorResponse<null> = {
      status: 'ERROR',
      message: 'An error occurred',
      content: null,
    };
    (fetchIsKnownInAFIS as Mock).mockResolvedValue(errorResponse);

    const result = await fetchAfisNotifications(authProfileAndToken);

    expect(result).toEqual(apiDependencyError({ afis: errorResponse }));
  });

  it('has no notification when the user chooses between multiple vestigingen', async () => {
    (fetchIsKnownInAFIS as Mock).mockResolvedValue(
      apiSuccessResult({
        isKnown: true,
        businessPartnerIdEncrypted: null,
        facturen: null,
        vestigingen: [
          vestiging('000038509490', [
            createAfisFactuur('1', 'openstaand', '1', '2026-11-13'),
          ]),
          vestiging('onbekend', [
            createAfisFactuur('2', 'herinnering', '2', '2026-11-14'),
          ]),
        ],
      })
    );

    const result = await fetchAfisNotifications(
      getAuthProfileAndToken('commercial')
    );

    expect(result.content?.notifications).toEqual([]);
  });

  it('shows an unavailable notification when the open invoices of the only vestiging are missing', async () => {
    (fetchIsKnownInAFIS as Mock).mockResolvedValue(
      apiSuccessResult({
        isKnown: true,
        businessPartnerIdEncrypted: null,
        facturen: null,
        vestigingen: [vestiging('000038509490', [], ['open'])],
      })
    );

    const result = await fetchAfisNotifications(
      getAuthProfileAndToken('commercial')
    );

    expect(result.content?.notifications).toEqual([
      expect.objectContaining({
        title: 'Aantal openstaande facturen niet beschikbaar',
      }),
    ]);
  });

  it('has no notification when the open invoices of one of multiple vestigingen are missing', async () => {
    (fetchIsKnownInAFIS as Mock).mockResolvedValue(
      apiSuccessResult({
        isKnown: true,
        businessPartnerIdEncrypted: null,
        facturen: null,
        vestigingen: [
          vestiging('000038509490', [
            createAfisFactuur('1', 'openstaand', '1', '2026-11-13'),
          ]),
          vestiging('onbekend', [], ['open']),
        ],
      })
    );

    const result = await fetchAfisNotifications(
      getAuthProfileAndToken('commercial')
    );

    expect(result.content?.notifications).toEqual([]);
  });

  it('has no notification when there are no open invoices', async () => {
    (fetchIsKnownInAFIS as Mock).mockResolvedValue(
      apiSuccessResult({
        isKnown: true,
        businessPartnerIdEncrypted: null,
        facturen: null,
        vestigingen: [vestiging('000038509490', [])],
      })
    );

    const result = await fetchAfisNotifications(
      getAuthProfileAndToken('commercial')
    );

    expect(result.content?.notifications).toEqual([]);
  });
});
