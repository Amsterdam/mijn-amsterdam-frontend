import { create } from 'zustand';

export type HeaderPanel = 'menu' | 'search';

type HeaderPanelStore = {
  panel: HeaderPanel | null;
  openPanel: (panel: HeaderPanel) => void;
  closePanel: (panel: HeaderPanel) => void;
  togglePanel: (panel: HeaderPanel) => void;
  close: () => void;
};

export const useHeaderPanelStore = create<HeaderPanelStore>((set) => ({
  panel: null,
  openPanel: (panel) =>
    set((state) => (state.panel === panel ? state : { panel })),
  closePanel: (panel) =>
    set((state) => (state.panel !== panel ? state : { panel: null })),
  togglePanel: (panel) =>
    set((state) => ({
      panel: state.panel !== panel ? panel : null,
    })),
  close: () => set(() => ({ panel: null })),
}));
