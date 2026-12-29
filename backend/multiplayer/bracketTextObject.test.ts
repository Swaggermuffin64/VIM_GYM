/**
 * Unit tests for bracketTextObject.ts, the model of which bracket pair `da(` / `di{` /
 * `ya[` act on. The frontend parity test (bracketTextObjectParity.test.ts) checks the
 * same functions against the real editor at every cursor of every snippet.
 */
import { describe, expect, it } from 'vitest';
import {
  findBracketTextObjectPair,
  getCursorOffsetsSelectingBracketPair,
  isBracketOpenChar,
} from './bracketTextObject.js';

describe('findBracketTextObjectPair', () => {
  // Offsets:  012345678
  const code = 'a{b{c}d}e';

  it('picks the innermost enclosing pair when the cursor is inside it', () => {
    expect(findBracketTextObjectPair(code, 4, '{', '}')).toEqual([3, 6]);
  });

  it('treats a cursor on an opening delimiter as inside that pair', () => {
    expect(findBracketTextObjectPair(code, 3, '{', '}')).toEqual([3, 6]);
  });

  it('treats a cursor on a closing delimiter as inside that pair', () => {
    expect(findBracketTextObjectPair(code, 5, '{', '}')).toEqual([3, 6]);
  });

  it('skips a nested pair that sits entirely before or after the cursor', () => {
    expect(findBracketTextObjectPair(code, 2, '{', '}')).toEqual([1, 8]);
    expect(findBracketTextObjectPair(code, 6, '{', '}')).toEqual([1, 8]);
  });

  it('jumps forward to the next pair when the cursor is outside all pairs', () => {
    expect(findBracketTextObjectPair(code, 0, '{', '}')).toEqual([1, 8]);
  });

  it('jumps forward across lines', () => {
    expect(findBracketTextObjectPair('ab\ncd (e)', 0, '(', ')')).toEqual([
      6, 9,
    ]);
  });

  it('returns null with no enclosing pair and no pair later in the code', () => {
    expect(findBracketTextObjectPair(code, 8, '{', '}')).toBeNull();
    expect(findBracketTextObjectPair('(a) b', 4, '(', ')')).toBeNull();
  });

  it('returns null for an unbalanced bracket', () => {
    expect(findBracketTextObjectPair('a ( b', 0, '(', ')')).toBeNull();
  });
});

describe('getCursorOffsetsSelectingBracketPair', () => {
  // Offsets:  0123456789
  const code = 'x(a(b)c)y(z)';

  it('includes cursors before the pair, on it, and inside it outside nested pairs', () => {
    expect(getCursorOffsetsSelectingBracketPair(code, '(', ')', 1, 8)).toEqual([
      0, 1, 2, 6, 7,
    ]);
  });

  it('gives the nested pair its own cursors', () => {
    expect(getCursorOffsetsSelectingBracketPair(code, '(', ')', 3, 6)).toEqual([
      3, 4, 5,
    ]);
  });

  it('lets cursors between two pairs reach the later one', () => {
    expect(getCursorOffsetsSelectingBracketPair(code, '(', ')', 9, 12)).toEqual(
      [8, 9, 10, 11]
    );
  });
});

describe('isBracketOpenChar', () => {
  it('accepts only opening brackets', () => {
    expect(['(', '[', '{'].every(isBracketOpenChar)).toBe(true);
    expect([')', ']', '}', 'a', undefined].some(isBracketOpenChar)).toBe(false);
  });
});
