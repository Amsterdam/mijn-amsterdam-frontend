import type { CategoryMenuItem } from '../../../universal/types/thema-types.ts';
import {
  featureToggle,
  routeConfig,
  themaId,
  themaTitle,
} from './MyArea-thema-config.ts';
import { MyAreaLoader } from './MyAreaLoader.tsx';

export const MyAreaRoutes = featureToggle.active
  ? [{ route: routeConfig.themaPage.path, Component: MyAreaLoader }]
  : [];

export const menuCategoryItem: CategoryMenuItem<typeof themaId> = {
  title: themaTitle,
  id: themaId,
  to: routeConfig.themaPage.path,
  profileTypes: ['private', 'commercial'],
};
