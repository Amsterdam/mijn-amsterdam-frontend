import { Alert, Link, Paragraph } from '@amsterdam/design-system-react';

import type { AfisEMandateFrontend } from '../../../../../../server/services/afis/afis-types.ts';
import {
  EMANDATE_STATUS_ACTIVE,
  isEmandateActive,
} from '../../../../../../universal/helpers/afis.ts';
import type {
  Row,
  RowSet,
} from '../../../../../components/Datalist/Datalist.tsx';
import { MaRouterLink } from '../../../../../components/MaLink/MaLink.tsx';
import {
  getFirstOpenTermijnFactuurDateFormatted,
  getOpenstaandBedragFormatted,
  isFactuurInTermijnen,
} from './Afis-helpers.ts';
import type { AfisFactuurFrontend } from './Afis-thema-config.ts';
import { useAfisEMandatesApi } from './useAfisEmandatesApi.tsx';

export function AfisEmandateFactuurReference({
  eMandate,
}: {
  eMandate: AfisEMandateFrontend;
}) {
  return (
    <MaRouterLink
      href={`${eMandate.link.to}${eMandate.status !== EMANDATE_STATUS_ACTIVE ? '#eerdere-emandaten' : ''}`}
    >
      {eMandate.eMandateIdSource}
    </MaRouterLink>
  );
}

function AfisEmandateFactuurStatus({
  eMandate,
}: {
  eMandate: AfisEMandateFrontend;
}) {
  return eMandate.status !== EMANDATE_STATUS_ACTIVE &&
    eMandate.dateValidToFormatted
    ? `Niet actief - gestopt op ${eMandate.dateValidToFormatted}.`
    : `Actief sinds ${eMandate.dateValidFromFormatted}.`;
}

function getAfisEmandateForFactuur(
  eMandateId: AfisFactuurFrontend['eMandateId'] | undefined,
  eMandates: AfisEMandateFrontend[]
): AfisEMandateFrontend | null {
  if (!eMandateId) {
    return null;
  }

  const mandate = eMandates.find(
    (item) =>
      item.eMandateIdSource === eMandateId ||
      item.history.some(
        (historyItem) => historyItem.eMandateIdSource === eMandateId
      )
  );

  if (!mandate || mandate.eMandateIdSource === eMandateId) {
    return mandate ?? null;
  }

  const historicMandate = mandate.history.find(
    (item) => item.eMandateIdSource === eMandateId
  );

  return historicMandate ? { ...mandate, ...historicMandate } : mandate;
}

export function useAfisEmandateFactuurReferenceContent(
  eMandateId?: AfisFactuurFrontend['eMandateId'],
  factuur?: AfisFactuurFrontend
): null | { rows: Array<RowSet | Row>; isActive: boolean } {
  const { eMandates } = useAfisEMandatesApi();
  if (!eMandateId || !factuur) {
    return null;
  }

  const hasDeelBetalingen = isFactuurInTermijnen(factuur);
  const eMandate = getAfisEmandateForFactuur(eMandateId, eMandates);
  const isActive =
    !!eMandate && isEmandateActive(eMandate.status, eMandate.dateValidTo);

  return {
    isActive,
    rows: [
      {
        rows: [
          {
            label: 'Incassomachtiging kenmerk',
            content: eMandate ? (
              <AfisEmandateFactuurReference eMandate={eMandate} />
            ) : (
              eMandateId
            ),
          },
          {
            label: 'Incassomachtiging status',
            content: eMandate ? (
              <AfisEmandateFactuurStatus eMandate={eMandate} />
            ) : (
              'Niet meer actief'
            ),
          },
        ],
        isVisible: !!eMandateId,
      },
      {
        isVisible: !isActive,
        label: <span className="ams-visually-hidden">Betalingswijze</span>,
        content: (
          <Alert
            heading="Let op! Deze automatische incasso is gestopt. Betaal de factuur zelf via uw bank:"
            headingLevel={4}
            severity="warning"
          >
            <Paragraph>
              Maak het bedrag van {getOpenstaandBedragFormatted(factuur)} vóór
              de vervaldatum {getFirstOpenTermijnFactuurDateFormatted(factuur)}{' '}
              over.
              <br />
              <ul>
                <li>Het rekeningnummer dat bovenaan de factuur staat.</li>
                <li>Vermeld het factuurnummer dat op de factuur staat.</li>
              </ul>
              {hasDeelBetalingen && (
                <>
                  <br />
                  Wilt u toch in delen betalen? Vraag dan een betalingsregeling
                  aan via:{' '}
                  <Link href="mailto:debiteurenadministratie@amsterdam.nl">
                    debiteurenadministratie@amsterdam.nl
                  </Link>
                  .
                </>
              )}
            </Paragraph>
          </Alert>
        ),
      },
    ],
  };
}
