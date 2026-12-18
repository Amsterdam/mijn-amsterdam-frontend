import type { ReactNode } from 'react';

import { Alert, Paragraph } from '@amsterdam/design-system-react';

type AfisIncompleteAlertProps = {
  children: ReactNode;
  heading?: string;
};

export function AfisIncompleteAlert({
  children,
  heading = 'Niet alle gegevens beschikbaar',
}: AfisIncompleteAlertProps) {
  return (
    <Alert
      severity="warning"
      heading={heading}
      headingLevel={2}
      className="ams-mb-m"
    >
      <Paragraph>{children}</Paragraph>
    </Alert>
  );
}
