import { IS_PRODUCTION } from '../../universal/config/env.ts';
import { logger } from '../logging.ts';
import { getValueFromEnvByKey } from './env.ts';

export type AddressOverride = {
  postcode: string;
  huisnummer: string;
  huisletter: null;
  huisnummertoevoeging: null;
};

export function getAddressOverride(
  envKey: string,
  valueKey: string
): AddressOverride | null {
  if (IS_PRODUCTION) {
    return null;
  }

  const addressOverride = getValueFromEnvByKey(envKey, valueKey);

  if (!addressOverride) {
    return null;
  }

  const addressParts = addressOverride.split(':').map((part) => part.trim());
  const [postcode, huisnummer] = addressParts;

  if (addressParts.length !== 2 || !postcode || !huisnummer) {
    logger.warn(`Invalid ${envKey} address; expected postcode:huisnummer`);
    return null;
  }

  return {
    postcode,
    huisnummer,
    huisletter: null,
    huisnummertoevoeging: null,
  };
}
