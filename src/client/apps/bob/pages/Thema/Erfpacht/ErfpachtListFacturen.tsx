import { AfisFacturenList } from '../Afis/AfisList.tsx';
import { filterErfpachtFacturen } from './Erfpacht-helpers.tsx';
import { useErfpachtFacturenData } from './useErfpachtFacturenData.hook.ts';

export function ErfpachtFacturenList() {
  const facturenData = useErfpachtFacturenData();

  return (
    <AfisFacturenList
      facturenData={facturenData}
      factuurFilterFn={filterErfpachtFacturen}
    />
  );
}
