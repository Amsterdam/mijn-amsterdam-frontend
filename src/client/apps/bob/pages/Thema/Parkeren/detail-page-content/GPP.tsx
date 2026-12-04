import type { GPP } from '../../../../../../../server/services/parkeren/config-and-types.ts';
import type { DecosZaakFrontend } from '../../../../../../../server/services/vergunningen/config-and-types.ts';
import { Datalist } from '../../../../../../components/Datalist/Datalist.tsx';
import { AddressDisplayAndModal } from '../../../../../../components/LocationModal/LocationModal.tsx';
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
    const { mailaddress, zipcode, city } = vergunning.location;
    const address = [mailaddress, [zipcode, city].filter(Boolean).join(' ')]
      .filter(Boolean)
      .join(', ');

    return address
      ? {
          label: 'Locatie',
          content: <AddressDisplayAndModal address={address} />,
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
