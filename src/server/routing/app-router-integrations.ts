import { isEnabled } from '../config/azure-appconfiguration.ts';
import { afisRouter } from '../services/afis/afis-router.ts';
import { jzdRouter } from '../services/jzd/jzd-router.ts';
import { BffEndpoints } from './bff-routes.ts';
import { healthStatusHandler } from './route-handlers.ts';
import { createBFFRouter } from './route-helpers.ts';

export const router = createBFFRouter({
  id: 'router-integration',
  isEnabled: isEnabled('ENABLEU.enableApiRoutesOverAGW'),
});

router.use(jzdRouter.integrations, afisRouter.integrations);
router.get(BffEndpoints.STATUS_HEALTH, healthStatusHandler);
