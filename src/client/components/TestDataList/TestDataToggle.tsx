import { Button } from '@amsterdam/design-system-react';

import { IS_PRODUCTION } from '../../../universal/config/env.ts';
import { useTestDataVisibility } from './useTestDataVisibility.ts';

export function TestDataToggle({ className }: { className?: string }) {
  const { isVisible, toggleVisibility } = useTestDataVisibility();

  if (IS_PRODUCTION) {
    return null;
  }

  return (
    <Button
      variant="tertiary"
      className={className}
      aria-pressed={isVisible}
      onClick={toggleVisibility}
    >
      {isVisible ? 'Verberg testdata' : 'Toon testdata'}
    </Button>
  );
}
