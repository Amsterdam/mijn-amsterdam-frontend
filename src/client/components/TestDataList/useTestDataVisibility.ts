import { create } from 'zustand';

type TestDataVisibilityStore = {
  isVisible: boolean;
  toggleVisibility: () => void;
};

export const useTestDataVisibility = create<TestDataVisibilityStore>((set) => ({
  isVisible: false,
  toggleVisibility: () => set((state) => ({ isVisible: !state.isVisible })),
}));
