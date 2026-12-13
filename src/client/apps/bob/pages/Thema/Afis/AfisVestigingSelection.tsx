import type { ReactNode } from 'react';

import { Paragraph } from '@amsterdam/design-system-react';

import type { AfisVestiging } from '../../../../../../server/services/afis/afis-types.ts';
import { isError } from '../../../../../../universal/helpers/api.ts';
import { MaRouterLink } from '../../../../../components/MaLink/MaLink.tsx';
import { PageContentCell } from '../../../../../components/Page/Page.tsx';
import { TableV2 } from '../../../../../components/Table/TableV2.tsx';
import type { DisplayProps } from '../../../../../components/Table/TableV2.types.ts';
import { ThemaPagina } from '../../../../../components/Thema/ThemaPagina.tsx';
import { useHTMLDocumentTitle } from '../../../../../hooks/useHTMLDocumentTitle.ts';
import { useIsLoading } from '../../../../../hooks/useIsLoading.ts';
import {
  AFIS_VESTIGING_SELECTION_TITLE,
  getAfisVestigingPath,
  themaConfig,
} from './Afis-thema-config.ts';
import { AfisIncompleteAlert, reloadAfisData } from './AfisIncompleteAlert.tsx';
import { getVragenOverFactuurText } from './AfisVragenOverFactuurLink.tsx';
import { useAfisVestigingContext } from './useAfisVestiging.hook.tsx';

export const AFIS_COUNT_NOT_AVAILABLE = 'Niet beschikbaar';

type AfisVestigingTableRow = {
  id: string;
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
    small: ['100%', '0', '0', '0'],
  },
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

/** Lets commercial users with multiple vestigingen choose the vestiging they want to see. */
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
            <AfisIncompleteAlert onRetry={reloadAfisData}>
              Wij kunnen nu niet alle facturen ophalen. Waar een aantal niet
              beschikbaar is, ziet u bij de vestiging &quot;
              {AFIS_COUNT_NOT_AVAILABLE}&quot;.
            </AfisIncompleteAlert>
          )}
          <TableV2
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
