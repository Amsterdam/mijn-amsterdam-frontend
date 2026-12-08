import { Button } from '@amsterdam/design-system-react';

import { IS_PRODUCTION } from '../../../universal/config/env.ts';
import styles from './TestDataToggle.module.scss';
import { useTestDataVisibility } from './useTestDataVisibility.ts';

export function TestDataToggle() {
  const { isVisible, toggleVisibility } = useTestDataVisibility();

  if (IS_PRODUCTION) {
    return null;
  }

  return (
    <Button
      aria-pressed={isVisible}
      className={styles.TestDataToggle}
      onClick={toggleVisibility}
      title={isVisible ? 'Verberg testdata' : 'Toon testdata'}
      variant="tertiary"
    >
      {isVisible ? 'Verberg testdata' : 'Toon testdata'}
    </Button>
  );
}
