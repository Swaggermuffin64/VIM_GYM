import { randomUUID } from 'node:crypto';
import type { DeleteStrategy, DeleteTask } from './types.js';
import type { deleteRecommendation } from './multiplayer/vimGraph.js';

/**
 * Builds a DeleteTask for deleting snippet[from, to): splits the snippet into the text
 * before, inside and after the range and precomputes the expected result. Shared by the
 * regular generator (tasks.ts) and the featured `D` generator so both produce identical
 * task shapes. The recommendation is optional; without one the task has no recommended keys.
 */
export function buildDeleteTask(
  snippet: string,
  from: number,
  to: number,
  strategy: DeleteStrategy,
  recommendation: deleteRecommendation | null
): DeleteTask {
  const prefix = snippet.slice(0, from);
  const suffix = snippet.slice(to);
  return {
    id: randomUUID(),
    type: 'delete',
    description: 'Delete the highlighted section exactly',
    codeSnippet: snippet,
    targetRange: { from, to },
    expectedResult: prefix + suffix,
    prefix,
    suffix,
    originalMiddle: snippet.slice(from, to),
    strategy,
    ...(recommendation
      ? {
          recommendedSequence: recommendation.recommendedSequence,
          recommendedWeight: recommendation.recommendedWeight,
        }
      : {}),
  };
}
