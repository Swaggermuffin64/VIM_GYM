import type { FeaturedKeyFamily, Task } from './types.js';
import { FeaturedTaskDeck } from './featuredPracticeDeck.js';

/** Tasks in one focused practice session. A family is ready once it holds this many. */
export const FOCUSED_SESSION_TASK_COUNT = 10;

/** Generation tries allowed per wanted task when filling or topping up a pool. */
export const FILL_TRIES_PER_TASK = 25;

/** Failed or empty jobs in a row after which a family waits for its next pick. */
export const MAX_FAILURES_IN_A_ROW = 5;

/** Longest wait between retries of a failing family. */
const MAX_RETRY_DELAY_MS = 60_000;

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
  /** Tasks to hold per family (100 in production). Never exceeded. */
  poolSize: number;
  generateBatch: GenerateFeaturedBatch;
  /** First retry delay after a failed job; doubles per failure in a row. Default 1s. */
  retryDelayMs?: number;
  random?: () => number;
}

/** Per-family refill bookkeeping. */
interface FamilyState {
  deck: FeaturedTaskDeck;
  /** Dealt tasks still in the deck, waiting to be swapped for fresh ones (by id). */
  served: Map<string, Task>;
  failuresInARow: number;
  /** Set after MAX_FAILURES_IN_A_ROW; cleared by the family's next pick. */
  pausedUntilNextPick: boolean;
}

/**
 * The pre-generated task pools behind focused practice: one shuffled deck per
 * featured-key family. Used by taskPool.ts in pregenerated mode only.
 *
 * All generation goes through one refill queue that runs a single session-sized job
 * at a time, taking families in turn. That keeps background CPU to one worker on a
 * small machine, gives every family its first session after one round, and makes the
 * size rules easy to hold:
 * - a family fills up to poolSize and never past it;
 * - each dealt task is swapped for a fresh one later (1:1), so a deck keeps turning
 *   over for heavy drillers, and a burst of picks queues each task at most once;
 * - a short batch just means another job; a failed or empty job is retried with
 *   backoff, and after MAX_FAILURES_IN_A_ROW the family waits for its next pick.
 */
export class FeaturedPracticePools {
  private readonly families = new Map<FeaturedKeyFamily, FamilyState>();
  private readonly familyOrder: FeaturedKeyFamily[];
  private nextFamilyIndex = 0;
  private refillRun: Promise<void> | null = null;

  constructor(private readonly options: FeaturedPracticePoolsOptions) {
    this.familyOrder = [...options.families];
    for (const family of options.families) {
      this.families.set(family, {
        deck: new FeaturedTaskDeck(options.random),
        served: new Map(),
        failuresInARow: 0,
        pausedUntilNextPick: false,
      });
    }
  }

  /** How many tasks a family's pool holds. */
  sizeOf(family: FeaturedKeyFamily): number {
    return this.families.get(family)?.deck.size ?? 0;
  }

  /** Fills every family to poolSize; resolves once the refill queue is idle. */
  async fillAll(): Promise<void> {
    this.startRefills();
    await this.whenIdle();
  }

  /** Resolves once no refill job is running or queued. */
  async whenIdle(): Promise<void> {
    while (this.refillRun) await this.refillRun;
  }

  /**
   * Deals one session for `family`, or `warming-up` while it holds too few tasks.
   * Either way the family's refills are (re)started in the background.
   */
  pick(family: FeaturedKeyFamily): FeaturedPracticePick {
    const state = this.families.get(family);
    if (!state) return { status: 'warming-up' };
    state.pausedUntilNextPick = false;
    if (state.deck.size < FOCUSED_SESSION_TASK_COUNT) {
      this.startRefills();
      return { status: 'warming-up' };
    }
    const tasks = state.deck.deal(FOCUSED_SESSION_TASK_COUNT);
    for (const task of tasks) state.served.set(task.id, task);
    this.startRefills();
    return { status: 'ready', tasks };
  }

  /** Starts the refill queue unless it is already running. */
  private startRefills(): void {
    if (this.refillRun) return;
    this.refillRun = this.runRefills().finally(() => {
      this.refillRun = null;
      // A pick may have queued work after the run's last check.
      if (this.nextFamilyNeedingWork()) this.startRefills();
    });
  }

  /** Runs one job at a time until no family needs work. */
  private async runRefills(): Promise<void> {
    let family = this.nextFamilyNeedingWork();
    while (family) {
      await this.runOneJob(family, this.families.get(family)!);
      family = this.nextFamilyNeedingWork();
    }
  }

  /** The next family, in turn, that is short of poolSize or has served tasks to swap. */
  private nextFamilyNeedingWork(): FeaturedKeyFamily | undefined {
    for (let step = 0; step < this.familyOrder.length; step++) {
      const index = (this.nextFamilyIndex + step) % this.familyOrder.length;
      const family = this.familyOrder[index]!;
      const state = this.families.get(family)!;
      const needsWork =
        state.deck.size < this.options.poolSize || state.served.size > 0;
      if (needsWork && !state.pausedUntilNextPick) {
        this.nextFamilyIndex = (index + 1) % this.familyOrder.length;
        return family;
      }
    }
    return undefined;
  }

  /** Generates one batch for `family` and folds it into the deck. */
  private async runOneJob(
    family: FeaturedKeyFamily,
    state: FamilyState
  ): Promise<void> {
    const missing = this.options.poolSize - state.deck.size;
    const wanted = Math.min(
      FOCUSED_SESSION_TASK_COUNT,
      missing + state.served.size
    );
    let batch: Task[];
    try {
      batch = await this.options.generateBatch(
        family,
        wanted,
        FILL_TRIES_PER_TASK
      );
    } catch (error) {
      console.error(
        `[FeaturedPractice] ${family} generation job failed:`,
        error
      );
      batch = [];
    }
    if (batch.length === 0) {
      await this.recordFailure(family, state);
      return;
    }
    state.failuresInARow = 0;
    this.addFreshTasks(state, batch.slice(0, wanted));
  }

  /**
   * Swaps up to `fresh.length` served tasks for fresh ones, and adds the rest only
   * while the deck is short of poolSize, so the deck never grows past it.
   */
  private addFreshTasks(state: FamilyState, fresh: Task[]): void {
    const retiring = [...state.served.values()].slice(0, fresh.length);
    for (const task of retiring) state.served.delete(task.id);
    const room = this.options.poolSize - state.deck.size + retiring.length;
    state.deck.replace(retiring, fresh.slice(0, room));
  }

  /** Backs off before the family's next job; pauses it after too many in a row. */
  private async recordFailure(
    family: FeaturedKeyFamily,
    state: FamilyState
  ): Promise<void> {
    state.failuresInARow++;
    if (state.failuresInARow >= MAX_FAILURES_IN_A_ROW) {
      console.warn(
        `[FeaturedPractice] ${family} paused at ${state.deck.size}/${this.options.poolSize} tasks after ${state.failuresInARow} failed jobs; its next pick retries`
      );
      state.failuresInARow = 0;
      state.pausedUntilNextPick = true;
      return;
    }
    const baseDelay = this.options.retryDelayMs ?? 1000;
    const delay = Math.min(
      MAX_RETRY_DELAY_MS,
      baseDelay * 2 ** (state.failuresInARow - 1)
    );
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
