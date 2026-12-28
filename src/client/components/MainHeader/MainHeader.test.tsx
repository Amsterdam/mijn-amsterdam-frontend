import type { ReactNode } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import { categoryMenuItems } from '../MainMenu/MainMenu.constants.ts';
import { MAIN_MENU_ID } from '../MainMenu/MainMenu.tsx';
import { MaRouterLink } from '../MaLink/MaLink.tsx';
import styles from './MainHeader.module.scss';
import { MainHeader } from './MainHeader.tsx';

const mocks = vi.hoisted(() => ({
  IS_PRODUCTION: false,
}));

vi.mock('../../hooks/media.hook');

vi.mock('../../../universal/config/env.ts', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../../../universal/config/env.ts')
  >()),
  get IS_PRODUCTION() {
    return mocks.IS_PRODUCTION;
  },
}));

function renderMainHeader({
  isProduction,
  isAuthenticated = false,
  children,
  initialPath = '/',
}: {
  isProduction: boolean;
  isAuthenticated?: boolean;
  children?: ReactNode;
  initialPath?: string;
}) {
  mocks.IS_PRODUCTION = isProduction;
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <MainHeader isAuthenticated={isAuthenticated} />
      {children}
    </MemoryRouter>
  );
}

describe('<MainHeader />', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('Renders unauthenticated header on Dashboard', () => {
    renderMainHeader({ isProduction: false });

    expect(
      screen.queryByText('Ga naar de homepage van Mijn Amsterdam')
    ).toBeInTheDocument();
  });

  it('Renders authenticated header on Dashboard', () => {
    renderMainHeader({ isProduction: false, isAuthenticated: true });

    expect(screen.getByText(/Uitloggen/)).toBeInTheDocument();
    expect(screen.queryByText('Zoeken')).not.toBeInTheDocument();
    expect(screen.getByText('Menu')).toBeInTheDocument();
  });

  it('renders the test data toggle outside production', () => {
    renderMainHeader({ isProduction: false, isAuthenticated: true });

    expect(screen.getByRole('button', { name: 'Toon testdata' })).toBeVisible();
  });

  it('does not render the test data toggle in production', () => {
    renderMainHeader({ isProduction: true, isAuthenticated: true });

    expect(
      screen.queryByRole('button', { name: 'Toon testdata' })
    ).not.toBeInTheDocument();
  });

  it.each([categoryMenuItems[1], categoryMenuItems[3]])(
    'closes the menu after clicking a menu link to $to',
    ({ title }) => {
      renderMainHeader({ isProduction: true, isAuthenticated: true });

      const menuButton = screen.getByRole('button', {
        hidden: true,
        expanded: false,
      });
      fireEvent.click(menuButton);
      expect(menuButton).toHaveAttribute('aria-expanded', 'true');

      fireEvent.click(screen.getByRole('link', { name: title }));

      expect(menuButton).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(menuButton);
      expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    }
  );

  it('closes the menu when navigating outside the menu', () => {
    renderMainHeader({
      isProduction: true,
      isAuthenticated: true,
      children: (
        <MaRouterLink href="/andere-pagina">Andere pagina</MaRouterLink>
      ),
    });

    const menuButton = screen.getByRole('button', {
      hidden: true,
      expanded: false,
    });
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('link', { name: 'Andere pagina' }));

    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the menu with Escape', () => {
    renderMainHeader({ isProduction: true, isAuthenticated: true });

    const menuButton = screen.getByRole('button', {
      hidden: true,
      expanded: false,
    });
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');

    fireEvent.keyUp(window, { key: 'Escape' });

    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('ignores non-link menu clicks but still closes from the overlay or menu button', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ height: 320 })
    );
    const { container } = renderMainHeader({
      isProduction: true,
      isAuthenticated: true,
    });
    const menuButton = screen.getByRole('button', {
      hidden: true,
      expanded: false,
    });
    fireEvent.click(menuButton);

    const heading = screen.getByRole('heading', { name: 'Categorieën' });
    fireEvent.click(heading);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');

    const menu = heading.closest(`#${MAIN_MENU_ID}`);
    assert(menu);
    fireEvent.click(menu);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');

    const overlay = container.querySelector(`.${styles.MainMenuOverlay}`);
    assert(overlay);
    fireEvent.click(overlay);
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuButton);
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('positions the overlay immediately on opening and follows later resizes', () => {
    let headerHeight = 320;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const isExpanded = this.querySelector('[aria-expanded="true"]');
        return DOMRect.fromRect({ height: isExpanded ? headerHeight : 115 });
      }
    );
    const notifyResize = vi.fn<() => void>();
    vi.stubGlobal(
      'ResizeObserver',
      class extends ResizeObserver {
        constructor(callback: ResizeObserverCallback) {
          super(callback);
          notifyResize.mockImplementation(() => callback([], this));
        }
      }
    );

    const { container } = renderMainHeader({
      isProduction: true,
      isAuthenticated: true,
    });
    const menuButton = screen.getByRole('button', {
      hidden: true,
      expanded: false,
    });
    fireEvent.click(menuButton);

    const overlay = container.querySelector(`.${styles.MainMenuOverlay}`);
    expect(overlay).toHaveStyle({ top: '320px' });

    headerHeight = 480;
    act(() => notifyResize());

    expect(overlay).toHaveStyle({ top: '480px' });

    fireEvent.click(menuButton);
    headerHeight = 400;
    fireEvent.click(menuButton);

    expect(container.querySelector(`.${styles.MainMenuOverlay}`)).toHaveStyle({
      top: '400px',
    });
  });

  it('switches between menu and search without opening both', () => {
    renderMainHeader({
      isProduction: true,
      isAuthenticated: true,
      initialPath: '/alle-berichten',
    });

    const menuButton = screen.getByRole('button', {
      hidden: true,
      expanded: false,
    });
    fireEvent.click(menuButton);
    fireEvent.click(screen.getByRole('link', { name: 'Zoeken' }));

    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('textbox')).toBeInTheDocument();

    fireEvent.click(menuButton);

    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Zoeken' }));
    fireEvent.click(screen.getByRole('link', { name: 'Zoeken sluiten' }));

    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it.each(['Escape', 'navigation'])(
    'closes keyboard-activated search on %s',
    (event) => {
      renderMainHeader({
        isProduction: true,
        isAuthenticated: true,
        initialPath: '/alle-berichten',
        children: (
          <MaRouterLink href="/andere-pagina">Andere pagina</MaRouterLink>
        ),
      });

      fireEvent.click(
        screen.getByRole('button', { hidden: true, expanded: false })
      );
      fireEvent.keyUp(window, { key: 'z' });

      expect(screen.getByRole('textbox')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { hidden: true, expanded: false })
      ).toBeInTheDocument();

      if (event === 'Escape') {
        fireEvent.keyUp(window, { key: 'Escape' });
      } else {
        fireEvent.click(screen.getByRole('link', { name: 'Andere pagina' }));
      }

      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(document.body).not.toHaveClass('is-typeAheadActive');
    }
  );
});
