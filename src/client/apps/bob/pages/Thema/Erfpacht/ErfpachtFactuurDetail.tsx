import { themaConfig as themaConfigAfis } from '../Afis/Afis-thema-config.ts';
import { AfisFactuurDetail } from '../Afis/AfisFactuur.tsx';
import { useErfpachtFacturenData } from './useErfpachtFacturenData.hook.ts';

export function ErfpachtFactuurDetail() {
  const facturenData = useErfpachtFacturenData();

  return (
    <AfisFactuurDetail
      facturenData={facturenData}
      overviewPath={themaConfigAfis.route.path}
    />
  );
}
