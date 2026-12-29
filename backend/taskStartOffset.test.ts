import { describe, expect, it } from 'vitest';
import {
  getTaskStartCandidates,
  pickRandomTaskStartOffset,
} from './taskStartOffset.js';
import { mulberry32 } from './featuredKeys/testRandom.js';

describe('getTaskStartCandidates', () => {
  it('lists every non-whitespace offset', () => {
    expect(getTaskStartCandidates('a b\n  c')).toEqual([0, 2, 6]);
  });
});

describe('pickRandomTaskStartOffset', () => {
  it('always picks a non-blank character', () => {
    const random = mulberry32(3);
    for (let i = 0; i < 50; i++) {
      const offset = pickRandomTaskStartOffset('a b\n  c', random);
      expect([0, 2, 6]).toContain(offset);
    }
  });

  it('never picks the offset to avoid', () => {
    const random = mulberry32(4);
    for (let i = 0; i < 50; i++) {
      expect(pickRandomTaskStartOffset('ab', random, 0)).toBe(1);
    }
  });

  it('falls back to 0 when nothing qualifies', () => {
    expect(pickRandomTaskStartOffset('   ', Math.random)).toBe(0);
  });
});
