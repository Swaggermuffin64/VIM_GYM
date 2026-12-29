import { describe, it, expect, vi } from 'vitest';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import type { codeSnippet, FeaturedKeyFamily } from '../types.js';

const requestedFamilies: FeaturedKeyFamily[] = [];

// Replace the (slow) navigate generator with a recorder so the test only exercises which
// families the selector chooses from.
vi.mock('./featuredNavigateTask.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./featuredNavigateTask.js')>()),
  getFeaturedTargetCandidates: () => [{}],
  tryGenerateFeaturedNavigateTask: (family: FeaturedKeyFamily) => {
    requestedFamilies.push(family);
    return null;
  },
}));

// Same for the yank generators: record which yank families the selector asks for.
vi.mock('./featuredYankPasteTask.js', () => ({
  tryGenerateYankLineTask: () => {
    requestedFamilies.push('YANK_LINE');
    return null;
  },
  tryGeneratePasteBeforeTask: () => {
    requestedFamilies.push('PASTE_BEFORE');
    return null;
  },
}));

import { maybeGenerateFeaturedTask } from './featuredTaskSelector.js';

describe('featured task selector family pool', () => {
  it('never rolls REPEAT_FIND or ENCLOSING_BRACKET but still rolls the other families', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[3] as codeSnippet;
    for (let i = 0; i < 200; i++) {
      let call = 0;
      // First roll passes the probability gate; the second picks a family evenly.
      maybeGenerateFeaturedTask('navigate', snippet, () =>
        call++ === 0 ? 0 : (i + 0.5) / 200
      );
    }
    const seen = new Set(requestedFamilies);
    expect(seen.has('REPEAT_FIND')).toBe(false);
    expect(seen.has('ENCLOSING_BRACKET')).toBe(false);
    expect(seen.size).toBeGreaterThan(1);
  });

  it('never rolls PASTE_BEFORE for yank tasks, only YANK_LINE', () => {
    requestedFamilies.length = 0;
    const snippet = CODE_SNIPPIT_OBJECTS[3] as codeSnippet;
    for (let i = 0; i < 50; i++) {
      let call = 0;
      maybeGenerateFeaturedTask('yank_paste', snippet, () =>
        call++ === 0 ? 0 : (i + 0.5) / 50
      );
    }
    expect(new Set(requestedFamilies)).toEqual(new Set(['YANK_LINE']));
  });
});
