import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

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
}: {
  isProduction: boolean;
  isAuthenticated?: boolean;
}) {
  mocks.IS_PRODUCTION = isProduction;
  render(
    <BrowserRouter>
      <MainHeader isAuthenticated={isAuthenticated} />
    </BrowserRouter>
  );
}

describe('<MainHeader />', () => {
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
});
