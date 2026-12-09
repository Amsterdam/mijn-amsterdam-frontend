import { useParams } from 'react-router';

import type { AfisFactuurStateFrontend } from '../../../../../../server/services/afis/afis-types.ts';
import { ListPagePaginated } from '../../../../../components/ListPagePaginated/ListPagePaginated.tsx';
import { PageContentCell } from '../../../../../components/Page/Page.tsx';
import { useHTMLDocumentTitle } from '../../../../../hooks/useHTMLDocumentTitle.ts';
import { NotFound } from '../../NotFound/NotFound.tsx';
import { AfisIncompleteAlert, reloadAfisData } from './AfisIncompleteAlert.tsx';
import {
  AfisDisclaimer,
  AfisDisclaimerOvergedragenFacturen,
} from './AfisThema.tsx';
import { useAfisListPageData } from './useAfisListPageData.tsx';
import type { AfisFacturenThemaContextParams } from './useAfisThemaData.hook.tsx';
import { useAfisVestigingContext } from './useAfisVestiging.hook.tsx';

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

type AfisListProps = {
  themaContextParams?: AfisFacturenThemaContextParams;
};

export function AfisList({ themaContextParams }: AfisListProps) {
  const { isVestigingNotFound } = useAfisVestigingContext();

  if (isVestigingNotFound && !themaContextParams) {
    return <NotFound />;
  }

  return <AfisListContent themaContextParams={themaContextParams} />;
}

function AfisListContent({ themaContextParams }: AfisListProps) {
  const { state = 'open' } = useParams<{ state: AfisFactuurStateFrontend }>();
  const {
    isListPageIncomplete,
    retryListPage,
    facturen,
    isListPageError,
    isListPageLoading,
    tableConfig,
    isThemaPaginaError,
    isThemaPaginaLoading,
    routeConfig,
    breadcrumbs,
    themaId,
  } = useAfisListPageData(state, themaContextParams);
  useHTMLDocumentTitle(routeConfig);

  const listPageTableConfig = tableConfig[state];
  const facturenFiltered = themaContextParams?.factuurFilterFn
    ? facturen.filter((factuur) =>
        themaContextParams.factuurFilterFn?.(factuur, state)
      )
    : facturen;

  return (
    <ListPagePaginated
      themaId={themaId}
      items={facturenFiltered}
      pageContentTop={
        <PageContentCell>
          {isListPageIncomplete && !isListPageLoading && (
            <AfisIncompleteAlert
              onRetry={state !== 'open' ? retryListPage : reloadAfisData}
            >
              Wij kunnen nu niet alle facturen tonen. Deze lijst is daardoor
              niet compleet.
            </AfisIncompleteAlert>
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
