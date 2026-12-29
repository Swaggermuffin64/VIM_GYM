import { randomUUID } from 'node:crypto';
import type { DeleteStrategy, DeleteTask, IntTuple } from './types.js';
import type { deleteRecommendation } from './multiplayer/vimGraph.js';

/**
 * Builds a DeleteTask for deleting snippet[from, to): splits the snippet into the text
 * before, inside and after the range and precomputes the expected result. Shared by the
 * regular generator (tasks.ts) and the featured `D` generator so both produce identical
 * task shapes. `startOffset` is where the cursor starts and where the recommendation was
 * solved from. The recommendation is optional; without one the task has no recommended keys.
 */
export function buildDeleteTask(
  snippet: string,
  from: number,
  to: number,
  strategy: DeleteStrategy,
  recommendation: deleteRecommendation | null,
  startOffset: number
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
    startOffset,
    ...(recommendation
      ? {
          recommendedSequence: recommendation.recommendedSequence,
          recommendedWeight: recommendation.recommendedWeight,
        }
      : {}),
  };
}

/**
 * Documents produced by pasting `text` characterwise at `pasteOffset`: `after` is what
 * `p` gives (text lands after the character at the offset), `before` what `P` gives (text
 * lands right before it). Shared by the regular yank/paste generator and the featured
 * `P` generator so both accept exactly the same documents.
 */
export function characterwisePasteResults(
  snippet: string,
  pasteOffset: number,
  text: string
): { after: string; before: string } {
  return {
    after:
      snippet.slice(0, pasteOffset + 1) + text + snippet.slice(pasteOffset + 1),
    before: snippet.slice(0, pasteOffset) + text + snippet.slice(pasteOffset),
  };
}

/**
 * Documents produced by pasting the line `text` linewise relative to `pasteLine`
 * (a [start, endExclusive) offset range): `below` is what `p` gives (a new line after
 * the line), `above` what `P` gives (a new line before it).
 */
export function linewisePasteResults(
  snippet: string,
  pasteLine: IntTuple,
  text: string
): { below: string; above: string } {
  const [lineStart, lineEnd] = pasteLine;
  const hasNewlineAfterLine = snippet[lineEnd] === '\n';
  return {
    below: hasNewlineAfterLine
      ? snippet.slice(0, lineEnd + 1) + text + '\n' + snippet.slice(lineEnd + 1)
      : snippet + '\n' + text,
    above: snippet.slice(0, lineStart) + text + '\n' + snippet.slice(lineStart),
  };
}
