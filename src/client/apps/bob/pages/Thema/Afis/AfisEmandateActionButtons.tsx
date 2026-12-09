import { type ReactElement, useMemo, useState } from 'react';

import {
  ActionGroup,
  Alert,
  Button,
  Link,
  Paragraph,
} from '@amsterdam/design-system-react';
import classNames from 'classnames';

import type {
  AfisEMandateFrontend,
  AfisEMandateSignRequestResponse,
  AfisEMandateStatusChangeResponse,
} from '../../../../../../server/services/afis/afis-types.ts';
import { EMANDATE_STATUS_ACTIVE } from '../../../../../../universal/helpers/afis.ts';
import { delay } from '../../../../../../universal/helpers/utils.ts';
import { DataView } from '../../../../../components/DataView/DataView.tsx';
import { Modal } from '../../../../../components/Modal/Modal.tsx';
import { Spinner } from '../../../../../components/Spinner/Spinner.tsx';
import { trackLinkClick } from '../../../../../hooks/analytics.hook.ts';
import type { BFFApiHook } from '../../../../../hooks/api/useBffApi.ts';
import { useProfileTypeValue } from '../../../../../hooks/useProfileType.ts';
import {
  getFirstOpenTermijnFactuurDateFormatted,
  getOpenstaandBedragFormatted,
  isFactuurInTermijnen,
} from './Afis-helpers.ts';
import { displayPropsStopMandate } from './Afis-thema-config.ts';
import styles from './AfisEmandateActionButtons.module.scss';
import { useAfisFacturenData } from './useAfisThemaData.hook.tsx';

type ActionConfirmationModalProps = {
  confirmationText: ReactElement | string;
  confirmLabel: string;
  title: string;
  onClose: () => void;
  onConfirm: () => void;
};

function ActionConfirmationModal({
  confirmationText,
  confirmLabel,
  onClose,
  onConfirm,
  title,
}: ActionConfirmationModalProps) {
  const confirmationTextNode =
    typeof confirmationText === 'string' ? (
      <Paragraph className="ams-mb-s">{confirmationText}</Paragraph>
    ) : (
      confirmationText
    );
  return (
    <Modal
      title={title}
      isOpen
      showCloseButton
      closeOnEscape
      onClose={onClose}
      pollingQuerySelector="#action-confirmation"
      className={styles.ActionConfirmationModal}
      actions={
        <ActionGroup>
          <Button
            id="action-confirmation"
            onClick={onConfirm}
            variant="primary"
          >
            {confirmLabel}
          </Button>
          <Button variant="tertiary" onClick={onClose}>
            Terug
          </Button>
        </ActionGroup>
      }
    >
      {confirmationTextNode}
    </Modal>
  );
}

type ApiActionButtonProps<T> = {
  api: BFFApiHook<T>;
  fetch: (() => void) | (() => Promise<void>);
  label: string;
  doConfirm: boolean;
  confirmationModal?: Pick<
    ActionConfirmationModalProps,
    'confirmationText' | 'confirmLabel' | 'title'
  >;
};

function ApiActionButton<T>({
  api,
  fetch,
  label,
  doConfirm = false,
  confirmationModal = {
    confirmationText: 'Weet je zeker dat je deze actie wilt uitvoeren?',
    confirmLabel: `Ja`,
    title: 'Bevestig actie',
  },
}: ApiActionButtonProps<T>) {
  const [isConfirmationModalActive, setIsConfirmationModalActive] =
    useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const doFetch = async () => {
    setIsFetching(true);
    await fetch();
    setIsFetching(false);
  };
  return (
    <>
      <Button
        variant="secondary"
        disabled={api.isLoading}
        onClick={
          doConfirm ? () => setIsConfirmationModalActive(true) : () => doFetch()
        }
      >
        {(api.isLoading || isFetching) && <Spinner />}
        {label}
      </Button>
      {isConfirmationModalActive && (
        <ActionConfirmationModal
          confirmationText={confirmationModal.confirmationText}
          confirmLabel={confirmationModal.confirmLabel}
          title={confirmationModal.title}
          onConfirm={() => {
            setIsConfirmationModalActive(false);
            doFetch();
          }}
          onClose={() => {
            setIsConfirmationModalActive(false);
          }}
        />
      )}
    </>
  );
}

export type AfisEMandateActionButtonsProps = {
  eMandate: AfisEMandateFrontend;
  redirectUrlApi: BFFApiHook<AfisEMandateSignRequestResponse | null> & {
    requestRedirectUrl: (isActive: boolean) => void;
  };
  deactivateApi: BFFApiHook<AfisEMandateStatusChangeResponse | null>;
};

