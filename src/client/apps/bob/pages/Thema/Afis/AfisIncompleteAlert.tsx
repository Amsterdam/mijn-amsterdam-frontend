import type { ReactNode } from 'react';

import { Alert, Button, Paragraph } from '@amsterdam/design-system-react';

type AfisIncompleteAlertProps = {
  children: ReactNode;
  heading?: string;
  onRetry?: () => void;
};

/** Content from the AFIS stream (loaded at login) can only be retried by loading the page again. */
export function reloadAfisData() {
  window.location.reload();
}

/** Marks content that could only be retrieved partially, with an optional retry action. */
export function AfisIncompleteAlert({
  children,
  heading = 'Niet alle gegevens beschikbaar',
  onRetry,
}: AfisIncompleteAlertProps) {
  return (
    <Alert
      severity="warning"
      heading={heading}
      headingLevel={2}
      className="ams-mb-m"
    >
      <Paragraph className={onRetry ? 'ams-mb-s' : undefined}>
        {children}
      </Paragraph>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Opnieuw proberen
        </Button>
      )}
    </Alert>
  );
}
