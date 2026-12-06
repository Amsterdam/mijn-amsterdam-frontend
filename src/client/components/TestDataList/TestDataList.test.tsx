import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('TestDataList', () => {
  test('toggles test data using the labelled icon button', async () => {
    vi.resetModules();
    vi.doMock('../../../universal/config/env.ts', () => ({
      IS_PRODUCTION: false,
    }));
    const { TestDataList } = await import('./TestDataList.tsx');
    const { TestDataToggle } = await import('./TestDataToggle.tsx');
    const user = userEvent.default.setup();

    render(
      <>
        <TestDataToggle />
        <TestDataList rows={[{ label: 'Itemtype', content: 'TEST-CODE' }]} />
      </>
    );

    const toggle = screen.getByRole('button', { name: 'Toon testdata' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('TEST-CODE')).not.toBeInTheDocument();

    await user.click(toggle);

    expect(
      screen.getByRole('button', { name: 'Verberg testdata' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('TEST-CODE')).toBeInTheDocument();

    await user.click(toggle);

    expect(
      screen.getByRole('button', { name: 'Toon testdata' })
    ).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('TEST-CODE')).not.toBeInTheDocument();
  });

  test('shows test data and the explanatory paragraph outside production', async () => {
    vi.resetModules();
    vi.doMock('../../../universal/config/env.ts', () => ({
      IS_PRODUCTION: false,
    }));
    const { TestDataList } = await import('./TestDataList.tsx');
    const { useTestDataVisibility } = await import(
      './useTestDataVisibility.ts'
    );

    render(
      <TestDataList rows={[{ label: 'Itemtype', content: 'TEST-CODE' }]} />
    );

    expect(screen.queryByText('TEST-CODE')).not.toBeInTheDocument();

    act(() => useTestDataVisibility.getState().toggleVisibility());

    expect(screen.getByText('Itemtype')).toBeInTheDocument();
    expect(screen.getByText('TEST-CODE')).toBeInTheDocument();
  });

  test('hides both test data and its toggle in production', async () => {
    vi.resetModules();
    vi.doMock('../../../universal/config/env.ts', () => ({
      IS_PRODUCTION: true,
    }));
    const { TestDataList } = await import('./TestDataList.tsx');
    const { TestDataToggle } = await import('./TestDataToggle.tsx');
    const { useTestDataVisibility } = await import(
      './useTestDataVisibility.ts'
    );
    act(() => useTestDataVisibility.getState().toggleVisibility());

    const { container } = render(
      <>
        <TestDataToggle />
        <TestDataList rows={[{ label: 'Itemtype', content: 'TEST-CODE' }]} />
      </>
    );

    expect(container).toBeEmptyDOMElement();
  });
});
