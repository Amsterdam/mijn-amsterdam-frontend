import { Alert, Link, Paragraph } from '@amsterdam/design-system-react';

import type { AfisEMandateFrontend } from '../../../../../../server/services/afis/afis-types.ts';
import type {
  Row,
  RowSet,
} from '../../../../../components/Datalist/Datalist.tsx';
import { MaRouterLink } from '../../../../../components/MaLink/MaLink.tsx';
import { useBffApi } from '../../../../../hooks/api/useBffApi.ts';
import {
  generateApiUrl,
  getFirstOpenTermijnFactuurDateFormatted,
  getOpenstaandBedragFormatted,
  isFactuurInTermijnen,
} from './Afis-helpers.ts';
import {
  type AfisFactuurFrontend,
  EMANDATE_STATUS_ACTIVE,
  themaConfig,
} from './Afis-thema-config.ts';
import { useAfisFacturenData } from './useAfisThemaData.hook.tsx';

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

/**
 * Mandates of the account that owns the invoice. Within a vestiging this is not necessarily the account whose
 * payment preferences are shown, so the mandate is only linked when it is that account.
 */
function useFactuurEMandates(factuur?: AfisFactuurFrontend) {
  const { businessPartnerIdEncrypted } = useAfisFacturenData();
  // Same reference as betaalvoorkeuren, so both share one cache and a stopped mandate shows here too.
  const isPaymentPreferencesAccount =
    !!factuur?.accountContext?.isPaymentPreferencesAccount &&
    !!businessPartnerIdEncrypted;
  const ownerEncrypted = isPaymentPreferencesAccount
    ? businessPartnerIdEncrypted
    : (factuur?.accountContext?.businessPartnerIdEncrypted ??
      businessPartnerIdEncrypted);
  const isEnabled =
    themaConfig.featureToggle.emandates.active && !!factuur?.eMandateId;
  const api = useBffApi<AfisEMandateFrontend[]>(
    isEnabled ? generateApiUrl(ownerEncrypted, 'AFIS_EMANDATES') : null,
    { fetchImmediately: isEnabled }
  );
  return {
    eMandates: api.data?.content ?? [],
    isLoading: api.isLoading || (isEnabled && api.isPristine),
    // Without an owner we cannot look up the mandate, treat it as unavailable rather than inactive.
    isError: api.isError || (isEnabled && !ownerEncrypted),
    canLinkToEMandate:
      !factuur?.accountContext ||
      factuur.accountContext.isPaymentPreferencesAccount,
  };
}

export function useAfisEmandateFactuurReferenceContent(
  factuur?: AfisFactuurFrontend
): null | { rows: Array<RowSet | Row>; isActive: boolean | null } {
  const { eMandates, isLoading, isError, canLinkToEMandate } =
    useFactuurEMandates(factuur);
  const eMandateId = factuur?.eMandateId;

  if (!eMandateId || !factuur) {
    return null;
  }

  if (isLoading || isError) {
    return {
      // Status unknown: neither show the mandate as active nor as stopped.
      isActive: null,
      rows: [
        {
          rows: [
            {
              label: 'Incassomachtiging kenmerk',
              content: eMandateId,
            },
            {
              label: 'Incassomachtiging status',
              content: isLoading
                ? 'Laden...'
                : 'Niet beschikbaar. Wij kunnen de status van deze incassomachtiging nu niet tonen.',
            },
          ],
        },
      ],
    };
  }

  const hasDeelBetalingen = isFactuurInTermijnen(factuur);

  let eMandate: AfisEMandateFrontend | null =
    eMandates.find(
      (mandate) =>
        mandate.eMandateIdSource === eMandateId ||
        mandate.history.some(
          (historyItem) => historyItem.eMandateIdSource === eMandateId
        )
    ) ?? null;

  if (eMandate !== null && eMandate?.eMandateIdSource !== eMandateId) {
    const eMandateHistoric = eMandate.history.find(
      (historyItem) => historyItem.eMandateIdSource === eMandateId
    );
    eMandate = {
      ...eMandate,
      ...eMandateHistoric,
    };
  }
  const isActive = eMandate?.status === EMANDATE_STATUS_ACTIVE;

  const rows: Array<RowSet | Row> = [
    {
      rows: [
        {
          label: 'Incassomachtiging kenmerk',
          content:
            eMandate && canLinkToEMandate ? (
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
          isVisible: isActive === true,
        },
      ],
      isVisible: !!eMandateId,
    },
    {
      isVisible: isActive === false,
      label: <span className="ams-visually-hidden">Betalingswijze</span>,
      content: (
        <Alert
          heading="Let op! Deze automatische incasso is gestopt. Betaal de factuur zelf via uw bank:"
          headingLevel={4}
          severity="warning"
        >
          <Paragraph>
            Maak het bedrag van {getOpenstaandBedragFormatted(factuur)} vóór de
            vervaldatum {getFirstOpenTermijnFactuurDateFormatted(factuur)} over.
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
  ];

  return { rows, isActive };
}
