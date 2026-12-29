/**
 * Where the cursor starts for a generated task. Every task type (navigate, delete,
 * yank/paste, featured or regular) starts on a random non-blank character so players
 * plan from different places instead of always from the top-left. The generators store
 * the result as `startOffset` and solve their recommended sequence from it; the
 * frontend places the cursor there (getTaskStartCursorOffset).
 */

/** Offsets of every non-whitespace character: the places a task may start. */
export function getTaskStartCandidates(code: string): number[] {
  const offsets: number[] = [];
  for (let offset = 0; offset < code.length; offset++) {
    if (!/\s/.test(code[offset]!)) offsets.push(offset);
  }
  return offsets;
}

/**
 * Picks a random non-blank start offset, never `avoidOffset` (a navigate task's target,
 * which would already be solved). Falls back to 0 when nothing else qualifies.
 */
export function pickRandomTaskStartOffset(
  code: string,
  random: () => number = Math.random,
  avoidOffset?: number
): number {
  const candidates = getTaskStartCandidates(code).filter(
    (offset) => offset !== avoidOffset
  );
  return candidates[Math.floor(random() * candidates.length)] ?? 0;
}
