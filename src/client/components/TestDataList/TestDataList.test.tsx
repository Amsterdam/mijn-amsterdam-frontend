import { render, screen } from '@testing-library/react';

describe('TestDataList', () => {
  test('shows test data and the explanatory paragraph outside production', async () => {
    vi.resetModules();
    vi.doMock('../../../universal/config/env.ts', () => ({
      IS_PRODUCTION: false,
    }));
    const { TestDataList } = await import('./TestDataList.tsx');

    render(
      <TestDataList rows={[{ label: 'Itemtype', content: 'TEST-CODE' }]} />
    );

    expect(screen.getByText('Itemtype')).toBeInTheDocument();
    expect(screen.getByText('TEST-CODE')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Deze data wordt niet op productie getoond. Deze data wordt getoond om het testen eenvoudiger te maken'
      )
    ).toBeInTheDocument();
  });

  test('renders nothing in production', async () => {
    vi.resetModules();
    vi.doMock('../../../universal/config/env.ts', () => ({
      IS_PRODUCTION: true,
    }));
    const { TestDataList } = await import('./TestDataList.tsx');

    const { container } = render(
      <TestDataList rows={[{ label: 'Itemtype', content: 'TEST-CODE' }]} />
    );

    expect(container).toBeEmptyDOMElement();
  });
});
