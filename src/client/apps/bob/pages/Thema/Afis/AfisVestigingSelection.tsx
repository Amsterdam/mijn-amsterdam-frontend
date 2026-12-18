import type { ReactNode } from 'react';

import { Alert, Paragraph } from '@amsterdam/design-system-react';

import type { AfisVestiging } from '../../../../../../server/services/afis/afis-types.ts';
import { isError } from '../../../../../../universal/helpers/api.ts';
import { DataView } from '../../../../../components/DataView/DataView.tsx';
import { MaRouterLink } from '../../../../../components/MaLink/MaLink.tsx';
import { PageContentCell } from '../../../../../components/Page/Page.tsx';
import type { DisplayProps } from '../../../../../components/Table/TableV2.types.ts';
import { ThemaPagina } from '../../../../../components/Thema/ThemaPagina.tsx';
import { useHTMLDocumentTitle } from '../../../../../hooks/useHTMLDocumentTitle.ts';
import { useIsLoading } from '../../../../../hooks/useIsLoading.ts';
import {
  AFIS_VESTIGING_SELECTION_TITLE,
  getAfisVestigingPath,
  themaConfig,
} from './Afis-thema-config.ts';
import { getVragenOverFactuurText } from './AfisVragenOverFactuurLink.tsx';
import { useAfisVestigingContext } from './useAfisVestiging.hook.tsx';

const AFIS_COUNT_NOT_AVAILABLE = 'Niet beschikbaar';

type AfisVestigingTableRow = {
  id: string;
  title: string;
  vestiging: ReactNode;
  vestigingsnummer: string;
  aantalFacturen: string;
  aantalOpenstaandeFacturen: string;
};

const vestigingDisplayProps: DisplayProps<AfisVestigingTableRow> = {
  props: {
    vestiging: 'Vestiging',
    vestigingsnummer: 'Vestigingsnummer',
    aantalFacturen: 'Aantal facturen',
    aantalOpenstaandeFacturen: 'Openstaand',
  },
  colWidths: {
    large: ['40%', '20%', '20%', '20%'],
    small: ['100%', '100%', '0', '0'],
  },
  enableMobileListView: true,
};

function displayCount(count: number | null) {
  return count === null ? AFIS_COUNT_NOT_AVAILABLE : String(count);
}

function getVestigingRow(
  vestiging: AfisVestiging,
  next: string | null
): AfisVestigingTableRow {
  const href = getAfisVestigingPath(
    `${themaConfig.route.path}${next ?? ''}`,
    vestiging.id
  );
  return {
    id: vestiging.id,
    title: vestiging.title,
    vestiging: (
      <MaRouterLink
        maVariant="fatNoUnderline"
        title={`Bekijk facturen van ${vestiging.title}`}
        href={href}
      >
        {vestiging.title}
      </MaRouterLink>
    ),
    vestigingsnummer: vestiging.vestigingsnummer ?? '-',
    aantalFacturen: displayCount(vestiging.facturenCount.total),
    aantalOpenstaandeFacturen: displayCount(vestiging.facturenCount.open),
  };
}

type AfisVestigingSelectionProps = {
  /** The destination within the vestiging, from an existing deep link. */
  next: string | null;
};

export function AfisVestigingSelection({ next }: AfisVestigingSelectionProps) {
  const { AFIS, vestigingen } = useAfisVestigingContext();
  const isLoading = useIsLoading(AFIS);

  useHTMLDocumentTitle({
    ...themaConfig.route,
    documentTitle: `${AFIS_VESTIGING_SELECTION_TITLE} | ${themaConfig.title}`,
  });

  const isIncomplete = vestigingen.some(
    (vestiging) => vestiging.failedStates.length > 0
  );

  return (
    <ThemaPagina
      id={themaConfig.id}
      title={AFIS_VESTIGING_SELECTION_TITLE}
      isError={isError(AFIS, false)}
      isLoading={isLoading}
      pageLinks={themaConfig.pageLinks}
      pageContentTop={
        <PageContentCell spanWide={8}>
          <Paragraph className="ams-mb-m">
            Uw bedrijf heeft facturen voor meerdere vestigingen. Kies de
            vestiging waarvan u de facturen en betaalvoorkeuren wilt bekijken.
          </Paragraph>
          {next && (
            <Paragraph className="ams-mb-m">
              Kies een vestiging om verder te gaan naar de pagina die u wilde
              openen.
            </Paragraph>
          )}
          <Paragraph>
            {getVragenOverFactuurText(
              'Vraag over facturen en betaalvoorkeuren'
            )}
          </Paragraph>
        </PageContentCell>
      }
      pageContentMain={
        <PageContentCell>
          {isIncomplete && (
            <Alert
              headingLevel={2}
              heading="Niet alle gegevens beschikbaar"
              className="ams-mb-m"
            >
              Wij kunnen nu niet alle facturen ophalen. Waar een aantal niet
              beschikbaar is, ziet u bij de vestiging &quot;
              {AFIS_COUNT_NOT_AVAILABLE}&quot;.
            </Alert>
          )}
          <DataView
            caption="Vestigingen"
            contentAfterTheCaption={
              <Paragraph size="small" className="ams-mb-m">
                De naam van een vestiging is de naam die bij de gemeente bekend
                is als debiteurnaam. Dit kan afwijken van de naam in het
                Handelsregister van de KVK.
              </Paragraph>
            }
            items={vestigingen.map((vestiging) =>
              getVestigingRow(vestiging, next)
            )}
            displayProps={vestigingDisplayProps}
          />
        </PageContentCell>
      }
    />
  );
}
