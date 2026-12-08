import { TestDataToggle } from '../TestDataList/TestDataToggle.tsx';
import { EnvLabel } from './EnvLabel.tsx';
import styles from './HeaderEnvironmentTools.module.scss';

export function HeaderEnvironmentTools({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  return (
    <div
      className={styles.EnvironmentTools}
      role="group"
      aria-label="Testomgeving"
    >
      <EnvLabel showProfileName={isAuthenticated} />
      {isAuthenticated &&
        <TestDataToggle />
        }
    </div>
  );
}
