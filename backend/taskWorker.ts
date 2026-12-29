import {
  generatePositionTask as _generatePositionTask,
  generatePositionTasks as _generatePositionTasks,
  generateDeleteTasks as _generateDeleteTasks,
  generateYankPasteTasks as _generateYankPasteTasks,
  generateRaceTaskBatches as _generateRaceTaskBatches,
} from './tasks.js';
import { generateFeaturedTaskBatch } from './featuredKeys/featuredTaskBatch.js';
import type { FeaturedKeyFamily, Task } from './types.js';
import {
  generateStrategyFocusTasks,
  type PracticeStrategyFocus,
} from './practiceStrategyFocus.js';

// Piscina calls these by name via pool.run(data, { name: '...' })
export function generatePositionTask(): ReturnType<
  typeof _generatePositionTask
> {
  return _generatePositionTask();
}

export function generatePositionTasks(
  count: number
): ReturnType<typeof _generatePositionTasks> {
  return _generatePositionTasks(count);
}

export function generateDeleteTasks(
  count: number
): ReturnType<typeof _generateDeleteTasks> {
  return _generateDeleteTasks(count);
}

export function generateYankPasteTasks(
  count: number
): ReturnType<typeof _generateYankPasteTasks> {
  return _generateYankPasteTasks(count);
}

export function generateRaceTaskBatches(
  tasksPerType: number
): ReturnType<typeof _generateRaceTaskBatches> {
  return _generateRaceTaskBatches(tasksPerType);
}

/** Generates one strategy focus practice session (practiceStrategyFocus.ts). */
export function generateStrategyFocusSession(args: {
  focus: PracticeStrategyFocus;
  count: number;
}): Task[] {
  return generateStrategyFocusTasks(args.focus, args.count);
}

/** Generates up to `count` tasks teaching `family`; fills focused practice pools. */
export function generateFeaturedTasks(args: {
  family: FeaturedKeyFamily;
  count: number;
  triesPerTask: number;
}): ReturnType<typeof generateFeaturedTaskBatch> {
  return generateFeaturedTaskBatch(args.family, args.count, {
    triesPerTask: args.triesPerTask,
  });
}
