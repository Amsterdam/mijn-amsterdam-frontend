import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MockApp } from '../../MockApp.tsx';
import { AfisFacturenTables } from './AfisFacturenTables.tsx';

type TablesProps = ComponentProps<typeof AfisFacturenTables>;

function renderTables(props: TablesProps) {
  render(<MockApp component={() => <AfisFacturenTables {...props} />} />);
}

describe('AfisFacturenTables', () => {
  it('renders tables based on tableConfig', () => {
    const props = {
      facturenByState: {
        open: {
          count: 15,
          facturen: [
            { id: 1, title: 'Factuur 1' },
            { id: 2, title: 'Factuur 2' },
            { id: 3, title: 'Factuur 3' },
            { id: 4, title: 'Factuur 4' },
            { id: 5, title: 'Factuur 5' },
            { id: 5, title: 'Factuur 6' },
          ],
        },
      },
      tableConfig: {
        open: {
          title: 'Open facturen',
          displayProps: {
            id: 'ID',
            title: 'Title',
          },
          maxItems: 5,
          listPageLinkLabel: 'View More',
          listPageRoute: '/open',
        },
      },
    } as unknown as TablesProps;

    renderTables(props);

    expect(screen.getByText('Open facturen')).toBeInTheDocument();
    expect(screen.getByText('View More')).toBeInTheDocument();
    expect(screen.getByText('Factuur 1')).toBeInTheDocument();
    expect(screen.getByText('Factuur 5')).toBeInTheDocument();
    expect(screen.queryByText('Factuur 6')).not.toBeInTheDocument();
  });

  it('applies filters and mappings to facturen', () => {
    const props = {
      states: ['open'],
      factuurFilterFn: vi.fn((factuur) => factuur.id !== '2'),
      factuurMapFn: vi.fn((factuur) => ({ ...factuur, mapped: true })),
      facturenByState: {
        open: { count: 3, facturen: [{ id: '1' }, { id: '2' }, { id: '3' }] },
      },
      dependencyErrors: {
        open: false,
        afgehandeld: false,
        overgedragen: false,
      },
      tableConfig: {
        open: {
          title: 'Open facturen',
          displayProps: {},
          maxItems: 5,
          listPageLinkLabel: 'View More',
          listPageRoute: '/open',
        },
      },
    } as unknown as TablesProps;

    renderTables(props);

    expect(props.factuurFilterFn).toHaveBeenCalled();
    expect(props.factuurMapFn).toHaveBeenCalled();
    expect(screen.getByText('Open facturen')).toBeInTheDocument();
    expect(screen.queryByText('View More')).not.toBeInTheDocument();
  });

  describe('when facturen could not be retrieved completely', () => {
    const notice =
      'Niet alle facturen kunnen nu getoond worden. Probeer het later opnieuw.';
    const props = {
      facturenByState: {
        open: { count: 1, facturen: [{ id: 1 }] },
      },
      dependencyErrors: {
        open: true,
        afgehandeld: false,
        overgedragen: false,
      },
      tableConfig: {
        open: {
          title: 'Open facturen',
          displayProps: {},
          maxItems: 5,
          listPageLinkLabel: 'View More',
          listPageRoute: '/open',
        },
      },
    } as unknown as TablesProps;

    it('shows a notice when dependencyErrors are passed', () => {
      renderTables(props);

      expect(screen.getByText(notice)).toBeInTheDocument();
    });

    it('does not show the notice without dependencyErrors', () => {
      renderTables({ ...props, dependencyErrors: undefined });

      expect(screen.queryByText(notice)).not.toBeInTheDocument();
    });
  });
});
