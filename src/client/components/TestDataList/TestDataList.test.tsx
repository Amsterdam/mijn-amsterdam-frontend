import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { TestDataList } from './TestDataList.tsx';
import { TestDataToggle } from './TestDataToggle.tsx';
import { useTestDataVisibility } from './useTestDataVisibility.ts';

const mocks = vi.hoisted(() => ({
  IS_PRODUCTION: false,
}));

vi.mock('../../../universal/config/env.ts', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../../../universal/config/env.ts')
  >()),
  get IS_PRODUCTION() {
    return mocks.IS_PRODUCTION;
  },
}));

describe('TestDataList', () => {
  beforeEach(() => {
    mocks.IS_PRODUCTION = false;
  });

  test('toggles test data using the labelled button', async () => {
    const user = userEvent.setup();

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

  test('shows test data and the explanatory paragraph outside production', () => {
    render(
      <TestDataList rows={[{ label: 'Itemtype', content: 'TEST-CODE' }]} />
    );
    act(() => useTestDataVisibility.getState().toggleVisibility());

    expect(screen.getByText('Itemtype')).toBeInTheDocument();
    expect(screen.getByText('TEST-CODE')).toBeInTheDocument();
  });

  test('hides both test data and its toggle in production', () => {
    mocks.IS_PRODUCTION = true;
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
