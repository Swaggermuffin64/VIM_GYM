import { describe, expect, it } from 'vitest';
import { FeaturedTaskDeck } from './featuredPracticeDeck.js';
import { mulberry32 } from './featuredKeys/testRandom.js';
import type { Task } from './types.js';

/** Minimal stand-in tasks; the deck only cares about identity. */
function makeTasks(count: number, prefix = 't'): Task[] {
  return Array.from(
    { length: count },
    (_, i) => ({ id: `${prefix}${i}`, type: 'navigate' }) as unknown as Task
  );
}

const idsOf = (tasks: Task[]) => tasks.map((task) => task.id);

describe('FeaturedTaskDeck', () => {
  it('deals one full pass of 100 tasks in 10 sessions with no repeats', () => {
    const deck = new FeaturedTaskDeck(mulberry32(1));
    deck.add(makeTasks(100));
    const dealt = Array.from({ length: 10 }, () => idsOf(deck.deal(10))).flat();
    expect(new Set(dealt).size).toBe(100);
  });

  it('reshuffles and keeps dealing after a full pass', () => {
    const deck = new FeaturedTaskDeck(mulberry32(2));
    deck.add(makeTasks(20));
    deck.deal(10);
    deck.deal(10);
    const next = deck.deal(10);
    expect(next).toHaveLength(10);
    expect(new Set(idsOf(next)).size).toBe(10);
  });

  it('deals every remaining task, distinct, when it holds fewer than asked', () => {
    const deck = new FeaturedTaskDeck(mulberry32(3));
    deck.add(makeTasks(4));
    const dealt = deck.deal(10);
    expect(dealt).toHaveLength(4);
    expect(new Set(idsOf(dealt)).size).toBe(4);
  });

  it('deals nothing from an empty deck', () => {
    expect(new FeaturedTaskDeck().deal(10)).toEqual([]);
  });

  it('replaces served tasks with fresh ones and keeps its size', () => {
    const deck = new FeaturedTaskDeck(mulberry32(4));
    deck.add(makeTasks(30));
    const served = deck.deal(10);
    deck.replace(served, makeTasks(10, 'fresh'));
    expect(deck.size).toBe(30);
    const everything = Array.from({ length: 3 }, () =>
      idsOf(deck.deal(10))
    ).flat();
    for (const id of idsOf(served)) expect(everything).not.toContain(id);
    expect(everything.filter((id) => id.startsWith('fresh'))).toHaveLength(10);
  });
});
