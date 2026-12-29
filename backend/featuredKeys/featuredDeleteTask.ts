import type { codeSnippet, DeleteTask } from '../types.js';
import { getRecommendedDeleteSequence } from '../multiplayer/vimGraph.js';
import { buildDeleteTask } from '../taskBuilders.js';
import { buildFeaturedKeyHint } from './featuredKeyFamilies.js';
import { pickRandomTaskStartOffset } from '../taskStartOffset.js';
import { MAX_FEATURED_GENERATION_ATTEMPTS } from './featuredTaskConfig.js';

/** A `D` target needs at least this many characters from the cursor to the line end. */
const MIN_CHARACTERS_TO_LINE_END = 2;

/** Offsets of non-blank characters with at least two characters left on their line, with each line end. */
function getDeleteToEndOfLineStarts(
  code: string
): { from: number; lineEnd: number }[] {
  const starts: { from: number; lineEnd: number }[] = [];
  let lineStart = 0;
  while (lineStart <= code.length) {
    const newline = code.indexOf('\n', lineStart);
    const lineEnd = newline === -1 ? code.length : newline;
    for (let i = lineStart; i <= lineEnd - MIN_CHARACTERS_TO_LINE_END; i++) {
      if (!/\s/.test(code[i] as string)) starts.push({ from: i, lineEnd });
    }
    if (newline === -1) break;
    lineStart = newline + 1;
  }
  return starts;
}

/**
 * Tries to build a delete task whose target is "cursor to end of line" and where `D` is
 * strictly cheaper than the best plan without it (visual or counted `e`). The newline is
 * never part of the target, matching what `D` does in the editor. Returns null if no
 * attempt succeeds; the task selector then falls back to a regular task.
 */
export function tryGenerateDeleteToEndOfLineTask(
  snippetData: codeSnippet,
  random: () => number
): DeleteTask | null {
  const starts = getDeleteToEndOfLineStarts(snippetData.code);
  if (starts.length === 0) return null;

  for (let attempt = 0; attempt < MAX_FEATURED_GENERATION_ATTEMPTS; attempt++) {
    const { from, lineEnd } = starts[Math.floor(random() * starts.length)]!;
    const startOffset = pickRandomTaskStartOffset(snippetData.code, random);
    const baseline = getRecommendedDeleteSequence(
      snippetData,
      'TO_END_OF_LINE',
      from,
      lineEnd,
      startOffset
    );
    const withD = getRecommendedDeleteSequence(
      snippetData,
      'TO_END_OF_LINE',
      from,
      lineEnd,
      startOffset,
      { featuredFamilies: ['DELETE_TO_EOL'] }
    );
    if (!baseline || !withD) continue;
    if (withD.recommendedWeight >= baseline.recommendedWeight) continue;

    const task = buildDeleteTask(
      snippetData.code,
      from,
      lineEnd,
      'TO_END_OF_LINE',
      withD,
      startOffset
    );
    task.featuredKey = buildFeaturedKeyHint(
      'DELETE_TO_EOL',
      baseline.recommendedWeight - withD.recommendedWeight
    );
    return task;
  }
  return null;
}
