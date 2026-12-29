// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHeadlessVimEditor } from './headlessVimEditor';
import {
  BRACKET_TEXT_OBJECT_DELIMITERS,
  findBracketTextObjectPair,
  type BracketOpenChar,
} from '../../../backend/multiplayer/bracketTextObject';

/**
 * The backend solver recommends `da(` / `di{` / `ya[` from any cursor that
 * backend/multiplayer/bracketTextObject.ts says selects the target pair. This
 * test proves that model against the real game editor: for every cursor in
 * every game snippet, `da` and `di` delete exactly what the model predicts.
 */

// Vitest runs from frontend/, and jsdom makes import.meta.url a non-file URL.
const snippetsPath = resolve(process.cwd(), '../backend/codeSnippets.json');

function readSnippetCodes(): string[] {
  const snippets = JSON.parse(readFileSync(snippetsPath, 'utf8')) as {
    code: string;
  }[];
  return snippets.map((snippet) => snippet.code);
}

/** What the document should look like after `d{a|i}{open}`, per the model. */
function expectedDocAfterDelete(
  code: string,
  cursor: number,
  kind: 'a' | 'i',
  open: BracketOpenChar
): string {
  const close = BRACKET_TEXT_OBJECT_DELIMITERS[open];
  const pair = findBracketTextObjectPair(code, cursor, open, close);
  if (!pair) return code;
  const [openOffset, closeOffsetExclusive] = pair;
  return kind === 'a'
    ? code.slice(0, openOffset) + code.slice(closeOffsetExclusive)
    : code.slice(0, openOffset + 1) + code.slice(closeOffsetExclusive - 1);
}

describe('bracket text object parity with the game editor', () => {
  it('da( / di( / da[ / di[ / da{ / di{ match the model at every cursor of every snippet', () => {
    const mismatches: string[] = [];
    let casesChecked = 0;
    for (const [snippetIndex, code] of readSnippetCodes().entries()) {
      for (const open of Object.keys(
        BRACKET_TEXT_OBJECT_DELIMITERS
      ) as BracketOpenChar[]) {
        if (!code.includes(open)) continue;
        for (let cursor = 0; cursor < code.length; cursor++) {
          // Normal mode never rests on a line's trailing newline.
          if (code[cursor] === '\n') continue;
          for (const kind of ['a', 'i'] as const) {
            const editor = createHeadlessVimEditor(code, cursor);
            editor.pressKeys(['d', kind, open]);
            const actualDoc = editor.doc();
            editor.destroy();
            casesChecked++;
            if (
              actualDoc !== expectedDocAfterDelete(code, cursor, kind, open)
            ) {
              mismatches.push(
                `snippet ${snippetIndex}, cursor ${cursor}: d${kind}${open}`
              );
            }
          }
        }
      }
    }
    expect(casesChecked).toBeGreaterThan(1000);
    expect(mismatches).toEqual([]);
  }, 60_000);

  it('leaves the cursor where it was after ya(', () => {
    // The yank planner starts the paste leg from the yank anchor because of this.
    const doc = 'ab (cd (ef) gh) ij';
    for (const cursor of [0, 5, 9, 13]) {
      const editor = createHeadlessVimEditor(doc, cursor);
      editor.pressKeys(['y', 'a', '(']);
      expect(editor.cursorOffset()).toBe(cursor);
      editor.destroy();
    }
  });
});
