/**
 * Models which bracket pair the game editor's bracket text objects (`da(`, `di{`,
 * `ya[`, ...) act on, so the solver can recommend them from every cursor position
 * that works, not just the brackets themselves.
 *
 * Deliberately has no imports: the frontend parity test imports this file directly
 * and checks it against the real editor at every cursor position of every snippet.
 */

/** Opening/closing characters for each bracket text object. */
export const BRACKET_TEXT_OBJECT_DELIMITERS = {
  '(': ')',
  '[': ']',
  '{': '}',
} as const;

export type BracketOpenChar = keyof typeof BRACKET_TEXT_OBJECT_DELIMITERS;

/** True when `char` opens a bracket text object (`(`, `[` or `{`). */
export function isBracketOpenChar(
  char: string | undefined
): char is BracketOpenChar {
  return char === '(' || char === '[' || char === '{';
}

/**
 * Returns the `[openOffset, closeOffsetExclusive)` pair that a bracket text object
 * acts on with the cursor at `cursor`, or null if it would do nothing.
 *
 * Mirrors the game editor (codemirror-vim `selectCompanionObject`, plus the repo's
 * patch in frontend/patches):
 * 1. Enclosing pair: scan backward for the nearest unmatched `open` and forward for the
 *    nearest unmatched `close`. A cursor on `open` counts as inside that pair.
 * 2. No enclosing pair: jump to the first `open` at or after the cursor, anywhere later
 *    in the document, and use the pair that starts there.
 */
export function findBracketTextObjectPair(
  code: string,
  cursor: number,
  open: string,
  close: string
): [number, number] | null {
  const enclosingPair = findEnclosingBracketPair(code, cursor, open, close);
  if (enclosingPair) return enclosingPair;

  const nextOpenOffset = code.indexOf(open, cursor);
  if (nextOpenOffset < 0) return null;
  return findEnclosingBracketPair(code, nextOpenOffset, open, close);
}

/** Step 1 of findBracketTextObjectPair: the pair surrounding the cursor, if any. */
function findEnclosingBracketPair(
  code: string,
  cursor: number,
  open: string,
  close: string
): [number, number] | null {
  const scanStart = code[cursor] === open ? cursor + 1 : cursor;

  let openOffset = -1;
  for (let i = scanStart - 1, depth = 0; i >= 0; i--) {
    if (code[i] === close) depth++;
    else if (code[i] === open && depth-- === 0) {
      openOffset = i;
      break;
    }
  }

  let closeOffset = -1;
  for (let i = scanStart, depth = 0; i < code.length; i++) {
    if (code[i] === open) depth++;
    else if (code[i] === close && depth-- === 0) {
      closeOffset = i;
      break;
    }
  }

  if (openOffset < 0 || closeOffset < 0) return null;
  return [openOffset, closeOffset + 1];
}

/**
 * Every cursor offset from which a bracket text object acts on exactly the pair
 * `[pairOpen, pairCloseExclusive)`. The solver hands these to its multi-target search,
 * which navigates to whichever one is cheapest to reach.
 *
 * Checks each offset with findBracketTextObjectPair: O(code length²), which is
 * well under a millisecond for game snippets. Offsets the cursor can never rest on
 * (e.g. a line's trailing newline) are harmless: the search simply never reaches them.
 */
export function getCursorOffsetsSelectingBracketPair(
  code: string,
  open: string,
  close: string,
  pairOpen: number,
  pairCloseExclusive: number
): number[] {
  const offsets: number[] = [];
  for (let cursor = 0; cursor < code.length; cursor++) {
    const pair = findBracketTextObjectPair(code, cursor, open, close);
    if (pair && pair[0] === pairOpen && pair[1] === pairCloseExclusive) {
      offsets.push(cursor);
    }
  }
  return offsets;
}
