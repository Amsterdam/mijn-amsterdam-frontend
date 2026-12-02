import type { ServiceAlertInput } from '../../../../../server/services/service-alerts/service-alerts.types.ts';
import type { ServiceAlertThemaID } from '../../../../../universal/helpers/service-alerts.ts';
import { categoryMenuItems } from '../../../../components/MainMenu/MainMenu.constants.ts';
import { myThemasMenuItems } from '../../../bob/config/thema.ts';
import type { ServiceAlertSelectOption } from './ServiceAlertForm.types.ts';

// These themes link to external services and have no in-app page for alerts.
export const EXTERNAL_ONLY_THEMA_IDS = [
  'BELASTINGEN',
  'MILIEUZONE',
  'OVERTREDINGEN',
  'SUBSIDIES',
  'SVWI',
] as const;

export type ServiceAlertThemaOption =
  ServiceAlertSelectOption<ServiceAlertThemaID>;

export const serviceAlertTypes = [
  { value: 'info', label: 'Informatie' },
  { value: 'warning', label: 'Waarschuwing' },
  { value: 'error', label: 'Storing' },
] as const satisfies readonly ServiceAlertSelectOption<
  ServiceAlertInput['type']
>[];

export const NOTIFICATION_SERVICE_ALERT_TYPE =
  'info' satisfies ServiceAlertInput['type'];

export function hasServiceAlertType(
  displayLocation: ServiceAlertInput['displayLocation'] | undefined
) {
  return displayLocation !== 'notification';
}

export const serviceAlertDisplayLocations = [
  { value: 'theme', label: 'Thema' },
  { value: 'notification', label: 'Notificatie' },
  { value: 'landingspagina', label: 'Landingspagina' },
] as const satisfies readonly ServiceAlertSelectOption<
  ServiceAlertInput['displayLocation']
>[];

const themaMenuItemsWithPages = [
  ...myThemasMenuItems,
  // Only profile-specific categories like Mijn buurt can show thema alerts.
  ...categoryMenuItems.filter(
    (item) => 'profileTypes' in item && !!item.profileTypes?.length
  ),
];

const serviceAlertMenuItems = themaMenuItemsWithPages
  .filter(
    ({ id }) =>
      !EXTERNAL_ONLY_THEMA_IDS.some((externalThemaID) => externalThemaID === id)
  )
  // Some themes have multiple menu entries with the same ID, such as Erfpacht.
  .filter(
    (menuItem, index, menuItems) =>
      menuItems.findIndex((item) => item.id === menuItem.id) === index
  );

export const serviceAlertThemas: ServiceAlertThemaOption[] =
  serviceAlertMenuItems
    .map(({ id, title }) => ({
      value: id,
      label: typeof title === 'string' ? title : id,
    }))
    .toSorted((a, b) => a.label.localeCompare(b.label, 'nl'));

export const serviceAlertFormFieldIds = {
  title: 'service-alert-title',
  body: 'service-alert-body',
  displayLocation: 'service-alert-location',
  themaId: 'service-alert-thema',
  type: 'service-alert-type',
  links: 'service-alert-links',
  period: 'service-alert-period',
  timeStart: 'service-alert-time-start',
  timeEnd: 'service-alert-time-end',
} as const;

export const serviceAlertLinkFieldIds = {
  label: 'service-alert-link-label',
  url: 'service-alert-link-url',
  error: 'service-alert-link-error',
} as const;
