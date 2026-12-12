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

import { maybeGenerateFeaturedTask } from './featuredTaskSelector.js';

describe('featured task selector family pool', () => {
  it('never rolls REPEAT_FIND for navigate tasks but still rolls the other families', () => {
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
    expect(seen.size).toBeGreaterThan(1);
  });
});
