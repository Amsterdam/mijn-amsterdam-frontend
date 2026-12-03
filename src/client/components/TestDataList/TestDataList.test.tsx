import { act, render, screen } from '@testing-library/react';

describe('TestDataList', () => {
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
