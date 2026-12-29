/**
 * Tests for the dev-only featured-key lab: every task it serves must teach the
 * requested family, and the family list must cover the whole catalog.
 */
import { describe, expect, it } from 'vitest';
import type { FeaturedKeyFamily } from '../types.js';
import { FEATURED_KEY_FAMILIES } from './featuredKeyFamilies.js';
import {
  generateFeaturedLabTasks,
  isFeaturedKeyFamily,
  listFeaturedLabFamilies,
} from './featuredKeyLab.js';
import { mulberry32 } from './testRandom.js';

describe('listFeaturedLabFamilies', () => {
  it('lists every family in the catalog with its hint', () => {
    const families = listFeaturedLabFamilies();
    expect(families.map((summary) => summary.family)).toEqual(
      Object.keys(FEATURED_KEY_FAMILIES)
    );
    for (const summary of families) {
      expect(summary.hintKeys.length).toBeGreaterThan(0);
      expect(summary.hintText.length).toBeGreaterThan(0);
    }
  });
});

describe('isFeaturedKeyFamily', () => {
  it('accepts catalog families and rejects anything else', () => {
    expect(isFeaturedKeyFamily('MATCH_BRACKET')).toBe(true);
    expect(isFeaturedKeyFamily('match_bracket')).toBe(false);
    expect(isFeaturedKeyFamily('toString')).toBe(false);
    expect(isFeaturedKeyFamily(undefined)).toBe(false);
  });
});

describe('generateFeaturedLabTasks', () => {
  // SCREEN_LINES and REPEAT_FIND are covered by their own generator tests; these
  // families reliably fill a short session.
  const RELIABLE_FAMILIES: FeaturedKeyFamily[] = [
    'MATCH_BRACKET',
    'DELETE_TO_EOL',
    'YANK_LINE',
  ];

  it.each(RELIABLE_FAMILIES)('serves only %s tasks', (family) => {
    const tasks = generateFeaturedLabTasks(family, 3, mulberry32(7));
    expect(tasks.length).toBe(3);
    for (const task of tasks) {
      expect(task.featuredKey?.family).toBe(family);
      expect(task.type).toBe(FEATURED_KEY_FAMILIES[family].taskType);
      expect(task.recommendedSequence?.length).toBeGreaterThan(0);
    }
  });

  it('returns no more than the requested count', () => {
    expect(
      generateFeaturedLabTasks('YANK_LINE', 2, mulberry32(1)).length
    ).toBeLessThanOrEqual(2);
  });
});
