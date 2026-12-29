// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHeadlessVimEditor } from './headlessVimEditor';

/** One recorded keystroke scenario: what the real editor does for `keys`. */
type ParityCase = {
  name: string;
  doc: string;
  startOffset: number;
  keys: string[];
  expectedCursor: number;
  expectedDoc?: string;
};

// Vitest runs from frontend/, and jsdom makes import.meta.url a non-file URL.
const fixturePath = resolve(
  process.cwd(),
  '../backend/featuredKeys/featuredMotionParityCases.json'
);

function readParityCases(): ParityCase[] {
  return JSON.parse(readFileSync(fixturePath, 'utf8')).cases;
}

/** Runs a case in a fresh editor and returns the resulting cursor and document. */
function runCase(parityCase: ParityCase): { cursor: number; doc: string } {
  const editor = createHeadlessVimEditor(
    parityCase.doc,
    parityCase.startOffset
  );
  editor.pressKeys(parityCase.keys);
  const result = { cursor: editor.cursorOffset(), doc: editor.doc() };
  editor.destroy();
  return result;
}

/**
 * The backend solver's featured-key behaviour is checked against this fixture,
 * which holds what the real codemirror-vim editor does. Re-record with
 * `RECORD_PARITY=1 npm test -- featuredMotionParity`.
 */
describe('featured motion parity with the real editor', () => {
  it.skipIf(process.env.RECORD_PARITY !== '1')(
    'records parity expectations',
    () => {
      const cases = readParityCases().map((parityCase) => {
        const { cursor, doc } = runCase(parityCase);
        const recorded: ParityCase = { ...parityCase, expectedCursor: cursor };
        if (doc !== parityCase.doc) recorded.expectedDoc = doc;
        else delete recorded.expectedDoc;
        return recorded;
      });
      writeFileSync(fixturePath, JSON.stringify({ cases }, null, 2) + '\n');
    }
  );

  it('editor matches every parity case', () => {
    const cases = readParityCases();
    expect(cases.length).toBeGreaterThan(0);
    for (const parityCase of cases) {
      const { cursor, doc } = runCase(parityCase);
      expect(cursor, `${parityCase.name}: cursor`).toBe(
        parityCase.expectedCursor
      );
      if (parityCase.expectedDoc !== undefined) {
        expect(doc, `${parityCase.name}: doc`).toBe(parityCase.expectedDoc);
      }
    }
  });
});
