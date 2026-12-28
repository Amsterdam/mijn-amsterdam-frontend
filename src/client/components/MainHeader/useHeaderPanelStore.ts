import { create } from 'zustand';

type HeaderPanel = 'closed' | 'menu' | 'search';

type HeaderPanelStore = {
  panel: HeaderPanel;
  openMenu: () => void;
  openSearch: () => void;
  toggleSearch: () => void;
  closeMenu: () => void;
  closeSearch: () => void;
  close: () => void;
};

export const useHeaderPanelStore = create<HeaderPanelStore>((set) => ({
  panel: 'closed',
  openMenu: () => set({ panel: 'menu' }),
  openSearch: () => set({ panel: 'search' }),
  toggleSearch: () =>
    set((state) => ({
      panel: state.panel === 'search' ? 'closed' : 'search',
    })),
  closeMenu: () =>
    set((state) => (state.panel === 'menu' ? { panel: 'closed' } : state)),
  // Search also closes on unmount, which must not close a newly opened menu.
  closeSearch: () =>
    set((state) => (state.panel === 'search' ? { panel: 'closed' } : state)),
  close: () => set({ panel: 'closed' }),
}));
