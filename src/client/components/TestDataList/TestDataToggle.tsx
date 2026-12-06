import { IconButton } from '@amsterdam/design-system-react';
import {
  EyeClosedIcon,
  EyeOpenIcon,
} from '@amsterdam/design-system-react-icons';

import { IS_PRODUCTION } from '../../../universal/config/env.ts';
import styles from './TestDataToggle.module.scss';
import { useTestDataVisibility } from './useTestDataVisibility.ts';

export function TestDataToggle() {
  const { isVisible, toggleVisibility } = useTestDataVisibility();

  if (IS_PRODUCTION) {
    return null;
  }

  return (
    <IconButton
      className={styles.TestDataToggle}
      svg={isVisible ? EyeClosedIcon : EyeOpenIcon}
      aria-pressed={isVisible}
      onClick={toggleVisibility}
      title={isVisible ? 'Verberg testdata' : 'Toon testdata'}
      label={isVisible ? 'Verberg testdata' : 'Toon testdata'}
      size="small"
    />
  );
}
