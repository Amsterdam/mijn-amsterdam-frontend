import type { WMOVoorzieningFrontend } from '../../../../../../server/services/jzd/wmo/wmo-types.ts';
import { ErrorAlert } from '../../../../../components/Alert/Alert.tsx';
import { Datalist } from '../../../../../components/Datalist/Datalist.tsx';
import { DocumentListV2 } from '../../../../../components/DocumentList/DocumentListV2.tsx';
import { JZDVoorzieningActies } from '../../../../../components/JZDVoorzieningActies/JZDVoorzieningActies.tsx';
import { PageContentCell } from '../../../../../components/Page/Page.tsx';
import { TestDataList } from '../../../../../components/TestDataList/TestDataList.tsx';
import { ThemaDetailPagina } from '../../../../../components/Thema/ThemaDetailPagina.tsx';
import { useHTMLDocumentTitle } from '../../../../../hooks/useHTMLDocumentTitle.ts';
import { useZorgDetailData } from './useZorgDetailData.hook.ts';
import { themaConfig } from './Zorg-thema-config.ts';

type WMODetailContentProps = {
  voorziening: WMOVoorzieningFrontend;
};

function WMODetailContent({ voorziening }: WMODetailContentProps) {
  const rows = [];
  if (voorziening?.decision) {
    rows.push({ content: voorziening?.decision, label: 'Resultaat' });
  }
  if (voorziening.leveringsvormUitgeschreven) {
    rows.push({
      content: voorziening.leveringsvormUitgeschreven,
      label: 'Leveringsvorm',
    });
  }
  if (voorziening?.leverancier) {
    rows.push({ content: voorziening?.leverancier, label: 'Aanbieder' });
  }

  console.log('voorziening:', voorziening);

  return (
    <>
      <PageContentCell>
        {voorziening?.disclaimer && (
          <ErrorAlert
            className="ams-mb-m"
            severity="warning"
            title="Belangrijk om te weten"
          >
            {voorziening.disclaimer}
          </ErrorAlert>
        )}
        <TestDataList
          rows={[
            {
              label: 'Voorzieningsoortcode',
              content: voorziening.itemTypeCode,
            },
            {
              label: 'Productidentificatie',
              content: voorziening.productIdentificatie,
            },
            {
              label: 'maCategorie',
              content: voorziening.maCategorie?.join(', '),
            },
            {
              label: 'isActual',
              content: voorziening.isActual ? 'Ja' : 'Nee',
            },
          ]}
        />
        <Datalist rows={rows} />
        {voorziening?.documents.length > 0 && (
          <DocumentListV2
            documents={voorziening.documents}
            columns={['Bestanden', 'Verzenddatum']}
          />
        )}
      </PageContentCell>
      <JZDVoorzieningActies voorziening={voorziening} />
    </>
  );
}

export function ZorgDetail() {
  const { title, voorziening, breadcrumbs, isError, isLoading, themaId } =
    useZorgDetailData();
  useHTMLDocumentTitle(themaConfig.detailPage.route);

  return (
    <ThemaDetailPagina
      themaId={themaId}
      title={title}
      zaak={voorziening}
      isError={isError}
      isLoading={isLoading}
      pageContentMain={
        !!voorziening && <WMODetailContent voorziening={voorziening} />
      }
      breadcrumbs={breadcrumbs}
    />
  );
}
