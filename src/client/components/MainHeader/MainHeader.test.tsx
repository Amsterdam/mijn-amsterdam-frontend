import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { useSmallScreen } from '../../hooks/media.hook.ts';
import { TestDataList } from '../TestDataList/TestDataList.tsx';
import { MainHeader } from './MainHeader.tsx';

vi.mock('../../hooks/media.hook');

describe('<MainHeader />', () => {
  it('Renders unauthenticated header on Dashboard', () => {
    render(
      <BrowserRouter>
        <MainHeader />
      </BrowserRouter>
    );

    expect(
      screen.queryByText('Ga naar de homepage van Mijn Amsterdam')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Toon testdata' })
    ).not.toBeInTheDocument();
  });

  it('Renders authenticated header on Dashboard', () => {
    render(
      <BrowserRouter>
        <MainHeader isAuthenticated={true} />
      </BrowserRouter>
    );

    expect(screen.getByText(/Uitloggen/)).toBeInTheDocument();
    expect(screen.queryByText('Zoeken')).not.toBeInTheDocument();
    expect(screen.getByText('Menu')).toBeInTheDocument();
  });

  it.each([false, true])(
    'shows and hides all test data lists (mobile: %s)',
    async (isMobile) => {
      vi.mocked(useSmallScreen).mockReturnValue(isMobile);
      const user = userEvent.setup();
      render(
        <BrowserRouter>
          <MainHeader isAuthenticated />
          <TestDataList rows={[{ label: 'Itemtype', content: 'TEST-CODE' }]} />
          <TestDataList
            rows={[{ label: 'Product', content: 'TEST-PRODUCT' }]}
          />
        </BrowserRouter>
      );

      expect(screen.queryByText('TEST-CODE')).not.toBeInTheDocument();
      expect(screen.queryByText('TEST-PRODUCT')).not.toBeInTheDocument();

      const tools = isMobile
        ? screen.getByRole('region', { name: 'Testhulpmiddelen' })
        : screen.getByRole('group', { name: 'Testomgeving' });
      const button = within(tools).getByRole('button', {
        name: 'Toon testdata',
      });
      expect(
        screen.getAllByRole('button', { name: 'Toon testdata' })
      ).toHaveLength(1);
      expect(button.closest('a')).toBeNull();
      await user.click(button);

      expect(screen.getByText('TEST-CODE')).toBeInTheDocument();
      expect(screen.getByText('TEST-PRODUCT')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Verberg testdata' })
      ).toHaveAttribute('aria-pressed', 'true');

      await user.click(
        screen.getByRole('button', { name: 'Verberg testdata' })
      );

      expect(screen.queryByText('TEST-CODE')).not.toBeInTheDocument();
      expect(screen.queryByText('TEST-PRODUCT')).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Toon testdata' })
      ).toHaveAttribute('aria-pressed', 'false');
    }
  );
});
