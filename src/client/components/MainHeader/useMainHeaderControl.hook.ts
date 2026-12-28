import { useCallback, useEffect, useRef, useState } from 'react';

import { useLocation } from 'react-router';

import { useKeyUp } from '../../hooks/useKey.ts';
import { useDisplayLiveSearch } from '../Search/useSearch.tsx';
import { useHeaderPanelStore } from './useHeaderPanelStore.ts';

export function useMainHeaderControl() {
  const {
    panel,
    openMenu,
    openSearch,
    closeMenu,
    close: closeMenuAndSearch,
  } = useHeaderPanelStore();
  const isMainMenuOpen = panel === 'menu';
  const isSearchActive = panel === 'search';
  const location = useLocation();

  const [headerHeight, setHeaderHeight] = useState(0);
  const isDisplayLiveSearch = useDisplayLiveSearch();

  const ref = useRef<HTMLElement | null>(null);

  const onMenuOpenChange = useCallback(
    (isOpen: boolean) => {
      if (isOpen) {
        openMenu();
      } else {
        closeMenu();
      }
    },
    [openMenu, closeMenu]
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
      !isSearchActive &&
      isDisplayLiveSearch &&
      !(
        event.target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA'].includes(event.target.tagName)
      )
    ) {
      openSearch();
    }
  });

  // Set the header height when the main menu is open, use the timeout to ensure the height is correct (height will be determined at the end of the current event loop).
  useEffect(() => {
    if (isMainMenuOpen) {
      setTimeout(() => {
        const headerHeight = ref.current?.getBoundingClientRect().height;
        setHeaderHeight(headerHeight || 0);
      }, 0);
    }
  }, [isMainMenuOpen]);

  return {
    ref,
    isMainMenuOpen,
    isSearchActive,
    headerHeight,
    closeMenuAndSearch,
    onMenuOpenChange,
  };
}
