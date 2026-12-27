import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../hooks/media.hook');

async function renderMainHeader({
  isProduction,
  isAuthenticated = false,
}: {
  isProduction: boolean;
  isAuthenticated?: boolean;
}) {
  vi.resetModules();
  vi.doMock('../../../universal/config/env.ts', async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('../../../universal/config/env.ts')
    >()),
    IS_PRODUCTION: isProduction,
  }));
  const [{ MainHeader }, { BrowserRouter }] = await Promise.all([
    import('./MainHeader.tsx'),
    import('react-router'),
  ]);
  render(
    <BrowserRouter>
      <MainHeader isAuthenticated={isAuthenticated} />
    </BrowserRouter>
  );
}

describe('<MainHeader />', () => {
  beforeAll(async () => {
    // Warm the module transform cache before the per-test imports.
    await import('./MainHeader.tsx');
  }, 30000);

  it('Renders unauthenticated header on Dashboard', async () => {
    await renderMainHeader({ isProduction: false });

    expect(
      screen.queryByText('Ga naar de homepage van Mijn Amsterdam')
    ).toBeInTheDocument();
  });

  it('Renders authenticated header on Dashboard', async () => {
    await renderMainHeader({ isProduction: false, isAuthenticated: true });

    expect(screen.getByText(/Uitloggen/)).toBeInTheDocument();
    expect(screen.queryByText('Zoeken')).not.toBeInTheDocument();
    expect(screen.getByText('Menu')).toBeInTheDocument();
  });

  it('renders the test data toggle outside production', async () => {
    await renderMainHeader({ isProduction: false, isAuthenticated: true });

    expect(screen.getByRole('button', { name: 'Toon testdata' })).toBeVisible();
  });

  it('does not render the test data toggle in production', async () => {
    await renderMainHeader({ isProduction: true, isAuthenticated: true });

    expect(
      screen.queryByRole('button', { name: 'Toon testdata' })
    ).not.toBeInTheDocument();
  });
});
