import type { ReactNode } from 'react';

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
import { NotFound } from '../../NotFound/NotFound.tsx';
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
import {
  useAfisBreadcrumbs,
  useAfisVestigingContext,
} from './useAfisVestiging.hook.tsx';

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
  overviewPath: string;
  selectionPath: string | null;
  themaContextParams?: AfisFacturenThemaContextParams;
};

function FactuurNotFound({
  heading,
  children,
  overviewPath,
  selectionPath,
}: {
  heading: string;
  children: ReactNode;
  overviewPath: string;
  selectionPath: string | null;
}) {
  return (
    <Alert severity="warning" heading={heading} headingLevel={2}>
      <Paragraph className="ams-mb-s">{children}</Paragraph>
      <Paragraph>
        <MaRouterLink href={overviewPath}>
          Ga terug naar het overzicht
        </MaRouterLink>
        {selectionPath && (
          <>
            {' '}
            of{' '}
            <MaRouterLink href={selectionPath}>
              kies een andere vestiging
            </MaRouterLink>
          </>
        )}
        .
      </Paragraph>
    </Alert>
  );
}

function FactuurDetailContent({
  factuurNummer,
  state,
  overviewPath,
  selectionPath,
  themaContextParams,
}: FactuurDetailContentProps) {
  const { facturen, isListPageLoading, isListPageIncomplete } =
    useAfisListPageData(state, themaContextParams);

  // Within a vestiging invoices of multiple accounts are combined.
  const matches = facturen.filter((f) => f.factuurNummer === factuurNummer);
  const factuur = matches.length === 1 ? matches[0] : undefined;

  const eMandateRowsets = useAfisEmandateFactuurReferenceContent(factuur);

  // Wait with rendering the content until the list page data is loaded.
  // Afgehandelde and Overgedragen facturen are loaded on demand. We have to wait with rendering until we know whether the requested factuur exists or not,
  // to prevent showing a "Factuur niet gevonden" message while the data is still loading.
  if (isListPageLoading) {
    return <LoadingContent />;
  }

  if (matches.length > 1) {
    return (
      <FactuurNotFound
        heading="Factuur niet eenduidig"
        overviewPath={overviewPath}
        selectionPath={selectionPath}
      >
        Er zijn meerdere facturen met dit factuurnummer gevonden. Open de
        factuur via het overzicht.
      </FactuurNotFound>
    );
  }

  if (!factuur) {
    return (
      <FactuurNotFound
        heading="Factuur niet gevonden"
        overviewPath={overviewPath}
        selectionPath={selectionPath}
      >
        {isListPageIncomplete
          ? 'We kunnen de gevraagde factuur nu niet vinden, omdat niet alle facturen beschikbaar zijn. Probeer het later opnieuw.'
          : 'We kunnen de gevraagde factuur niet vinden.'}
      </FactuurNotFound>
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
  const { isVestigingNotFound } = useAfisVestigingContext();

  if (isVestigingNotFound && !themaContextParams) {
    return <NotFound />;
  }

  return <AfisFactuurContent themaContextParams={themaContextParams} />;
}

function AfisFactuurContent({ themaContextParams }: AfisListProps) {
  const {
    routeConfigDetailPage,
    themaId,
    isThemaPaginaError,
    isThemaPaginaLoading,
  } = useAfisFacturenData(themaContextParams);
  const isAfisThema = !themaContextParams;
  const { overviewPath, selectionPath, hasMultipleVestigingen } =
    useAfisVestigingContext();
  const afisBreadcrumbs = useAfisBreadcrumbs('subpage') ?? [];
  const themaBreadcrumbs = useThemaBreadcrumbs(themaId);
  const breadcrumbs = isAfisThema ? afisBreadcrumbs : themaBreadcrumbs;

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
                overviewPath={overviewPath}
                selectionPath={
                  isAfisThema && hasMultipleVestigingen ? selectionPath : null
                }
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
