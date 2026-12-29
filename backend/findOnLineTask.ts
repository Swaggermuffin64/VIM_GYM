import { randomUUID } from 'crypto';

import { CODE_SNIPPIT_OBJECTS } from './codeSnippets.js';
import { shortestVimSequenceLazy } from './multiplayer/vimGraph.js';
import { getTaskStartCandidates } from './taskStartOffset.js';
import type { codeSnippet, PositionTask } from './types.js';

/**
 * Navigate tasks for the find-on-line practice focus (`f F t T`): the target sits on
 * the cursor's own line, a few columns away, and the fastest route uses a find. Regular
 * navigate tasks only reward finds by chance; these always do. Served through
 * practiceStrategyFocus.ts like the bracket drills.
 */

/** The target is at least this many columns from the start, so `l`/`h` don't win. */
export const MIN_FIND_DISTANCE = 4;

/** Start/target pairs tried per snippet before giving up on it. */
const ATTEMPTS_PER_SNIPPET = 12;

/** Snippets tried per task before returning null. */
const SNIPPETS_PER_TASK = 4;

/** Which side of the start the target is on: `forward` mostly drills f/t, `backward` F/T. */
export type FindDirection = 'forward' | 'backward';

const FIND_KEY = /^[fFtT].$/;

function pickRandom<T>(
  items: readonly T[],
  random: () => number
): T | undefined {
  return items[Math.floor(random() * items.length)];
}

/** [start, end) offsets of the line holding `offset`, without its newline. */
function lineBounds(code: string, offset: number): [number, number] {
  const start = code.lastIndexOf('\n', offset - 1) + 1;
  const newline = code.indexOf('\n', offset);
  return [start, newline === -1 ? code.length : newline];
}

/** Non-blank offsets on the start's line, on the wanted side, far enough away. */
function getTargetCandidates(
  code: string,
  startOffset: number,
  direction: FindDirection
): number[] {
  const [lineStart, lineEnd] = lineBounds(code, startOffset);
  const targets: number[] = [];
  for (let offset = lineStart; offset < lineEnd; offset++) {
    const distance =
      direction === 'forward' ? offset - startOffset : startOffset - offset;
    if (distance >= MIN_FIND_DISTANCE && !/\s/.test(code[offset]!)) {
      targets.push(offset);
    }
  }
  return targets;
}

/**
 * Tries random start/target pairs on one snippet and returns the first task whose
 * fastest route uses a find and beats every route without one, or null.
 */
function tryFindOnLineTaskOnSnippet(
  snippet: codeSnippet,
  random: () => number,
  direction: FindDirection
): PositionTask | null {
  const code = snippet.code;
  const startPool = getTaskStartCandidates(code);
  for (let attempt = 0; attempt < ATTEMPTS_PER_SNIPPET; attempt++) {
    const startOffset = pickRandom(startPool, random);
    if (startOffset === undefined) return null;
    const targetOffset = pickRandom(
      getTargetCandidates(code, startOffset, direction),
      random
    );
    if (targetOffset === undefined) continue;

    const startColumn = startOffset - lineBounds(code, startOffset)[0];
    const [weight, sequence] = shortestVimSequenceLazy(
      snippet,
      startOffset,
      targetOffset,
      startColumn
    );
    const [weightWithoutFinds] = shortestVimSequenceLazy(
      snippet,
      startOffset,
      targetOffset,
      startColumn,
      { withoutFindKeys: true }
    );
    const findSavesKeystrokes =
      weight >= 0 && (weightWithoutFinds < 0 || weight < weightWithoutFinds);
    if (!findSavesKeystrokes || !sequence.some((key) => FIND_KEY.test(key))) {
      continue;
    }

    const targetColumn = targetOffset - lineBounds(code, targetOffset)[0];
    return {
      id: randomUUID(),
      type: 'navigate',
      description: 'Move cursor to the highlighted character',
      codeSnippet: code,
      targetPosition: {
        line: code.slice(0, targetOffset).split('\n').length,
        col: targetColumn,
      },
      targetOffset,
      startOffset,
      recommendedSequence: sequence,
      recommendedWeight: weight,
    };
  }
  return null;
}

/**
 * Generates one find-on-line task, its target on the `direction` side of the start.
 * Returns null if a few random snippets yield no task where a find wins.
 */
export function generateFindOnLineTask(
  random: () => number = Math.random,
  direction: FindDirection = 'forward'
): PositionTask | null {
  for (let tries = 0; tries < SNIPPETS_PER_TASK; tries++) {
    const snippet = pickRandom(CODE_SNIPPIT_OBJECTS, random);
    if (!snippet) return null;
    const task = tryFindOnLineTaskOnSnippet(snippet, random, direction);
    if (task) return task;
  }
  return null;
}
