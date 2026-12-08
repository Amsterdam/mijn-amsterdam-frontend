import { parseISO } from 'date-fns';

export const EMANDATE_STATUS_ACTIVE = '1';

export function isEmandateActive(
  status: string | null | undefined,
  dateValidTo: string | null,
  dateNow: Date = new Date()
) {
  if (status !== EMANDATE_STATUS_ACTIVE || !dateValidTo) {
    return false;
  }

  const date = parseISO(dateValidTo);
  return !Number.isNaN(date.getTime()) && date > dateNow;
}
