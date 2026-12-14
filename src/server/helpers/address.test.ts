import { getAddressOverride } from './address.ts';
import * as env from './env.ts';

describe('getAddressOverride', () => {
  it('uses the supplied environment variable and lookup key and trims the address', () => {
    const getValueFromEnvByKey = vi
      .spyOn(env, 'getValueFromEnvByKey')
      .mockReturnValueOnce(' 1234AB : 7 ');

    expect(
      getAddressOverride('CUSTOM_ADDRESS_OVERRIDES', 'custom-key')
    ).toEqual({
      postcode: '1234AB',
      huisnummer: '7',
      huisletter: null,
      huisnummertoevoeging: null,
    });
    expect(getValueFromEnvByKey).toHaveBeenCalledWith(
      'CUSTOM_ADDRESS_OVERRIDES',
      'custom-key'
    );
  });
});
