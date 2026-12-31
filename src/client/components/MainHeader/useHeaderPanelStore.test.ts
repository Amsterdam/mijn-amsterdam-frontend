import { describe, expect, it } from 'vitest';

import {
  type HeaderPanel,
  useHeaderPanelStore,
} from './useHeaderPanelStore.ts';

type PanelState = HeaderPanel | null;
type PanelAction = Exclude<
  keyof ReturnType<typeof useHeaderPanelStore.getState>,
  'panel' | 'close'
>;

const initialStates = {
  none: null,
  menu: 'menu',
  search: 'search',
} as const satisfies Record<'none' | HeaderPanel, PanelState>;

const transitions = {
  openPanel: {
    menu: { none: 'menu', menu: 'menu', search: 'menu' },
    search: { none: 'search', menu: 'search', search: 'search' },
  },
  closePanel: {
    menu: { none: null, menu: null, search: 'search' },
    search: { none: null, menu: 'menu', search: null },
  },
  togglePanel: {
    menu: { none: 'menu', menu: null, search: 'menu' },
    search: { none: 'search', menu: 'search', search: null },
  },
} satisfies Record<
  PanelAction,
  Record<HeaderPanel, Record<keyof typeof initialStates, PanelState>>
>;

describe('header panel transitions', () => {
  for (const action of Object.keys(transitions) as PanelAction[]) {
    for (const panel of Object.keys(transitions[action]) as HeaderPanel[]) {
      it.each(Object.entries(initialStates))(
        `${action}('${panel}') from %s`,
        (initialState, initialPanel) => {
          useHeaderPanelStore.setState({ panel: initialPanel });

          useHeaderPanelStore.getState()[action](panel);

          expect(useHeaderPanelStore.getState().panel).toBe(
            transitions[action][panel][
              initialState as keyof typeof initialStates
            ]
          );
        }
      );
    }
  }

  it.each(Object.entries(initialStates))(
    'closes everything from %s',
    (_, panel) => {
      useHeaderPanelStore.setState({ panel });

      useHeaderPanelStore.getState().close();

      expect(useHeaderPanelStore.getState().panel).toBeNull();
    }
  );
});
