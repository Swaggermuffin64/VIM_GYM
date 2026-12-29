import { describe, expect, it } from 'vitest';
import { FOCUSED_KEY_ROUTES, findFocusedKeyRoute } from './focusedKeyRoutes';
import { getFamiliesInRegularPlay } from '../../../backend/featuredKeys/featuredTaskSelector';

describe('FOCUSED_KEY_ROUTES', () => {
  it('covers exactly the featured key families regular play rolls', () => {
    expect(FOCUSED_KEY_ROUTES.map((route) => route.family).sort()).toEqual(
      getFamiliesInRegularPlay().sort()
    );
  });

  it('uses unique lowercase paths under /practice/', () => {
    const paths = FOCUSED_KEY_ROUTES.map((route) => route.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) expect(path).toMatch(/^\/practice\/[a-z0-9-]+$/);
  });

  it('gives every route a distinct title and description', () => {
    const titles = FOCUSED_KEY_ROUTES.map((route) => route.title);
    const descriptions = FOCUSED_KEY_ROUTES.map((route) => route.description);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const title of titles) expect(title).toMatch(/\| VIM GYM$/);
  });

  it('explains every key in 2 to 4 sentences', () => {
    for (const route of FOCUSED_KEY_ROUTES) {
      expect(route.explainer.length).toBeGreaterThanOrEqual(2);
      expect(route.explainer.length).toBeLessThanOrEqual(4);
    }
  });

  it('finds a route by its path', () => {
    expect(
      findFocusedKeyRoute('/practice/vim-percent-match-bracket')?.family
    ).toBe('MATCH_BRACKET');
    expect(findFocusedKeyRoute('/practice/nope')).toBeUndefined();
  });
});