export function AfisEMandateActionButtons({
  eMandate,
  redirectUrlApi,
  deactivateApi,
}: AfisEMandateActionButtonsProps) {
  const profileType = useProfileTypeValue();
  const isActive = eMandate.status === EMANDATE_STATUS_ACTIVE;
  const fetchAndRedirect = (() => {
    let isWaiting = false;
    return async () => {
      if (eMandate.signRequestUrl && !isWaiting) {
        isWaiting = true;
        trackLinkClick(
          'AfisEMandateActionButtons',
          eMandate.signRequestUrl,
          'Activeren',
          profileType
        );
        await delay(300); // Add slight delay to ensure the analytics event is sent before the redirect happens
        isWaiting = false;
      }
      return redirectUrlApi.requestRedirectUrl(isActive);
    };
  })();
  return (
    <>
      {eMandate.signRequestUrl && !isActive && (
        <ApiActionButton
          api={redirectUrlApi}
          fetch={fetchAndRedirect}
          label="Activeren"
          doConfirm={false}
        />
      )}
      {eMandate.deactivateUrl && isActive && (
        <ApiDeactivateButton
          deactivateApi={deactivateApi}
          eMandate={eMandate}
        />
      )}
    </>
  );
}

function ApiDeactivateButton({
  deactivateApi,
  eMandate,
}: {
  deactivateApi: BFFApiHook<AfisEMandateStatusChangeResponse | null>;
  eMandate: AfisEMandateFrontend;
}) {
  const profileType = useProfileTypeValue();
  const { facturenByState } = useAfisFacturenData();
  const confirmationModalProps = useMemo(() => {
    const openFacturen = facturenByState?.open?.facturen ?? [];
    const facturenByEmandateId = openFacturen
      .filter((factuur) => factuur.eMandateId === eMandate.eMandateIdSource)
      .map((factuur) => ({
        ...factuur,
        amountOriginalFormatted: getOpenstaandBedragFormatted(factuur),
        paymentDueDateFormatted:
          getFirstOpenTermijnFactuurDateFormatted(factuur),
      }));
    const hasFactuurInTermijnen =
      facturenByEmandateId.some(isFactuurInTermijnen);

    return {
      title: 'Stopzetten incassomachtiging',
      confirmationText: (
        <>
          <Paragraph className="ams-mb-s">
            Het kan tot 24 uur duren voordat de stopzetting is verwerkt.
            Gedurende deze tijd kan er nog een incasso plaatsvinden.
          </Paragraph>
          {!!facturenByEmandateId.length && (
            <Alert
              headingLevel={4}
              severity="warning"
              heading="Let op"
              className={classNames('ams-mb-m', styles.FacturenAlert)}
            >
              <Paragraph className="ams-mb-s">
                Als u de automatische incasso stopt, moet u zelf de openstaande
                facturen betalen. Hieronder ziet u welke facturen niet meer
                automatisch van uw rekening worden afgeschreven.
              </Paragraph>
              {hasFactuurInTermijnen && (
                <Paragraph className="ams-mb-s">
                  Een factuur die in termijnen wordt betaald, betaalt u dan in
                  één keer. Het bedrag in de lijst is wat nog openstaat. Wilt u
                  toch in delen betalen? Vraag dan een betalingsregeling aan via{' '}
                  <Link
                    rel="noreferrer"
                    href="mailto:debiteurenadministratie@amsterdam.nl"
                  >
                    debiteurenadministratie@amsterdam.nl
                  </Link>
                  .
                </Paragraph>
              )}
              <DataView
                className={styles.FacturenAlertDataView}
                items={facturenByEmandateId}
                displayProps={displayPropsStopMandate}
              />
            </Alert>
          )}
          {!facturenByEmandateId.length && (
            <>
              <Paragraph className="ams-mb-s">
                Weet je zeker dat je deze incassomachtiging wilt stopzetten?
              </Paragraph>
              <Paragraph className="ams-mb-s">
                De incassomachtiging wordt dan niet meer gebruikt.
              </Paragraph>
            </>
          )}
          <Paragraph className="ams-mb-s">
            Je kunt de incassomachtiging later opnieuw activeren voor nieuwe
            facturen.
          </Paragraph>
        </>
      ),
      confirmLabel: 'Ja, stopzetten',
    };
  }, [eMandate.eMandateIdSource, facturenByState?.open?.facturen]);

  return (
    <ApiActionButton
      api={deactivateApi}
      fetch={async () => {
        if (eMandate.deactivateUrl) {
          trackLinkClick(
            'ApiDeactivateButton',
            eMandate.deactivateUrl,
            'Stopzetten',
            profileType
          );
          await delay(300); // Add slight delay to ensure the analytics event is sent before the redirect happens
        }
        return deactivateApi.fetch();
      }}
      label="Stopzetten"
      doConfirm
      confirmationModal={confirmationModalProps}
    />
  );
}
