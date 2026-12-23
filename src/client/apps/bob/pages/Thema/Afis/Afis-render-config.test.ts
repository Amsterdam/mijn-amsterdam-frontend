import type { AppState } from '../../../../../../universal/types/App.types.ts';
import { menuItem } from './Afis-render-config.tsx';

function getAppState(content: { isKnown: boolean; isBlocked?: boolean }) {
  return { AFIS: { status: 'OK', content } } as unknown as AppState;
}

describe('Afis menuItem.isActive', () => {
  it.each([
    { content: { isKnown: true }, expected: true },
    { content: { isKnown: true, isBlocked: true }, expected: false },
    { content: { isKnown: false }, expected: false },
  ])('returns $expected for $content', ({ content, expected }) => {
    expect(menuItem.isActive?.(getAppState(content))).toBe(expected);
  });
});
