import { Alert, Paragraph } from '@amsterdam/design-system-react';
import { useParams } from 'react-router';

import type {
  AfisFactuurStateFrontend,
  AfisFactuurTermijn,
} from '../../../../../../server/services/afis/afis-types.ts';
import { Datalist } from '../../../../../components/Datalist/Datalist.tsx';
import { LoadingContent } from '../../../../../components/LoadingContent/LoadingContent.tsx';
import { MaRouterLink } from '../../../../../components/MaLink/MaLink.tsx';
import { PageContentCell } from '../../../../../components/Page/Page.tsx';
import { TableV2 } from '../../../../../components/Table/TableV2.tsx';
import { ThemaDetailPagina } from '../../../../../components/Thema/ThemaDetailPagina.tsx';
import { useHTMLDocumentTitle } from '../../../../../hooks/useHTMLDocumentTitle.ts';
import { useThemaBreadcrumbs } from '../../../../../hooks/useThemaBreadcrumbs.ts';
import type { AfisFactuurFrontend } from './Afis-thema-config.ts';
import {
  displayPropsTermijnenTable,
  themaConfig,
} from './Afis-thema-config.ts';
import { useAfisEmandateFactuurReferenceContent } from './AfisEmandateFactuurReference.tsx';
import styles from './AfisFactuur.module.scss';
import { getVragenOverFactuurText } from './AfisVragenOverFactuurLink.tsx';
import { getDocumentLink } from './useAfisFacturenApi.tsx';
import { useAfisListPageData } from './useAfisListPageData.tsx';
import {
  type AfisFacturenThemaContextParams,
  useAfisFacturenData,
} from './useAfisThemaData.hook.tsx';

function hideOpenTermijnStatus(
  termijn: AfisFactuurTermijn
): AfisFactuurTermijn {
  if (termijn.debtClearingDate) {
    return termijn;
  }

  return {
    ...termijn,
    paymentStatus: '',
    statusDescription: `${termijn.term} - ${termijn.amountOriginalFormatted}`,
  };
}

function getTermijnenTable(
  factuur: AfisFactuurFrontend,
  hasBlockedEmandate: boolean
) {
  if (!factuur.termijnen || factuur.termijnen.length === 0) {
    return 'Geen termijnen beschikbaar';
  }

  const termijnen = hasBlockedEmandate
    ? factuur.termijnen.map(hideOpenTermijnStatus)
    : factuur.termijnen;

  return (
    <TableV2
      className={styles.termijnenTable}
      contentAfterTheCaption={
        !hasBlockedEmandate && (
          <Paragraph className="ams-mb-m">
            De factuur wordt in termijnen per automatische incasso voldaan.
          </Paragraph>
        )
      }
      showTHead
      items={termijnen}
      displayProps={displayPropsTermijnenTable}
    />
  );
}

type FactuurDetailContentProps = {
  factuurNummer: AfisFactuurFrontend['factuurNummer'];
  state: AfisFactuurStateFrontend;
  themaContextParams?: AfisFacturenThemaContextParams;
};

function FactuurDetailContent({
  factuurNummer,
  state,
  themaContextParams,
}: FactuurDetailContentProps) {
  const { facturen, isListPageLoading } = useAfisListPageData(
    state,
    themaContextParams
  );

  const factuur = facturen.find((f) => f.factuurNummer === factuurNummer);

  const eMandateRowsets = useAfisEmandateFactuurReferenceContent(
    factuur?.eMandateId,
    factuur
  );

  // Wait with rendering the content until the list page data is loaded.
  // Afgehandelde and Overgedragen facturen are loaded on demand. We have to wait with rendering until we know whether the requested factuur exists or not,
  // to prevent showing a "Factuur niet gevonden" message while the data is still loading.
  if (isListPageLoading) {
    return <LoadingContent />;
  }

  if (!factuur) {
    return (
      <Alert
        severity="warning"
        heading="Factuur niet gevonden"
        headingLevel={3}
      >
        We kunnen de gevraagde factuur niet vinden.{' '}
        <MaRouterLink href={themaConfig.route.path}>
          Ga terug naar het overzicht
        </MaRouterLink>
      </Alert>
    );
  }

  const hasBlockedEmandate =
    themaConfig.featureToggle.emandates.active &&
    eMandateRowsets?.isActive === false;

  const rows = [
    {
      label: 'Factuurnummer',
      content: factuur.factuurNummer ?? '-',
    },
    {
      label: 'Vervaldatum',
      content: factuur.paymentDueDateFormatted ?? '-',
      isVisible:
        !!factuur.paymentDueDateFormatted &&
        factuur.status !== 'factuur-in-termijnen',
    },
    {
      label: 'Afzender',
      content: factuur.afzender ?? '-',
    },
    {
      label: 'Status',
      content: factuur.statusDescription ?? '-',
      isVisible: factuur.status !== 'factuur-in-termijnen',
    },
    ...(themaConfig.featureToggle.emandates.active && eMandateRowsets
      ? eMandateRowsets.rows
      : []),
    {
      label: 'Termijnen',
      content: getTermijnenTable(factuur, hasBlockedEmandate),
      isVisible: factuur.status === 'factuur-in-termijnen',
    },
    {
      label: 'Download',
      content: getDocumentLink(factuur) ?? 'niet beschikbaar',
    },
  ];

  return <Datalist rows={rows} />;
}

type AfisListProps = {
  themaContextParams?: Omit<AfisFacturenThemaContextParams, 'factuurFilterFn'>;
};

export function AfisFactuur({ themaContextParams }: AfisListProps) {
  const {
    routeConfigDetailPage,
    themaId,
    isThemaPaginaError,
    isThemaPaginaLoading,
  } = useAfisFacturenData(themaContextParams);
  const breadcrumbs = useThemaBreadcrumbs(themaId);

  const { factuurNummer, state } = useParams<{
    factuurNummer: AfisFactuurFrontend['factuurNummer'];
    state: AfisFactuurStateFrontend;
  }>();

  useHTMLDocumentTitle(routeConfigDetailPage);

  const title = `Factuurgegevens ${factuurNummer ?? ''}`;

  return (
    <ThemaDetailPagina
      themaId={themaId}
      title={title}
      zaak={{}}
      isError={isThemaPaginaError}
      isLoading={isThemaPaginaLoading}
      pageContentMain={
        state &&
        factuurNummer &&
        !isThemaPaginaLoading && (
          <>
            <PageContentCell>
              <FactuurDetailContent
                factuurNummer={factuurNummer}
                state={state}
                themaContextParams={themaContextParams}
              />
            </PageContentCell>
            <PageContentCell className="ma-pull-up-margin-l" spanWide={8}>
              <Paragraph>
                {getVragenOverFactuurText(
                  `Vraag over factuur ${factuurNummer}`
                )}
              </Paragraph>
            </PageContentCell>
          </>
        )
      }
      breadcrumbs={breadcrumbs}
    />
  );
}
