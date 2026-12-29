import type { FeaturedKeyFamily, Task } from '../types.js';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import { generateFeaturedTaskForFamily } from './featuredTaskSelector.js';

/**
 * Generation tries per wanted task before a batch gives up. Each try picks a random
 * snippet; some families only fit a few snippets, so a batch may come back short.
 */
const DEFAULT_TRIES_PER_TASK = 6;

/** Options for generateFeaturedTaskBatch. */
export interface FeaturedTaskBatchOptions {
  random?: () => number;
  /** Tries allowed per wanted task (default 6). */
  triesPerTask?: number;
}

/**
 * Generates up to `count` tasks that all teach `family`, each on a randomly chosen
 * snippet. Stops at `count` tasks or after `count * triesPerTask` tries, whichever comes
 * first, so a family that rarely finds a worthwhile task returns fewer. Shared by the
 * featured-key lab, on-demand focused practice and the worker that fills focused
 * practice pools, so the retry rule lives in one place.
 */
export function generateFeaturedTaskBatch(
  family: FeaturedKeyFamily,
  count: number,
  options: FeaturedTaskBatchOptions = {}
): Task[] {
  const random = options.random ?? Math.random;
  const maxTries = count * (options.triesPerTask ?? DEFAULT_TRIES_PER_TASK);
  const tasks: Task[] = [];
  for (let tries = 0; tries < maxTries && tasks.length < count; tries++) {
    const snippetIndex = Math.floor(random() * CODE_SNIPPIT_OBJECTS.length);
    const snippetData = CODE_SNIPPIT_OBJECTS[snippetIndex];
    if (!snippetData) continue;
    const task = generateFeaturedTaskForFamily(family, snippetData, random);
    if (task) tasks.push(task);
  }
  return tasks;
}
