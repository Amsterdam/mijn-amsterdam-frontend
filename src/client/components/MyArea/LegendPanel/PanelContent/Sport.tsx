import type { Unshaped } from '../../../../../universal/types/App.types.ts';
import { Datalist } from '../../../Datalist/Datalist.tsx';
import { GenericBase, GenericContent } from './GenericBase.tsx';
import { Url } from './Url.tsx';

interface MyArePanelContentSportProps {
  panelItem: Unshaped;
  datasetId: string;
}

export function MyArePanelContentSport({
  datasetId,
  panelItem,
}: MyArePanelContentSportProps) {
  switch (datasetId) {
    case 'sporthal':
      return (
        <GenericBase title={panelItem.naam} supTitle="Sporthallen">
          <Datalist
            rows={[
              { label: 'Huisnummer', content: panelItem.huisnummer },
              { label: 'Postcode', content: panelItem.postcode },
              {
                label: 'Toegankelijk voor minder validen',
                content:
                  panelItem.toegankelijkheidMindervaliden === 'Ja'
                    ? 'Ja'
                    : 'Nee',
              },
              {
                label: 'Website',
                content: <Url url={panelItem.website} />,
                isVisible: !!panelItem.website,
              },
            ]}
          />
        </GenericBase>
      );
    case 'sportpark':
      return <GenericBase title={panelItem.naam} supTitle="Sportparken" />;
    case 'sportveld':
      return (
        <GenericBase title={panelItem.sportfunctie} supTitle="Sportvelden">
          <Datalist
            rows={[
              { label: 'Soort ondergrond', content: panelItem.soortOndergrond },
              {
                label: 'Sportpark',
                content: panelItem.parkNaam,
              },
            ]}
          />
        </GenericBase>
      );
    case 'gymzaal':
    case 'sportzaal':
      return (
        <GenericBase
          title={panelItem.naam}
          supTitle={datasetId === 'sportzaal' ? 'Sportzalen' : 'Gymzalen'}
        >
          <Datalist
            rows={[
              { label: 'Huisnummer', content: panelItem.huisnummer },
              { label: 'Postcode', content: panelItem.postcode },
              {
                label: 'Toegankelijk voor minder validen',
                content:
                  panelItem.toegankelijkheidMindervaliden === 'Ja'
                    ? 'Ja'
                    : 'Nee',
              },
              {
                label: 'Website',
                content: <Url url={panelItem.website} />,
                isVisible: !!panelItem.website,
              },
            ]}
          />
        </GenericBase>
      );
    case 'sportaanbieder':
      return (
        <GenericBase title={panelItem.naamAanbieder} supTitle="Sporten">
          <Datalist
            rows={[
              {
                label: 'Sportfaciliteit',
                content: panelItem.naamSportfaciliteit,
                isVisible: !!(
                  panelItem.naamAanbieder !== panelItem.naamSportfaciliteit &&
                  panelItem.naamSportfaciliteit
                ),
              },
              {
                label: 'Sport',
                content: panelItem.typeSport,
              },
              {
                label: 'Adres',
                content: panelItem.adres,
                isVisible: !!panelItem.adres,
              },
              {
                label: 'Stadspasvergoeding jeugd',
                content: panelItem.stadspasJeugd === 'Ja' ? 'Ja' : 'Nee',
              },
              {
                label: 'Aangepast sporten',
                content: panelItem.aangepastSporten === 'Ja' ? 'Ja' : 'Nee',
              },
              {
                label: 'Website',
                content: <Url url={panelItem.website} />,
                isVisible: !!panelItem.website,
              },
            ]}
          />
        </GenericBase>
      );
    case 'speeltoestellen':
      return (
        <GenericBase title={panelItem.naam} supTitle="Speeltoestellen">
          <Datalist
            rows={[
              {
                label: 'Type',
                content: panelItem.type,
                isVisible: !!panelItem.type,
              },
              {
                label: 'Activiteit',
                content: panelItem.typeActiviteit,
                isVisible: !!panelItem.typeActiviteit,
              },
              {
                label: 'Speelplek',
                content: panelItem.speelplekNaam,
                isVisible: !!panelItem.speelplekNaam,
              },
            ]}
          />
        </GenericBase>
      );
    case 'speelplekken':
      return (
        <GenericBase title={panelItem.naam} supTitle="Speelplekken">
          <Datalist
            rows={[
              {
                label: 'Oppervlakte',
                content: panelItem.oppervlakte,
                isVisible: !!panelItem.oppervlakte,
              },
            ]}
          />
        </GenericBase>
      );
  }
  return <GenericContent datasetId={datasetId} panelItem={panelItem} />;
}
