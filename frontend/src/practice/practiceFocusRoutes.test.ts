import { describe, expect, it } from 'vitest';
import {
  PRACTICE_FOCUS_ROUTES,
  findPracticeFocusRoute,
} from './practiceFocusRoutes';
import { getFamiliesInRegularPlay } from '../../../backend/featuredKeys/featuredTaskSelector';
import { PRACTICE_STRATEGY_FOCUSES } from '../../../backend/practiceStrategyFocus';

describe('PRACTICE_FOCUS_ROUTES', () => {
  it('covers exactly the featured key families regular play rolls', () => {
    const families = PRACTICE_FOCUS_ROUTES.flatMap((route) =>
      route.kind === 'featured-key' ? [route.family] : []
    );
    expect(families.sort()).toEqual(getFamiliesInRegularPlay().sort());
  });

  it('covers exactly the backend strategy focuses (delete/yank around brackets...)', () => {
    const focuses = PRACTICE_FOCUS_ROUTES.flatMap((route) =>
      route.kind === 'strategy' ? [route.strategyFocus] : []
    );
    expect(focuses.sort()).toEqual(
      Object.keys(PRACTICE_STRATEGY_FOCUSES).sort()
    );
  });

  it('uses unique lowercase paths under /practice/', () => {
    const paths = PRACTICE_FOCUS_ROUTES.map((route) => route.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) expect(path).toMatch(/^\/practice\/[a-z0-9-]+$/);
  });

  it('gives every route a distinct title and description', () => {
    const titles = PRACTICE_FOCUS_ROUTES.map((route) => route.title);
    const descriptions = PRACTICE_FOCUS_ROUTES.map(
      (route) => route.description
    );
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const title of titles) expect(title).toMatch(/\| VIM GYM$/);
  });

  it('explains every focus in 2 to 4 sentences', () => {
    for (const route of PRACTICE_FOCUS_ROUTES) {
      expect(route.explainer.length).toBeGreaterThanOrEqual(2);
      expect(route.explainer.length).toBeLessThanOrEqual(4);
    }
  });

  it('finds a route by its path', () => {
    expect(
      findPracticeFocusRoute('/practice/vim-percent-match-bracket')?.keysLabel
    ).toBe('%');
    expect(findPracticeFocusRoute('/practice/nope')).toBeUndefined();
  });
});
