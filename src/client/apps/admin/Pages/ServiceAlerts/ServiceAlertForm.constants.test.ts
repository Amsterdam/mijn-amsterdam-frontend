import { categoryMenuItems } from '../../../../components/MainMenu/MainMenu.constants.ts';
import { myThemasMenuItems } from '../../../bob/config/thema.ts';
import {
  EXTERNAL_ONLY_THEMA_IDS,
  serviceAlertThemas,
} from './ServiceAlertForm.constants.ts';

describe('serviceAlertThemas', () => {
  it('offers menu themes and themed categories with own pages exactly once', () => {
    const values = serviceAlertThemas.map(({ value }) => value);
    const menuItemIDs = [
      ...myThemasMenuItems.map(({ id }) => id),
      ...categoryMenuItems.flatMap((item) =>
        'profileTypes' in item && item.profileTypes?.length ? [item.id] : []
      ),
    ];
    const expectedValues = menuItemIDs.filter(
      (id, index) =>
        menuItemIDs.indexOf(id) === index &&
        !EXTERNAL_ONLY_THEMA_IDS.some(
          (externalThemaID) => externalThemaID === id
        )
    );

    expect(values.length).toBe(expectedValues.length);
    expect(values.toSorted()).toEqual(expectedValues.toSorted());
    EXTERNAL_ONLY_THEMA_IDS.forEach((id) => expect(values).not.toContain(id));
  });
});
