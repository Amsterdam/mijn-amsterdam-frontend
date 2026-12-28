import { Paragraph } from '@amsterdam/design-system-react';

import type {
  AfisFactuurState,
  AfisFactuurStateFrontend,
} from '../../../../../../server/services/afis/afis-types.ts';
import { entries } from '../../../../../../universal/helpers/utils.ts';
import { ThemaPaginaDataView } from '../../../../../components/Thema/ThemaPaginaDataView.tsx';
import type { AfisFactuurFrontend } from './Afis-thema-config.ts';
import { AfisDisclaimerOvergedragenFacturen } from './AfisThema.tsx';
import { VragenOverFactuurLink } from './AfisVragenOverFactuurLink.tsx';
import type { AfisFacturenData } from './useAfisThemaData.hook.tsx';

type FacturenTablesProps = {
  facturenByState: AfisFacturenData['facturenByState'];
  tableConfig: AfisFacturenData['tableConfig'];
  dependencyErrors: AfisFacturenData['dependencyErrors'];
  showIncompleteNotice?: boolean;
  states?: AfisFactuurStateFrontend[];
  factuurFilterFn?: (
    factuur: AfisFactuurFrontend,
    state?: AfisFactuurState
  ) => boolean;
  factuurMapFn?: (
    factuur: AfisFactuurFrontend,
    state?: AfisFactuurState
  ) => AfisFactuurFrontend;
};

export function AfisFacturenTables({
  facturenByState,
  tableConfig,
  dependencyErrors,
  showIncompleteNotice = false,
  states,
  factuurFilterFn,
  factuurMapFn,
}: FacturenTablesProps) {
  return entries(tableConfig)
    .filter(([state]) => states?.includes(state) ?? true)
    .map(
      ([
        state,
        { title, displayProps, maxItems, listPageLinkLabel, listPageRoute },
      ]) => {
        let totalItems = facturenByState?.[state]?.count ?? 0;
        let facturen = facturenByState?.[state]?.facturen ?? [];
        if (factuurFilterFn && facturen.length) {
          facturen = facturen.filter((factuur) =>
            factuurFilterFn(factuur, state)
          );
          totalItems = facturen.length;
        }
        if (factuurMapFn && facturen.length) {
          facturen = facturen.map((factuur) => factuurMapFn(factuur, state));
        }
        let contentAfterTheTitle = null;
        if (showIncompleteNotice && dependencyErrors[state]) {
          contentAfterTheTitle = (
            <Paragraph className="ams-mb-m">
              Niet alle facturen kunnen nu getoond worden. Probeer het later
              opnieuw.
            </Paragraph>
          );
        } else if (state === 'overgedragen' && facturen.length) {
          contentAfterTheTitle = <AfisDisclaimerOvergedragenFacturen />;
        } else if (state === 'afgehandeld') {
          contentAfterTheTitle = (
            <Paragraph className="ams-mb-m">
              Afgehandelde facturen van vóór 1 januari 2025 kunnen wij hier niet
              laten zien.
              <br />
              Heeft u vragen over deze of andere facturen? Stuur dan een e-mail
              naar{' '}
              <VragenOverFactuurLink mailSubject="Vraag over factuur [factuurnummer]" />
              .
            </Paragraph>
          );
        }
        return (
          <ThemaPaginaDataView<AfisFactuurFrontend>
            key={state}
            title={title}
            contentAfterTheTitle={contentAfterTheTitle}
            zaken={facturen}
            displayProps={displayProps}
            maxItems={maxItems}
            totalItems={totalItems}
            listPageLinkLabel={listPageLinkLabel}
            listPageRoute={listPageRoute}
          />
        );
      }
    )
    .filter(Boolean);
}
