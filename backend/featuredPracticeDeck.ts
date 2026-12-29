import type { Task } from './types.js';

/**
 * A shuffled deck of tasks for one featured-key family, so a player drilling that key
 * does not see repeats. Sessions are dealt off the top; when a pass through the deck
 * ends it reshuffles. The task pool (taskPool.ts) keeps one deck per family and swaps
 * served tasks for freshly generated ones in the background, so the deck keeps turning
 * over for heavy drillers.
 */
export class FeaturedTaskDeck {
  private readonly allTasks: Task[] = [];
  /** Tasks not yet dealt in the current pass, in dealing order. */
  private undealt: Task[] = [];

  constructor(private readonly random: () => number = Math.random) {}

  /** How many tasks the deck holds in total. */
  get size(): number {
    return this.allTasks.length;
  }

  /** Adds tasks to the deck; they join the current pass at random positions. */
  add(tasks: Task[]): void {
    this.allTasks.push(...tasks);
    this.undealt = this.shuffled([...this.undealt, ...tasks]);
  }

  /**
   * Deals up to `count` distinct tasks. Starts a new shuffled pass when the current
   * one runs out, skipping tasks already in this deal, so it returns min(count, size).
   */
  deal(count: number): Task[] {
    const dealt: Task[] = [];
    const dealtIds = new Set<string>();
    while (dealt.length < Math.min(count, this.size)) {
      if (this.undealt.length === 0) {
        this.undealt = this.shuffled(
          this.allTasks.filter((task) => !dealtIds.has(task.id))
        );
      }
      const next = this.undealt.shift()!;
      dealt.push(next);
      dealtIds.add(next.id);
    }
    return dealt;
  }

  /** Removes `served` tasks (matched by id) and adds `fresh` ones in their place. */
  replace(served: Task[], fresh: Task[]): void {
    const servedIds = new Set(served.map((task) => task.id));
    const keep = (task: Task) => !servedIds.has(task.id);
    const kept = this.allTasks.filter(keep);
    this.allTasks.length = 0;
    this.allTasks.push(...kept);
    this.undealt = this.undealt.filter(keep);
    this.add(fresh);
  }

  /** A Fisher-Yates shuffled copy of `tasks`. */
  private shuffled(tasks: Task[]): Task[] {
    const result = [...tasks];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [result[i], result[j]] = [result[j]!, result[i]!];
    }
    return result;
  }
}
