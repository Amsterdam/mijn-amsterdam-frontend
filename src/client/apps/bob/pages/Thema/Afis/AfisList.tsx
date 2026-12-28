import { Alert } from '@amsterdam/design-system-react';
import { useParams } from 'react-router';

import type { AfisFactuurStateFrontend } from '../../../../../../server/services/afis/afis-types.ts';
import { ListPagePaginated } from '../../../../../components/ListPagePaginated/ListPagePaginated.tsx';
import { PageContentCell } from '../../../../../components/Page/Page.tsx';
import { useHTMLDocumentTitle } from '../../../../../hooks/useHTMLDocumentTitle.ts';
import type { AfisFactuurFrontend } from './Afis-thema-config.ts';
import {
  AfisDisclaimer,
  AfisDisclaimerOvergedragenFacturen,
} from './AfisThema.tsx';
import { useAfisListPageData } from './useAfisListPageData.tsx';
import {
  type AfisFacturenData,
  useAfisFacturenData,
} from './useAfisThemaData.hook.tsx';

function AfisListPageBody({ state }: { state: AfisFactuurStateFrontend }) {
  switch (state) {
    case 'open':
      return <AfisDisclaimer />;
    case 'overgedragen':
      return <AfisDisclaimerOvergedragenFacturen />;
    default:
      return null;
  }
}

type AfisFacturenListProps = {
  facturenData: AfisFacturenData;
  factuurFilterFn?: (factuur: AfisFactuurFrontend) => boolean;
};

export function AfisFacturenList({
  facturenData,
  factuurFilterFn,
}: AfisFacturenListProps) {
  const { state = 'open' } = useParams<{ state: AfisFactuurStateFrontend }>();
  const {
    isListPageIncomplete,
    facturen,
    isListPageError,
    isListPageLoading,
    tableConfig,
    isThemaPaginaError,
    isThemaPaginaLoading,
    routeConfig,
    breadcrumbs,
    themaId,
  } = useAfisListPageData(state, facturenData);
  useHTMLDocumentTitle(routeConfig);

  const listPageTableConfig = tableConfig[state];
  const facturenFiltered = factuurFilterFn
    ? facturen.filter(factuurFilterFn)
    : facturen;

  return (
    <ListPagePaginated
      themaId={themaId}
      items={facturenFiltered}
      pageContentTop={
        <PageContentCell>
          {isListPageIncomplete && !isListPageLoading && (
            <Alert heading="Niet alle gegevens beschikbaar" headingLevel={2}>
              Wij kunnen nu niet alle facturen tonen. Deze lijst is daardoor
              niet compleet.
            </Alert>
          )}
          <AfisListPageBody state={state} />
        </PageContentCell>
      }
      title={listPageTableConfig.title}
      appRoute={listPageTableConfig.listPageRoute}
      breadcrumbs={breadcrumbs}
      displayProps={listPageTableConfig.displayProps}
      isLoading={isThemaPaginaLoading || isListPageLoading}
      isError={isThemaPaginaError || isListPageError}
    />
  );
}

export function AfisList() {
  const facturenData = useAfisFacturenData();

  return <AfisFacturenList facturenData={facturenData} />;
}
