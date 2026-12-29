import type { FeaturedKeyFamily, Task } from './types.js';
import { FeaturedTaskDeck } from './featuredPracticeDeck.js';

/** Tasks in one focused practice session. A family is ready once it holds this many. */
export const FOCUSED_SESSION_TASK_COUNT = 10;

/** Generation tries allowed per wanted task when filling or topping up a pool. */
export const FILL_TRIES_PER_TASK = 25;

/** Generates up to `count` tasks teaching `family` (in production, on a worker thread). */
export type GenerateFeaturedBatch = (
  family: FeaturedKeyFamily,
  count: number,
  triesPerTask: number
) => Promise<Task[]>;

/** What a focused practice request gets: a session, or "try again shortly". */
export type FeaturedPracticePick =
  | { status: 'ready'; tasks: Task[] }
  | { status: 'warming-up' };

/** Settings for FeaturedPracticePools. */
export interface FeaturedPracticePoolsOptions {
  families: FeaturedKeyFamily[];
  /** Tasks to hold per family (100 in production). */
  poolSize: number;
  generateBatch: GenerateFeaturedBatch;
  random?: () => number;
}

/**
 * The pre-generated task pools behind focused practice: one shuffled deck per
 * featured-key family. fillAll fills every family in session-sized jobs, so a family
 * is ready after its first job instead of after all of them. pick deals a session and
 * then replaces the dealt tasks with fresh ones in the background. Used by taskPool.ts
 * in pregenerated mode only.
 */
export class FeaturedPracticePools {
  private readonly decks = new Map<FeaturedKeyFamily, FeaturedTaskDeck>();

  constructor(private readonly options: FeaturedPracticePoolsOptions) {
    for (const family of options.families) {
      this.decks.set(family, new FeaturedTaskDeck(options.random));
    }
  }

  /** How many tasks a family's pool holds. */
  sizeOf(family: FeaturedKeyFamily): number {
    return this.decks.get(family)?.size ?? 0;
  }

  /**
   * Fills every family's pool to poolSize, all families at once. A family whose job
   * returns nothing is left as it is, with a warning, so a broken generator cannot
   * loop forever.
   */
  async fillAll(): Promise<void> {
    await Promise.all(
      this.options.families.map((family) => this.fillFamily(family))
    );
  }

  /** Deals one session for `family`, or `warming-up` while it holds too few tasks. */
  pick(family: FeaturedKeyFamily): FeaturedPracticePick {
    const deck = this.decks.get(family);
    if (!deck || deck.size < FOCUSED_SESSION_TASK_COUNT) {
      return { status: 'warming-up' };
    }
    const tasks = deck.deal(FOCUSED_SESSION_TASK_COUNT);
    void this.topUp(family, deck, tasks);
    return { status: 'ready', tasks };
  }

  private async fillFamily(family: FeaturedKeyFamily): Promise<void> {
    const deck = this.decks.get(family)!;
    while (deck.size < this.options.poolSize) {
      const wanted = Math.min(
        FOCUSED_SESSION_TASK_COUNT,
        this.options.poolSize - deck.size
      );
      const batch = await this.options.generateBatch(
        family,
        wanted,
        FILL_TRIES_PER_TASK
      );
      if (batch.length === 0) {
        console.warn(
          `[FeaturedPractice] ${family} stopped at ${deck.size}/${this.options.poolSize} tasks: a batch generated nothing`
        );
        return;
      }
      deck.add(batch);
    }
  }

  /** Swaps the tasks just dealt for fresh ones; on failure the deck keeps them. */
  private async topUp(
    family: FeaturedKeyFamily,
    deck: FeaturedTaskDeck,
    served: Task[]
  ): Promise<void> {
    try {
      const fresh = await this.options.generateBatch(
        family,
        served.length,
        FILL_TRIES_PER_TASK
      );
      if (fresh.length > 0) deck.replace(served, fresh);
    } catch (error) {
      console.error(`[FeaturedPractice] ${family} top-up failed:`, error);
    }
  }
}
