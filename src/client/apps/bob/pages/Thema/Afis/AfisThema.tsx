import React from 'react';

import {
  Alert,
  Button,
  Heading,
  Link,
  Paragraph,
  UnorderedList,
} from '@amsterdam/design-system-react';
import { Navigate, useSearchParams } from 'react-router';

import { entries } from '../../../../../../universal/helpers/utils.ts';
import { MaButtonRouterLink } from '../../../../../components/MaLink/MaLink.tsx';
import { PageContentCell } from '../../../../../components/Page/Page.tsx';
import { ThemaPagina } from '../../../../../components/Thema/ThemaPagina.tsx';
import { useHTMLDocumentTitle } from '../../../../../hooks/useHTMLDocumentTitle.ts';
import { NotFound } from '../../NotFound/NotFound.tsx';
import {
  AFIS_VESTIGING_NEXT_PARAM,
  getAfisVestigingPath,
  sanitizeAfisNextPath,
  themaConfig,
} from './Afis-thema-config.ts';
import { AfisFacturenTables } from './AfisFacturenTables.tsx';
import { reloadAfisData } from './AfisIncompleteAlert.tsx';
import { AfisVestigingSelection } from './AfisVestigingSelection.tsx';
import { getVragenOverFactuurText } from './AfisVragenOverFactuurLink.tsx';
import { useAfisThemaData } from './useAfisThemaData.hook.tsx';
import {
  useAfisBreadcrumbs,
  useAfisVestigingContext,
} from './useAfisVestiging.hook.tsx';

function AfisMultipleVestigingenDisclaimer() {
  return (
    <Alert
      className="ams-mb-m"
      severity="warning"
      heading="Inzage in uw facturen van de gemeente Amsterdam"
      headingLevel={2}
    >
      <Paragraph>
        Als bedrijf met meerdere vestigingen krijgt u binnenkort via deze pagina
        inzage in de facturen die u van de gemeente Amsterdam ontvangt.
        <br />U kunt dan bijvoorbeeld een kopie van een factuur opvragen. Of
        controleren of een factuur al is betaald.
      </Paragraph>
    </Alert>
  );
}

function PageContentTop({
  urlNaarBelastingen,
  showMultipleVestigingenDisclaimer,
}: {
  urlNaarBelastingen: string;
  showMultipleVestigingenDisclaimer: boolean;
}) {
  return (
    <PageContentCell spanWide={8}>
      <AfisVestigingHeader />
      {showMultipleVestigingenDisclaimer && (
        <AfisMultipleVestigingenDisclaimer />
      )}
      <Paragraph className="ams-mb-m">
        {!showMultipleVestigingenDisclaimer && (
          <>
            Hieronder ziet u een overzicht van uw facturen.
            <br />
          </>
        )}
        {getVragenOverFactuurText('Vraag over facturen en betaalvoorkeuren')}
      </Paragraph>
      <Paragraph>
        U ziet hier niet de facturen over Gemeentebelastingen
        <br />
        Deze vindt u terug bij{' '}
        <Link rel="noreferrer" href={urlNaarBelastingen}>
          Mijn Belastingen
        </Link>
        .
      </Paragraph>
    </PageContentCell>
  );
}

export function AfisDisclaimer() {
  return (
    <Alert severity="warning" heading="Belangrijk om te weten" headingLevel={4}>
      <UnorderedList markers={false}>
        <UnorderedList.Item>
          Het verwerken van uw betaling kan tot 5 werkdagen duren.
        </UnorderedList.Item>
        <UnorderedList.Item>
          Enkel het openstaande bedrag wordt getoond.
        </UnorderedList.Item>
        <UnorderedList.Item>
          Gebruik de betaallink alleen voor het voldoen van het volledige
          factuurbedrag. Indien er sprake is van een betalingsregeling of
          deelbetaling verzoeken we u het resterend bedrag handmatig over te
          maken onder vermelding van de gegevens op uw factuur.
        </UnorderedList.Item>
      </UnorderedList>
    </Alert>
  );
}

export function AfisDisclaimerOvergedragenFacturen() {
  return (
    <Alert heading="Belangrijk om te weten" severity="warning" headingLevel={4}>
      <Paragraph>
        Als u niet betaalt, wordt uw factuur door Financiën overgedragen naar de
        afdeling Incasso & Invordering van directie Belastingen. Deze afdeling
        is vanaf dat moment verantwoordelijk voor de invordering van uw factuur
        en daarmee uw aanspreekpunt. De status van uw factuur vindt u terug bij
        Mijn Belastingen - gemeente Amsterdam.
      </Paragraph>
      <Heading level={2}>Heeft u vragen?</Heading>
      <Paragraph>
        Afdeling Incasso & Invordering is van maandag tot en met vrijdag tussen
        08.00 en 18.00 uur bereikbaar op{' '}
        <Link rel="noreferrer" href="tel:0202554800">
          020 255 4800
        </Link>
        . U kunt ook een e-mail sturen naar{' '}
        <Link rel="noreferrer" href="mailto:belastingen@amsterdam.nl">
          belastingen@amsterdam.nl
        </Link>
        . Noem in het onderwerp uw vorderingsnummer en team Incasso.
      </Paragraph>
    </Alert>
  );
}

