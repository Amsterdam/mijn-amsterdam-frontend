import { Heading, Link, Paragraph } from '@amsterdam/design-system-react';

import type { ErfpachtDossierFrontend } from '../../../../../../server/services/erfpacht/erfpacht-types.ts';
import type { ErfpachtZaakExcerptFrontend } from '../../../../../../server/services/erfpacht/erfpacht-zaken-types.ts';
import { MaRouterLink } from '../../../../../components/MaLink/MaLink.tsx';
import { PageContentCell } from '../../../../../components/Page/Page.tsx';
import { ThemaPagina } from '../../../../../components/Thema/ThemaPagina.tsx';
import { ThemaPaginaDataView } from '../../../../../components/Thema/ThemaPaginaDataView.tsx';
import { useHTMLDocumentTitle } from '../../../../../hooks/useHTMLDocumentTitle.ts';
import * as afis from '../Afis/Afis-thema-config.ts';
import { AfisFacturenTables } from '../Afis/AfisFacturenTables.tsx';
import {
  filterErfpachtFacturen,
  mapErfpachtFacturen,
} from './Erfpacht-helpers.tsx';
import { listPageParamKind } from './Erfpacht-thema-config.ts';
import { useErfpachtFacturenData } from './useErfpachtFacturenData.hook.ts';
import { useErfpachtThemaData } from './useErfpachtThemaData.hook.tsx';

export function ErfpachtThema() {
  const {
    themaId,
    title,
    isError,
    isLoading,
    tableConfig,
    dossiers,
    zaken,
    themaConfig,
  } = useErfpachtThemaData();
  const {
    facturenByState,
    tableConfig: facturenTableConfig,
    dependencyErrors,
  } = useErfpachtFacturenData();

  useHTMLDocumentTitle(themaConfig.route);

  const zakenTableConfig = tableConfig?.[listPageParamKind.erfpachtZaken];
  const zakenTable = (
    <ThemaPaginaDataView<ErfpachtDossierFrontend | ErfpachtZaakExcerptFrontend>
      title={zakenTableConfig.title}
      zaken={zaken.sort(zakenTableConfig.sort)}
      displayProps={zakenTableConfig.displayProps}
      maxItems={zakenTableConfig.maxItems}
      listPageRoute={zakenTableConfig.listPageRoute}
    />
  );
  const dossiersTableConfig = tableConfig['erfpacht-dossiers'];
  const dossiersTable = (
    <ThemaPaginaDataView<ErfpachtDossierFrontend | ErfpachtZaakExcerptFrontend>
      title={dossiersTableConfig.title}
      zaken={dossiers}
      displayProps={dossiersTableConfig.displayProps}
      maxItems={dossiersTableConfig.maxItems}
      listPageRoute={dossiersTableConfig.listPageRoute}
    />
  );

  return (
    <ThemaPagina
      id={themaId}
      title={title}
      isLoading={isLoading}
      isError={isError}
      pageLinks={themaConfig.pageLinks}
      pageContentTop={
        <>
          {themaConfig.featureToggle.wijzigingsaanvragenActive && (
            <PageContentCell spanWide={8}>
              <Heading size="level-4" level={4}>
                Status van uw aanvraag voor een erfpachtwijziging
              </Heading>
              <Paragraph className="ams-mb-m">
                In het overzicht vindt u de aanvragen die na 12 januari 2026 via
                het online formulier zijn gedaan. Aanvragen per e-mail en
                aanvragen van vóór 12 januari 2026 staan niet in dit overzicht.
              </Paragraph>
              <Paragraph>
                Als u een bevestiging heeft gekregen, hebben wij uw aanvraag
                ontvangen. Heeft u nog een vraag, stuur dan een e-mail naar{' '}
                <Link rel="noreferrer" href="mailto:erfpacht@amsterdam.nl">
                  erfpacht@amsterdam.nl
                </Link>
              </Paragraph>
            </PageContentCell>
          )}
        </>
      }
      pageContentMain={
        <>
          {themaConfig.featureToggle.wijzigingsaanvragenActive && zakenTable}
          {dossiersTable}
          <AfisFacturenTables
            facturenByState={facturenByState}
            tableConfig={facturenTableConfig}
            dependencyErrors={dependencyErrors}
            showIncompleteNotice
            states={['open']}
            factuurFilterFn={filterErfpachtFacturen}
            factuurMapFn={mapErfpachtFacturen}
          />
          <PageContentCell spanWide={8}>
            <MissingFacturenDescription />
          </PageContentCell>
        </>
      }
    />
  );
}

function MissingFacturenDescription() {
  return (
    <>
      <Heading level={3}>Andere erfpachtfacturen</Heading>
      <Paragraph className="ams-mb-m">
        Zoekt u een andere factuur? Kijk dan bij{' '}
        <MaRouterLink href={afis.themaConfig.route.path}>
          {afis.themaConfig.title}
        </MaRouterLink>
        .
      </Paragraph>
      <Heading level={4}>Factuur naar ander adres</Heading>
      <Paragraph className="ams-mb-m">
        Facturen sturen wij altijd naar het adres waar u ingeschreven staat in
        de Basis Registratie Personen (BRP). Het is niet mogelijk dit aan te
        passen.
      </Paragraph>
      <Heading level={4}>U woont of verhuist naar het buitenland</Heading>
      <Paragraph>
        Geef bij een verhuizing naar het buitenland altijd uw nieuwe woonadres
        aan ons door. Stuur daarvoor een e-mail naar{' '}
        <Link
          rel="noreferrer"
          href="mailto:debiteurenadministratie@amsterdam.nl"
        >
          debiteurenadministratie@amsterdam.nl
        </Link>
        . Zet hierin altijd uw debiteurennummer.
      </Paragraph>
    </>
  );
}
