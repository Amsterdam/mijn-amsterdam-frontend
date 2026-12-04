import type { GPP } from '../../../../../../../server/services/parkeren/config-and-types.ts';
import type { DecosZaakFrontend } from '../../../../../../../server/services/vergunningen/config-and-types.ts';
import { Datalist } from '../../../../../../components/Datalist/Datalist.tsx';
import {
  commonTransformers,
  getRows,
} from '../../Vergunningen/detail-page-content/fields-config.tsx';

export function GPPContent({
  vergunning,
}: {
  vergunning: DecosZaakFrontend<GPP>;
}) {
  const location = () => {
    return vergunning.location
      ? {
          label: 'Locatie',
          content: vergunning.location,
        }
      : null;
  };

  const rows = getRows(vergunning, [
    commonTransformers.identifier,
    location,
    commonTransformers.kentekens,
    (vergunning) =>
      vergunning.kentekenNieuw
        ? {
            label: 'Nieuw kenteken',
            content: vergunning.kentekenNieuw,
          }
        : null,
    commonTransformers.decision,
  ]);

  return <Datalist rows={rows} />;
}
