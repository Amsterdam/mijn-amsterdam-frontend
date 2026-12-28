import React from 'react';

import {
  Alert,
  Heading,
  Link,
  Paragraph,
  UnorderedList,
} from '@amsterdam/design-system-react';

import { entries } from '../../../../../../universal/helpers/utils.ts';
import { MaButtonRouterLink } from '../../../../../components/MaLink/MaLink.tsx';
import { PageContentCell } from '../../../../../components/Page/Page.tsx';
import { ThemaPagina } from '../../../../../components/Thema/ThemaPagina.tsx';
import { useHTMLDocumentTitle } from '../../../../../hooks/useHTMLDocumentTitle.ts';
import { useThemaBreadcrumbs } from '../../../../../hooks/useThemaBreadcrumbs.ts';
import {
  AFIS_VESTIGING_ONBEKEND_TITLE,
  getAfisVestigingPath,
} from './Afis-thema-config.ts';
import { AfisFacturenTables } from './AfisFacturenTables.tsx';
import { getVragenOverFactuurText } from './AfisVragenOverFactuurLink.tsx';
import { useAfisThemaData } from './useAfisThemaData.hook.tsx';
import { useAfisVestigingenData } from './useAfisVestiging.hook.tsx';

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

function AfisVestigingHeader() {
  const { vestiging } = useAfisVestigingenData();
  if (!vestiging) {
    return null;
  }

  if (vestiging.title === AFIS_VESTIGING_ONBEKEND_TITLE) {
    return 'U bekijkt de overige facturen.';
  }

  return (
    <Paragraph className="ams-mb-m">
      <strong>Vestigingsnummer {vestiging.vestigingsnummer}</strong>
    </Paragraph>
  );
}

function AfisMultipleDebiteurnummersInfo({
  isOverigeFacturen,
}: {
  isOverigeFacturen: boolean;
}) {
  return (
    <Alert
      className="ams-mb-m"
      heading="Meerdere debiteurnummers"
      headingLevel={2}
    >
      <Paragraph>
        {isOverigeFacturen
          ? 'Uw overige facturen horen bij meerdere debiteurnummers.'
          : 'Deze vestiging heeft meerdere debiteurnummers.'}{' '}
        Daarom kunt u uw facturatiegegevens en automatische incasso&apos;s hier
        niet bekijken of wijzigen. Stuur voor vragen of wijzigingen een e-mail
        naar{' '}
        <Link href="mailto:debiteurenadministratie@amsterdam.nl?subject=Facturatiegegevens wijzigen">
          debiteurenadministratie@amsterdam.nl
        </Link>
        .
      </Paragraph>
    </Alert>
  );
}

export function AfisThema() {
  const {
    dependencyErrors,
    facturenByState,
    facturenTableConfig,
    isThemaPaginaError,
    isThemaPaginaLoading,
    listPageTitle,
    pageLinks,
    belastingenLinkListItem,
    vestiging,
    hasMultipleVestigingen,
    hasMultipleDebiteurnummers,
    title,
    themaId,
    themaConfig,
    showMultipleVestigingenDisclaimer,
  } = useAfisThemaData();

  const breadcrumbs = useThemaBreadcrumbs(themaConfig.id);
  useHTMLDocumentTitle(themaConfig.route);

  const isPartialError = entries(dependencyErrors).some(
    ([, hasError]) => hasError
  );

  const pageContentSecondary = (
    <PageContentCell>
      {hasMultipleDebiteurnummers ? (
        <AfisMultipleDebiteurnummersInfo
          isOverigeFacturen={!vestiging?.vestigingsnummer}
        />
      ) : (
        <>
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
        </>
      )}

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
    </>
  );

  return (
    <ThemaPagina
      id={themaId}
      title={vestiging?.title ?? title}
      isError={isThemaPaginaError}
      isPartialError={isPartialError}
      errorAlertContent={pageContentErrorAlert}
      isLoading={!isThemaPaginaError && isThemaPaginaLoading}
      pageLinks={pageLinks}
      breadcrumbs={vestiging && hasMultipleVestigingen ? breadcrumbs : []}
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
            <AfisFacturenTables
              facturenByState={facturenByState}
              tableConfig={facturenTableConfig}
              dependencyErrors={dependencyErrors}
            />
          </>
        )
      }
    />
  );
}
