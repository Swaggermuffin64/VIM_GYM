// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHeadlessVimEditor } from './headlessVimEditor';
import { expandRecommendedSequence } from '../utils/keyFormatting';
import {
  getRecommendedDeleteSequence,
  getRecommendedYankPasteSequence,
  shortestVimSequenceLazy,
} from '../../../backend/multiplayer/vimGraph';
import type { codeSnippet } from '../../../backend/types';

/**
 * Regression cases where the backend solver once recommended a sequence that did
 * something different in the real game editor. Each case asks the solver for its
 * recommendation and types it into the headless editor, which must reach the task's
 * goal. Found by replaying generated tasks on the Rust and Java snippets.
 */

// Vitest runs from frontend/, and jsdom makes import.meta.url a non-file URL.
const snippetsPath = resolve(process.cwd(), '../backend/codeSnippets.json');
const SNIPPETS = JSON.parse(
  readFileSync(snippetsPath, 'utf8')
) as codeSnippet[];

const MATRIX_MULTIPLY = 12;
const TWO_SUM = 10;
const GCD_LCM = 9;
const GRID_NEIGHBORS = 7;

/** Types `keys` into a fresh editor on `code` and returns the document and cursor. */
function typeInEditor(code: string, startOffset: number, keys: string[]) {
  const editor = createHeadlessVimEditor(code, startOffset);
  editor.pressKeys(expandRecommendedSequence(keys));
  const result = { doc: editor.doc(), cursor: editor.cursorOffset() };
  editor.destroy();
  return result;
}

function columnOf(code: string, offset: number): number {
  return offset - (code.lastIndexOf('\n', offset - 1) + 1);
}

describe('visual-mode deletes (v … d)', () => {
  // The editor parks the visual cursor past the line end after `$` or a `j`/`k` onto a
  // shorter line, so later motions in the selection land one column off.
  const cases: Array<[snippetIndex: number, from: number, to: number]> = [
    [MATRIX_MULTIPLY, 120, 378], // was `2 j f= v 9 j h d`
    [TWO_SUM, 189, 305], // was `4 j fs v 4 j b d`
    [GCD_LCM, 128, 147], // was `8 j tb v 2 k d`
  ];
  for (const [snippetIndex, from, to] of cases) {
    it(`deletes [${from}, ${to}) in snippet ${snippetIndex}`, () => {
      const snippet = SNIPPETS[snippetIndex]!;
      const plan = getRecommendedDeleteSequence(snippet, 'RANDOM', from, to, 0);
      expect(plan).not.toBeNull();
      const expected = snippet.code.slice(0, from) + snippet.code.slice(to);
      expect(typeInEditor(snippet.code, 0, plan!.recommendedSequence).doc).toBe(
        expected
      );
    });
  }
});

describe('bracket yanks with y%', () => {
  // The editor leaves the cursor where `y%` was typed; the paste leg starts there.
  it('pastes the yanked parentheses at the target (was `8 j b y % 7 k t8 p`)', () => {
    const snippet = SNIPPETS[GRID_NEIGHBORS]!;
    const [from, to, pasteOffset] = [243, 273, 54];
    const plan = getRecommendedYankPasteSequence(
      snippet,
      'BRACKET',
      from,
      to,
      pasteOffset,
      0
    );
    expect(plan).not.toBeNull();
    const { doc } = typeInEditor(snippet.code, 0, plan!.recommendedSequence);
    const yanked = snippet.code.slice(from, to);
    const pasteAfter =
      snippet.code.slice(0, pasteOffset + 1) +
      yanked +
      snippet.code.slice(pasteOffset + 1);
    const pasteBefore =
      snippet.code.slice(0, pasteOffset) +
      yanked +
      snippet.code.slice(pasteOffset);
    expect([pasteAfter, pasteBefore]).toContain(doc);
  });
});

describe('word search (* and #)', () => {
  // On punctuation the editor searches for the next keyword instead of the character.
  it('reaches the target from a `]` (was `l 2 #`)', () => {
    const snippet = SNIPPETS[GRID_NEIGHBORS]!;
    const [start, target] = [104, 244];
    const [, sequence] = shortestVimSequenceLazy(
      snippet,
      start,
      target,
      columnOf(snippet.code, start),
      { featuredFamilies: ['WORD_SEARCH'] }
    );
    expect(typeInEditor(snippet.code, start, sequence).cursor).toBe(target);
  });
});

describe('counted e deletes (d{count}e)', () => {
  // The editor stops `d2e` at the line end instead of carrying on to the next line.
  it('every word-delete recommendation deletes exactly its word', () => {
    const failures: string[] = [];
    SNIPPETS.forEach((snippet, snippetIndex) => {
      const sampledWords = snippet.wordIndices.filter((_, i) => i % 5 === 0);
      for (const [wordStart] of sampledWords) {
        const match = /^\w+/.exec(snippet.code.slice(wordStart));
        if (!match) continue;
        const to = wordStart + match[0].length;
        const plan = getRecommendedDeleteSequence(
          snippet,
          'WORD',
          wordStart,
          to,
          0
        );
        if (!plan) continue;
        const expected =
          snippet.code.slice(0, wordStart) + snippet.code.slice(to);
        if (
          typeInEditor(snippet.code, 0, plan.recommendedSequence).doc !==
          expected
        ) {
          failures.push(
            `snippet ${snippetIndex} word at ${wordStart}: ${plan.recommendedSequence.join(' ')}`
          );
        }
      }
    });
    expect(failures).toEqual([]);
  }, 120_000);
});
