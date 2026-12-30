import { useCallback, useEffect, useState } from 'react';

import { useLocation } from 'react-router';

import { useComponentSize } from '../../hooks/useComponentSize.ts';
import { useKeyUp } from '../../hooks/useKey.ts';
import { useDisplayLiveSearch } from '../Search/useSearch.tsx';
import { useHeaderPanelStore } from './useHeaderPanelStore.ts';

export function useMainHeaderControl() {
  const {
    panel,
    openPanel,
    closePanel,
    close: closeMenuAndSearch,
  } = useHeaderPanelStore();
  const isMainMenuOpen = panel === 'menu';
  const isSearchActive = panel === 'search';
  const location = useLocation();

  const [headerElement, setHeaderElement] = useState<HTMLElement | null>(null);

  const { height: headerHeight } = useComponentSize(
    isMainMenuOpen ? headerElement : null
  );
  const isDisplayLiveSearch = useDisplayLiveSearch();

  const handleMenuOpenChange = useCallback(
    (isOpen: boolean) => {
      if (isOpen) {
        openPanel('menu');
      } else {
        closePanel('menu');
      }
    },
    [openPanel, closePanel]
  );

  useKeyUp((event) => {
    if (event.key === 'Escape') {
      closeMenuAndSearch();
    }
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: Close the active panel whenever the route changes.
  useEffect(() => {
    closeMenuAndSearch();
  }, [location, closeMenuAndSearch]);

  // Open the search when the 'z' key is pressed
  useKeyUp((event) => {
    if (
      event.key === 'z' &&
      isDisplayLiveSearch &&
      !(
        event.target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA'].includes(event.target.tagName)
      )
    ) {
      openPanel('search');
    }
  });

  return {
    ref: setHeaderElement,
    isMainMenuOpen,
    isSearchActive,
    headerHeight,
    closeMenuAndSearch,
    handleMenuOpenChange,
  };
}
