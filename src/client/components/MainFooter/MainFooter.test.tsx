import { render } from '@testing-library/react';
import { describe, expect } from 'vitest';

import * as Erfpacht from '../../apps/bob/pages/Thema/Erfpacht/useErfpachtThemaData.hook.tsx';
import { MainFooter } from './MainFooter.tsx';
import { mockFooterRequest } from './MainFooter.test-utils.ts';

const useErfpachtThemaDataSpy = vi
  .spyOn(Erfpacht, 'useErfpachtThemaData')
  .mockImplementation(
    () =>
      ({
        relatieCode: '123',
        // biome-ignore lint/suspicious/noExplicitAny: Preserve the existing lint exception.
      }) as any
  );

describe('<MainFooter />', () => {
  test('Renders without crashing', async () => {
    mockFooterRequest();

    const screen = render(<MainFooter />);
    expect(await screen.findByText('Test Section')).toBeInTheDocument();
    expect(screen.getByText('Another Section')).toBeInTheDocument();
    expect(screen.getByText('Test Link')).toBeInTheDocument();
    expect(screen.getByText('Test Link 2')).toBeInTheDocument();
  });

  test('Renders custom footer link from canonmatiging', async () => {
    mockFooterRequest();

    const screen = render(<MainFooter />);
    expect(
      await screen.findByText('Mogelijke terugbetaling bij verhuur')
    ).toBeInTheDocument();
  });

  test('Renders custom footer link when footer sections are empty', async () => {
    mockFooterRequest([]);

    const screen = render(<MainFooter />);
    expect(
      await screen.findByText('Mogelijke terugbetaling bij verhuur')
    ).toBeInTheDocument();
  });

  test('Omits spotlight when footer sections and custom link are empty', async () => {
    mockFooterRequest([]);
    useErfpachtThemaDataSpy.mockImplementation(
      () =>
        ({
          relatieCode: undefined,
          // biome-ignore lint/suspicious/noExplicitAny: Preserve the existing lint exception.
        }) as any
    );

    const screen = render(<MainFooter />);
    await screen.findByText('Test Link 3');
    expect(
      screen.container.querySelector('.ams-page-footer__spotlight')
    ).not.toBeInTheDocument();
  });
});