export function AfisThema() {
  const {
    AFIS,
    isCommercial,
    isVestigingNotFound,
    vestigingParam,
    vestigingen,
  } = useAfisVestigingContext();
  const [searchParams] = useSearchParams();

  if (isVestigingNotFound) {
    return <NotFound />;
  }

  if (isCommercial && !vestigingParam && AFIS.status === 'OK') {
    const next = sanitizeAfisNextPath(
      searchParams.get(AFIS_VESTIGING_NEXT_PARAM)
    );
    if (vestigingen.length === 1) {
      return (
        <Navigate
          replace
          to={getAfisVestigingPath(
            `${themaConfig.route.path}${next ?? ''}`,
            vestigingen[0].id
          )}
        />
      );
    }
    if (vestigingen.length > 1) {
      return <AfisVestigingSelection next={next} />;
    }
  }

  return <AfisThemaOverview />;
}

function AfisVestigingHeader() {
  const { vestiging } = useAfisVestigingContext();
  if (!vestiging) {
    return null;
  }
  return (
    <Paragraph className="ams-mb-m">
      U bekijkt de facturen van{' '}
      <strong>
        {vestiging.title}
        {vestiging.vestigingsnummer && vestiging.name
          ? ` (vestigingsnummer ${vestiging.vestigingsnummer})`
          : ''}
      </strong>
      .
    </Paragraph>
  );
}

function AfisThemaOverview() {
  const {
    dependencyErrors,
    isThemaPaginaError,
    isThemaPaginaLoading,
    listPageTitle,
    pageLinks,
    belastingenLinkListItem,
    vestiging,
    title,
    themaId,
    themaConfig,
    showMultipleVestigingenDisclaimer,
  } = useAfisThemaData();
  const breadcrumbs = useAfisBreadcrumbs('overview');

  useHTMLDocumentTitle(themaConfig.route);

  const isPartialError = entries(dependencyErrors).some(
    ([, hasError]) => hasError
  );

  const pageContentSecondary = (
    <PageContentCell>
      <Heading level={2}>Automatische incasso</Heading>
      <Paragraph className="ams-mb-s">
        Facturatiegegevens bekijken en een automatische incasso instellen.
      </Paragraph>
      <MaButtonRouterLink
        className="ams-mb-m"
        variant="secondary"
        href={
          vestiging
            ? getAfisVestigingPath(
                themaConfig.detailPageBetaalvoorkeuren.route.path,
                vestiging.id
              )
            : themaConfig.detailPageBetaalvoorkeuren.route.path
        }
      >
        Ga naar betaalvoorkeuren
      </MaButtonRouterLink>

      <AfisDisclaimer />
    </PageContentCell>
  );

  const pageContentErrorAlert = (
    <>
      We kunnen niet alle gegevens tonen.{' '}
      {entries(dependencyErrors)
        .filter(([, hasError]) => hasError)
        .map(([state]) => (
          <React.Fragment key={state}>
            <br />- {listPageTitle[state]} kunnen nu niet getoond worden.
          </React.Fragment>
        ))}
      {vestiging && isPartialError && (
        <>
          <br />
          <Button
            variant="secondary"
            className="ams-mt-s"
            onClick={reloadAfisData}
          >
            Opnieuw proberen
          </Button>
        </>
      )}
    </>
  );

  return (
    <ThemaPagina
      id={themaId}
      title={title}
      isError={isThemaPaginaError}
      isPartialError={isPartialError}
      errorAlertContent={pageContentErrorAlert}
      isLoading={!isThemaPaginaError && isThemaPaginaLoading}
      pageLinks={pageLinks}
      breadcrumbs={breadcrumbs}
      pageContentTop={
        <PageContentTop
          urlNaarBelastingen={belastingenLinkListItem.to}
          showMultipleVestigingenDisclaimer={showMultipleVestigingenDisclaimer}
        />
      }
      pageContentMain={
        !showMultipleVestigingenDisclaimer && (
          <>
            {pageContentSecondary}
            <AfisFacturenTables />
          </>
        )
      }
    />
  );
}
