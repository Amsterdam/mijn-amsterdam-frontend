import { AfisFactuurDetail } from '../Afis/AfisFactuur.tsx';
import { themaConfig } from './Erfpacht-thema-config.ts';
import { useErfpachtFacturenData } from './useErfpachtFacturenData.hook.ts';

export function ErfpachtFactuurDetail() {
  const facturenData = useErfpachtFacturenData();

  return (
    <AfisFactuurDetail
      facturenData={facturenData}
      overviewPath={themaConfig.route.path}
    />
  );
}
