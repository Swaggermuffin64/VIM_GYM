import { describe, it, expect } from 'vitest';
import {
  FEATURED_KEY_FAMILIES,
  getFamiliesForTaskType,
  getSolverMotionKeys,
  buildFeaturedKeyHint,
} from './featuredKeyFamilies.js';

describe('getFamiliesForTaskType', () => {
  it('returns the 7 navigate families', () => {
    expect(getFamiliesForTaskType('navigate')).toEqual([
      'LINE_FIRST_CHAR',
      'MATCH_BRACKET',
      'FILE_EDGES',
      'SCREEN_LINES',
      'ENCLOSING_BRACKET',
      'REPEAT_FIND',
      'WORD_SEARCH',
    ]);
  });
  it('returns delete and yank_paste families', () => {
    expect(getFamiliesForTaskType('delete')).toEqual(['DELETE_TO_EOL']);
    expect(getFamiliesForTaskType('yank_paste')).toEqual([
      'PASTE_BEFORE',
      'YANK_LINE',
    ]);
  });
});

describe('getSolverMotionKeys', () => {
  it('concatenates keys in catalog order', () => {
    expect(getSolverMotionKeys(['FILE_EDGES', 'SCREEN_LINES'])).toEqual([
      'gg',
      'G',
      'H',
      'M',
      'L',
    ]);
  });
  it('returns nothing for no families or key-less families', () => {
    expect(getSolverMotionKeys([])).toEqual([]);
    expect(getSolverMotionKeys(['REPEAT_FIND', 'DELETE_TO_EOL'])).toEqual([]);
  });
  it('deduplicates and follows catalog order regardless of input order', () => {
    expect(
      getSolverMotionKeys(['SCREEN_LINES', 'FILE_EDGES', 'FILE_EDGES'])
    ).toEqual(['gg', 'G', 'H', 'M', 'L']);
  });
});

describe('FEATURED_KEY_FAMILIES flags', () => {
  it('has the expected count and strictness flags', () => {
    expect(FEATURED_KEY_FAMILIES.MATCH_BRACKET.allowsCount).toBe(false);
    expect(FEATURED_KEY_FAMILIES.LINE_FIRST_CHAR.allowsCount).toBe(true);
    expect(FEATURED_KEY_FAMILIES.ENCLOSING_BRACKET.allowsCount).toBe(false);
    expect(FEATURED_KEY_FAMILIES.REPEAT_FIND.requiresStrictSavings).toBe(false);
    expect(FEATURED_KEY_FAMILIES.WORD_SEARCH.requiresStrictSavings).toBe(true);
  });
  it('keys each definition by its own family name', () => {
    for (const [name, def] of Object.entries<{ family: string }>(
      FEATURED_KEY_FAMILIES
    )) {
      expect(def.family).toBe(name);
    }
  });
});

describe('buildFeaturedKeyHint', () => {
  it('builds the DELETE_TO_EOL hint', () => {
    expect(buildFeaturedKeyHint('DELETE_TO_EOL', 2)).toEqual({
      family: 'DELETE_TO_EOL',
      keys: ['D'],
      hint: '`D` deletes from the cursor to the end of the line.',
      keystrokesSaved: 2,
    });
  });
  it('uses hintKeys, including for REPEAT_FIND', () => {
    expect(buildFeaturedKeyHint('REPEAT_FIND', 1).keys).toEqual([';', ',']);
  });
});
