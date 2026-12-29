import type {
  codeSnippet,
  DeleteStrategy,
  FeaturedKeyFamily,
  YankStrategy,
} from '../types.js';
import { getMaxLineCountWithoutOvershoot } from '../featuredKeys/featuredMotionResolvers.js';
import {
  BRACKET_TEXT_OBJECT_DELIMITERS,
  type BracketOpenChar,
  getCursorOffsetsSelectingBracketPair,
  isBracketOpenChar,
} from './bracketTextObject.js';
import {
  FEATURED_KEY_FAMILIES,
  getSolverMotionKeys,
} from '../featuredKeys/featuredKeyFamilies.js';
import {
  getLineFromOffset,
  resolveKeyOffset,
  multiKeyResolve,
  findMaxFactor,
} from './graphInfra.js';

function isCountToken(token: string): boolean {
  // In Vim, numeric counts are positive integers (1+). '0' is a motion.
  return /^[1-9]\d*$/.test(token);
}

/**
 * Motions whose count the player can read off the screen: the editor shows relative
 * line numbers, so `8j` means reading an 8 from the gutter. These counts cost what is
 * typed (their digits). Every other count (`3w`, `4l`, `2fx`) means counting words or
 * characters by eye, so it costs its value and the solver never recommends something
 * like `32w`.
 */
const MOTIONS_WITH_VISIBLE_COUNTS: ReadonlySet<string> = new Set([
  'j',
  'k',
  '+',
  '-',
]);

/**
 * Solver cost of the count prefix on `count` × `motion`, not including the motion key.
 * A count of 1 is not typed and costs nothing. Visible counts cost their digits
 * (`12j` → 2); other counts cost one per extra repeat (`3w` → 2, the same as `ww`).
 */
function getCountPrefixWeight(count: number, motion: string): number {
  if (count <= 1) return 0;
  return MOTIONS_WITH_VISIBLE_COUNTS.has(motion)
    ? String(count).length
    : count - 1;
}

function getLastMotionToken(sequence: string[]): string | undefined {
  for (let i = sequence.length - 1; i >= 0; i--) {
    const token = sequence[i];
    if (!token || isCountToken(token)) continue;
    return token;
  }
  return undefined;
}

function getMotionPreferenceScore(sequence: string[]): number {
  const lastMotion = getLastMotionToken(sequence);
  if (!lastMotion) return 0;
  const motionType = lastMotion[0];
  if (motionType === 'f' || motionType === 'F') return 2;
  if (motionType === 't' || motionType === 'T') return 1;
  return 0;
}

function hasTargetedFindMotion(sequence: string[]): boolean {
  return sequence.some((token) => {
    if (!token || isCountToken(token)) return false;
    const motionType = token[0];
    return (
      motionType === 'f' ||
      motionType === 'F' ||
      motionType === 't' ||
      motionType === 'T'
    );
  });
}

function shouldPreferCandidateOnTie(
  candidateSequence: string[],
  currentSequence: string[]
): boolean {
  // Primary tie-breaker: fewer tokens in the sequence.
  if (candidateSequence.length !== currentSequence.length) {
    return candidateSequence.length < currentSequence.length;
  }

  const candidateHasTargetedFind = hasTargetedFindMotion(candidateSequence);
  const currentHasTargetedFind = hasTargetedFindMotion(currentSequence);
  // Prefer simpler motions (no f/F/t/T) when path lengths tie.
  if (candidateHasTargetedFind !== currentHasTargetedFind) {
    return !candidateHasTargetedFind;
  }

  // If both use targeted find motions, prefer f/F over t/T.
  return (
    getMotionPreferenceScore(candidateSequence) >
    getMotionPreferenceScore(currentSequence)
  );
}

/**
 * Extra switches for a solve. `featuredFamilies` turns on niche key families (e.g. `+`,
 * `G`, `%`) on top of the base key set; leaving it empty gives the regular solver that
 * ordinary tasks and their recommended sequences are built on.
 */
export interface SolverOptions {
  featuredFamilies?: readonly FeaturedKeyFamily[];
  /**
   * The motions are typed in visual mode (e.g. the second leg of `v … d`). See
   * leavesVisualCursorPastLineEnd for the one way visual mode moves differently.
   */
  visualMode?: boolean;
  /**
   * Leaves out the f/F/t/T find keys, so a caller can measure how many keystrokes the
   * finds save (the find-on-line practice focus keeps only tasks where they do).
   */
  withoutFindKeys?: boolean;
}

/**
 * True when, in visual mode, this move would leave the cursor past the last character
 * of its line: `$`, or `j` / `k` onto a line shorter than the preferred column. There the
 * editor parks the visual cursor on the line end, one column right of where normal mode
 * stops, so any further motion would land one place off from the solver's model. The
 * move is still fine as the last one of a forward selection: `d` then deletes through
 * the last character. In a backward selection the cursor is the selection's start, so
 * parking past the line end would leave that last character undeleted.
 */
function leavesVisualCursorPastLineEnd(
  neighbor: lazyNeighbor,
  codeSnippet: codeSnippet
): boolean {
  const motion = neighbor.keySequence.at(-1);
  if (motion === '$') return true;
  if (motion !== 'j' && motion !== 'k') return false;
  const lineRange =
    codeSnippet.lineOffsetRanges[
      getLineFromOffset(neighbor.to.offset, codeSnippet)
    ];
  if (!lineRange) return false;
  const lineLength = lineRange[1] - lineRange[0];
  return lineLength > 0 && neighbor.to.preferredX >= lineLength;
}

/** Motion keys that must never take a count, because the editor's count means something else. */
function getKeysThatTakeNoCount(
  families: readonly FeaturedKeyFamily[]
): Set<string> {
  const noCountKeys = new Set<string>();
  for (const family of families) {
    const definition = FEATURED_KEY_FAMILIES[family];
    if (definition.allowsCount) continue;
    for (const key of definition.solverMotionKeys) noCountKeys.add(key);
  }
  return noCountKeys;
}

/**
 * Key data that depends only on which featured families are on, so each solve builds it
 * once up front instead of recomputing it on every Dijkstra pop.
 */
/** @internal test seam */
export interface SolverKeyData {
  /** Niche motion keys (e.g. `+`, `G`) added to every line's motion keys. */
  featuredMotionKeys: string[];
  /** Keys whose count must be capped at 1 because the editor's count means something else. */
  noCountKeys: Set<string>;
  /** True when counted f/F finds are re-expressed as `f{c}` followed by `;` repeats. */
  usesRepeatFind: boolean;
  /** True when the f/F/t/T find keys are left out of the solve. */
  withoutFindKeys: boolean;
}

/** Builds the SolverKeyData for a solve from its enabled featured families. */
/** @internal test seam */
export function buildSolverKeyData(
  families: readonly FeaturedKeyFamily[],
  withoutFindKeys: boolean = false
): SolverKeyData {
  return {
    featuredMotionKeys: getSolverMotionKeys(families),
    noCountKeys: getKeysThatTakeNoCount(families),
    usesRepeatFind: families.includes('REPEAT_FIND'),
    withoutFindKeys,
  };
}

/** True for a find key on a character: `fx`, `F(`, `t;`, `T ` and so on. */
function isTargetedFindKey(key: string): boolean {
  return key.length === 2 && 'fFtT'.includes(key[0]!);
}

/** True for `f{c}` / `F{c}` keys, the only finds that `;` can replay (`t`/`T` land short of the char). */
function isFindKey(key: string): boolean {
  return key[0] === 'f' || key[0] === 'F';
}

/** Stable text form of a family set (sorted, comma-joined) used in the shortest-path cache key. */
function describeFamilySet(families: readonly FeaturedKeyFamily[]): string {
  return [...families].sort().join(',');
}

/**
 * Every motion key the solver may press from `offset`: the base keys, an f/F/t/T key for
 * each distinct character on the cursor's line, plus the keys of the enabled featured
 * families. Feeds getLazyNeighbors, which turns each key into graph edges.
 */
function getMotionKeysForOffset(
  offset: number,
  codeSnippet: codeSnippet,
  featuredKeys: readonly string[] = []
): string[] {
  //adds base keys, and f, F, t, T for every unique letter in a line
  const baseKeys = ['h', 'j', 'k', 'l', 'w', 'e', 'b', '0', '$'];
  const lineNumber = getLineFromOffset(offset, codeSnippet);
  const precomputedKeys = codeSnippet.precomputed?.motionKeysByLine[lineNumber];
  if (precomputedKeys && precomputedKeys.length > 0) {
    return [...precomputedKeys, ...featuredKeys];
  }
  const lineRange = codeSnippet.lineOffsetRanges[lineNumber];
  if (!lineRange) return [...baseKeys, ...featuredKeys];

  const [lineStart, lineEndExclusive] = lineRange;
  const lineText = codeSnippet.code.slice(lineStart, lineEndExclusive);
  const uniqueChars = new Set<string>(lineText);

  const targetedKeys: string[] = [];
  for (const char of uniqueChars) {
    targetedKeys.push(`f${char}`, `F${char}`, `t${char}`, `T${char}`);
  }
  return [...baseKeys, ...targetedKeys, ...featuredKeys];
}

// START LAZY DIJKSTRA CREATION
/** @internal test seam */
export interface vimCursorState {
  offset: number;
  preferredX: number;
}

interface dijkstraStateInfo {
  distance: number;
  sequence: string[];
}

interface heapEntry {
  stateKey: string;
  distance: number;
}

class minHeap {
  private data: heapEntry[] = [];

  isEmpty(): boolean {
    return this.data.length === 0;
  }

  push(entry: heapEntry): void {
    this.data.push(entry);
    this.bubbleUp(this.data.length - 1);
  }

  pop(): heapEntry | undefined {
    if (this.data.length === 0) return undefined;
    if (this.data.length === 1) return this.data.pop();
    const top = this.data[0];
    const last = this.data.pop();
    if (!top || !last) return top;
    this.data[0] = last;
    this.bubbleDown(0);
    return top;
  }

  private bubbleUp(index: number): void {
    let curr = index;
    while (curr > 0) {
      const parent = Math.floor((curr - 1) / 2);
      const currItem = this.data[curr];
      const parentItem = this.data[parent];
      if (!currItem || !parentItem || parentItem.distance <= currItem.distance)
        break;
      this.data[curr] = parentItem;
      this.data[parent] = currItem;
      curr = parent;
    }
  }

  private bubbleDown(index: number): void {
    let curr = index;
    const size = this.data.length;
    while (true) {
      const left = 2 * curr + 1;
      const right = left + 1;
      let smallest = curr;

      const smallestItem = this.data[smallest];
      const leftItem = this.data[left];
      const rightItem = this.data[right];

      if (
        left < size &&
        smallestItem &&
        leftItem &&
        leftItem.distance < smallestItem.distance
      ) {
        smallest = left;
      }
      const nextSmallestItem = this.data[smallest];
      if (
        right < size &&
        nextSmallestItem &&
        rightItem &&
        rightItem.distance < nextSmallestItem.distance
      ) {
        smallest = right;
      }
      if (smallest === curr) break;

      const currItem = this.data[curr];
      const swapItem = this.data[smallest];
      if (!currItem || !swapItem) break;
      this.data[curr] = swapItem;
      this.data[smallest] = currItem;
      curr = smallest;
    }
  }
}

function encodeStateKey(state: vimCursorState): string {
  return `${state.offset}:${state.preferredX}`;
}

function decodeStateKey(key: string): vimCursorState {
  const [offsetString, preferredXString] = key.split(':');
  return {
    offset: Number(offsetString),
    preferredX: Number(preferredXString),
  };
}

/** @internal test seam */
export interface lazyNeighbor {
  to: vimCursorState;
  weight: number;
  keySequence: string[];
}

// For an offset, and for all possible vim keys and their multiples
// From that offset, record all possible resulting offset, weight and keySequence
/** @internal test seam */
export function getLazyNeighbors(
  state: vimCursorState,
  codeSnippet: codeSnippet,
  keyData: SolverKeyData
): lazyNeighbor[] {
  //[{offset, preferredX}, ...]
  const neighbors: lazyNeighbor[] = [];
  const { noCountKeys, usesRepeatFind } = keyData;
  const allKeys = getMotionKeysForOffset(
    state.offset,
    codeSnippet,
    keyData.featuredMotionKeys
  );
  const vimKeys = keyData.withoutFindKeys
    ? allKeys.filter((key) => !isTargetedFindKey(key))
    : allKeys;

  // h, j , k, l, fa, fb, ...
  for (const key of vimKeys) {
    // most amount of times a key can be repeated until the action is redundant

    const keyMaxFactor = Math.min(
      findMaxFactor(state.offset, key, codeSnippet, state.preferredX),
      noCountKeys.has(key) ? 1 : Infinity,
      getMaxLineCountWithoutOvershoot(state.offset, key, codeSnippet)
    );
    if (keyMaxFactor <= 0) continue;
    // [ {offset, relativeX}, ...] all possible resulting { offset, relativeX } for the multiples of the keys

    const allKeyOffsets = multiKeyResolve(
      state.offset,
      key,
      keyMaxFactor,
      codeSnippet,
      state.preferredX
    );

    allKeyOffsets.forEach((tuple, idx) => {
      const [nextOffset, nextPreferredX] = tuple;
      if (nextOffset < 0 || nextPreferredX < 0) return;

      const keySequence: string[] = [];
      if (usesRepeatFind && isFindKey(key) && idx !== 0) {
        // `3fn` is re-expressed as `fn;;` (same weight): the find, then idx repeats
        keySequence.push(key, ...Array<string>(idx).fill(';'));
      } else {
        // this adds the key sequence + its multiple
        if (idx !== 0) keySequence.push(String(idx + 1));
        keySequence.push(key);
      }

      const count = idx + 1;
      neighbors.push({
        to: { offset: nextOffset, preferredX: nextPreferredX },
        // key.length counts f/t/F/T's target character; `fn;;` costs the same as `3fn`.
        weight: getCountPrefixWeight(count, key) + key.length,
        keySequence,
      });
    });
  }

  return neighbors;
}
// Finds shortest vim sequence and weight between two offsets
// Lazy because it calculates all of the possible transition neighbors each time for each state
// instead of the graph already initialized in memory
export function shortestVimSequenceLazy(
  codeSnippet: codeSnippet,
  startingOffset: number,
  targetOffset: number,
  startingPreferredX?: number,
  options: SolverOptions = {}
): [totalWeight: number, keySequence: string[]] {
  const keyData = buildSolverKeyData(
    options.featuredFamilies ?? [],
    options.withoutFindKeys ?? false
  );
  const startLine = getLineFromOffset(startingOffset, codeSnippet);
  const startLineRange =
    startLine >= 0 ? codeSnippet.lineOffsetRanges[startLine] : undefined;
  const defaultPreferredX = startLineRange
    ? startingOffset - startLineRange[0]
    : 0;
  const startState: vimCursorState = {
    offset: startingOffset,
    preferredX: startingPreferredX ?? defaultPreferredX,
  };

  const heap = new minHeap();
  const bestByState = new Map<string, dijkstraStateInfo>();

  //state key is in format 'offset:preferred_x'
  //We initialize the state key for starting offset + its preferred x
  const startKey = encodeStateKey(startState);
  //set startKey's bestByState entry to 0, empty sequence, we are already there
  bestByState.set(startKey, { distance: 0, sequence: [] });

  //min heap gets minimum distance states
  heap.push({ stateKey: startKey, distance: 0 });

  while (!heap.isEmpty()) {
    // {statekey, distance}
    const currentEntry = heap.pop();
    if (!currentEntry) break;

    // {distance, sequence[]} gives current closest distance + sequence for current
    const currentBest = bestByState.get(currentEntry.stateKey);
    if (!currentBest || currentEntry.distance > currentBest.distance) {
      continue; // stale heap entry
    }

    //offset:preferredX --> {offset, preferredX}
    const currentState = decodeStateKey(currentEntry.stateKey);
    //exit condition, finish when the targetOffset is the current node
    if (currentState.offset === targetOffset) {
      return [currentBest.distance, currentBest.sequence];
    }

    //{to: (offset, relativeX}, weight, keySequence} for all added vim motions and multiples
    const neighbors = getLazyNeighbors(currentState, codeSnippet, keyData);
    for (const neighbor of neighbors) {
      const isFinalMoveOfForwardSelection =
        neighbor.to.offset === targetOffset && targetOffset >= startingOffset;
      if (
        options.visualMode &&
        !isFinalMoveOfForwardSelection &&
        leavesVisualCursorPastLineEnd(neighbor, codeSnippet)
      ) {
        continue;
      }
      const neighborKey = encodeStateKey(neighbor.to);
      const candidateDistance = currentBest.distance + neighbor.weight;
      const candidateSequence = [
        ...currentBest.sequence,
        ...neighbor.keySequence,
      ];
      const existing = bestByState.get(neighborKey);

      const isShorterPath = !existing || candidateDistance < existing.distance;
      const isPreferredTie =
        !!existing &&
        candidateDistance === existing.distance &&
        shouldPreferCandidateOnTie(candidateSequence, existing.sequence);

      if (!isShorterPath && !isPreferredTie) continue;

      bestByState.set(neighborKey, {
        distance: candidateDistance,
        sequence: candidateSequence,
      });

      //only add neighbor to heap if we set a new best state
      heap.push({ stateKey: neighborKey, distance: candidateDistance });
    }
  }

  return [-1, []];
}

interface shortestAnyTargetResult {
  targetOffset: number;
  weight: number;
  sequence: string[];
}

// This is for delete tasks, specifically when there's multiple offsets
// where deletion tasks can be deleted from
// example di() will delete inside the next () pair, lots of different offsets
// before the targeted () pair
function shortestVimSequenceLazyToAnyTarget(
  codeSnippet: codeSnippet,
  startingOffset: number,
  targetOffsets: number[],
  startingPreferredX?: number,
  options: SolverOptions = {}
): shortestAnyTargetResult | null {
  const keyData = buildSolverKeyData(
    options.featuredFamilies ?? [],
    options.withoutFindKeys ?? false
  );
  const uniqueTargets = new Set<number>(
    targetOffsets.filter(
      (offset) => offset >= 0 && offset < codeSnippet.code.length
    )
  );
  if (uniqueTargets.size === 0) return null;

  const startLine = getLineFromOffset(startingOffset, codeSnippet);
  const startLineRange =
    startLine >= 0 ? codeSnippet.lineOffsetRanges[startLine] : undefined;
  const defaultPreferredX = startLineRange
    ? startingOffset - startLineRange[0]
    : 0;
  const startState: vimCursorState = {
    offset: startingOffset,
    preferredX: startingPreferredX ?? defaultPreferredX,
  };

  const heap = new minHeap();
  const bestByState = new Map<string, dijkstraStateInfo>();

  const startKey = encodeStateKey(startState);
  bestByState.set(startKey, { distance: 0, sequence: [] });
  heap.push({ stateKey: startKey, distance: 0 });

  let bestTarget: shortestAnyTargetResult | null = null;

  while (!heap.isEmpty()) {
    const currentEntry = heap.pop();
    if (!currentEntry) break;

    if (bestTarget && currentEntry.distance > bestTarget.weight) {
      break;
    }

    const currentBest = bestByState.get(currentEntry.stateKey);
    if (!currentBest || currentEntry.distance > currentBest.distance) {
      continue; // stale heap entry
    }

    const currentState = decodeStateKey(currentEntry.stateKey);
    if (uniqueTargets.has(currentState.offset)) {
      if (
        !bestTarget ||
        currentBest.distance < bestTarget.weight ||
        (currentBest.distance === bestTarget.weight &&
          shouldPreferCandidateOnTie(currentBest.sequence, bestTarget.sequence))
      ) {
        bestTarget = {
          targetOffset: currentState.offset,
          weight: currentBest.distance,
          sequence: currentBest.sequence,
        };
      }
      continue;
    }

    const neighbors = getLazyNeighbors(currentState, codeSnippet, keyData);
    for (const neighbor of neighbors) {
      const neighborKey = encodeStateKey(neighbor.to);
      const candidateDistance = currentBest.distance + neighbor.weight;
      const candidateSequence = [
        ...currentBest.sequence,
        ...neighbor.keySequence,
      ];
      const existing = bestByState.get(neighborKey);

      const isShorterPath = !existing || candidateDistance < existing.distance;
      const isPreferredTie =
        !!existing &&
        candidateDistance === existing.distance &&
        shouldPreferCandidateOnTie(candidateSequence, existing.sequence);

      if (!isShorterPath && !isPreferredTie) continue;

      bestByState.set(neighborKey, {
        distance: candidateDistance,
        sequence: candidateSequence,
      });
      heap.push({ stateKey: neighborKey, distance: candidateDistance });
    }
  }

  return bestTarget;
}

interface deletePlanCandidate {
  sequence: string[];
  weight: number;
}

export interface deleteRecommendation {
  recommendedSequence: string[];
  recommendedWeight: number;
}

interface shortestPathCacheEntry {
  weight: number;
  sequence: string[];
}

const SHORTEST_PATH_CACHE_MAX_ENTRIES = 10000;
const shortestPathCache = new Map<string, shortestPathCacheEntry>();

function getSnippetCacheId(codeSnippet: codeSnippet): string {
  // Stable enough for generated snippets; combine length and start sample to reduce collisions.
  const sample = codeSnippet.code.slice(0, 64);
  return `${codeSnippet.code.length}:${sample}`;
}

function buildShortestPathCacheKey(
  codeSnippet: codeSnippet,
  startOffset: number,
  startPreferredX: number,
  targetOffset: number,
  families: readonly FeaturedKeyFamily[],
  visualMode: boolean,
  withoutFindKeys: boolean
): string {
  return `${getSnippetCacheId(codeSnippet)}|${startOffset}|${startPreferredX}|${targetOffset}|${describeFamilySet(families)}|${visualMode ? 'visual' : 'normal'}|${withoutFindKeys ? 'no-finds' : 'finds'}`;
}

function setCachedShortestPathResult(
  key: string,
  value: shortestPathCacheEntry
): void {
  if (shortestPathCache.has(key)) {
    shortestPathCache.delete(key);
  }
  shortestPathCache.set(key, value);
  if (shortestPathCache.size > SHORTEST_PATH_CACHE_MAX_ENTRIES) {
    const oldestKey = shortestPathCache.keys().next().value;
    if (oldestKey) {
      shortestPathCache.delete(oldestKey);
    }
  }
}

function getShortestVimSequenceLazyMemoized(
  codeSnippet: codeSnippet,
  startingOffset: number,
  targetOffset: number,
  startingPreferredX: number,
  options: SolverOptions = {}
): [totalWeight: number, keySequence: string[]] {
  const key = buildShortestPathCacheKey(
    codeSnippet,
    startingOffset,
    startingPreferredX,
    targetOffset,
    options.featuredFamilies ?? [],
    options.visualMode ?? false,
    options.withoutFindKeys ?? false
  );
  const cached = shortestPathCache.get(key);
  if (cached) {
    return [cached.weight, [...cached.sequence]];
  }

  const [weight, sequence] = shortestVimSequenceLazy(
    codeSnippet,
    startingOffset,
    targetOffset,
    startingPreferredX,
    options
  );
  setCachedShortestPathResult(key, { weight, sequence: [...sequence] });
  return [weight, sequence];
}

function getOffsetColumn(codeSnippet: codeSnippet, offset: number): number {
  const line = getLineFromOffset(offset, codeSnippet);
  const lineRange = line >= 0 ? codeSnippet.lineOffsetRanges[line] : undefined;
  if (!lineRange) return 0;
  return offset - lineRange[0];
}

/**
 * Solver cost of a key sequence: one per keystroke (`fx` = 2), with count prefixes
 * priced by getCountPrefixWeight, so `d 3 e` = 4 and `8 j` = 2.
 */
function getKeySequenceWeight(sequence: string[]): number {
  return sequence.reduce((sum, token, index) => {
    if (!isCountToken(token)) return sum + token.length;
    return sum + getCountPrefixWeight(Number(token), sequence[index + 1] ?? '');
  }, 0);
}

/**
 * Replays a solver key sequence (counts, motions and `;` repeats) from a starting cursor
 * and returns where it ends. Used by the delete/yank planners to find the cursor after
 * navigation. `;` replays the last f/F find, even across other motions, like Vim.
 * @internal test seam
 */
export function replaySequenceEndState(
  codeSnippet: codeSnippet,
  initialOffset: number,
  initialPreferredX: number,
  sequence: string[]
): vimCursorState {
  let offset = initialOffset;
  let preferredX = initialPreferredX;
  let pendingCount: number | null = null;
  let lastFindToken: string | undefined;

  for (const rawToken of sequence) {
    // `;` replays the last f/F find (the next match in the same direction)
    const token = rawToken === ';' && lastFindToken ? lastFindToken : rawToken;
    if (isFindKey(token)) lastFindToken = token;
    if (isCountToken(token)) {
      pendingCount = Number(token);
      continue;
    }
    const repeatCount = pendingCount ?? 1;
    pendingCount = null;
    for (let i = 0; i < repeatCount; i++) {
      [offset, preferredX] = resolveKeyOffset(
        offset,
        token,
        codeSnippet,
        preferredX
      );
    }
  }
  return { offset, preferredX };
}

function getBestCandidate(
  candidates: deletePlanCandidate[]
): deletePlanCandidate | null {
  if (candidates.length === 0) return null;
  let best = candidates[0]!;
  for (let i = 1; i < candidates.length; i++) {
    const candidate = candidates[i]!;
    if (candidate.weight < best.weight) {
      best = candidate;
    }
  }
  return best;
}

function buildSingleAnchorDeletePlan(
  codeSnippet: codeSnippet,
  startingOffset: number,
  startingPreferredX: number,
  anchorOffset: number,
  actionKeys: string[],
  options: SolverOptions
): deletePlanCandidate | null {
  const [navWeight, navSequence] = getShortestVimSequenceLazyMemoized(
    codeSnippet,
    startingOffset,
    anchorOffset,
    startingPreferredX,
    options
  );
  if (navWeight < 0) return null;
  return {
    sequence: [...navSequence, ...actionKeys],
    weight: navWeight + getKeySequenceWeight(actionKeys),
  };
}

function buildAnyAnchorDeletePlan(
  codeSnippet: codeSnippet,
  startingOffset: number,
  startingPreferredX: number,
  anchorOffsets: number[],
  actionKeys: string[],
  options: SolverOptions
): deletePlanCandidate | null {
  const bestNavigation = shortestVimSequenceLazyToAnyTarget(
    codeSnippet,
    startingOffset,
    anchorOffsets,
    startingPreferredX,
    options
  );
  if (!bestNavigation) return null;
  return {
    sequence: [...bestNavigation.sequence, ...actionKeys],
    weight: bestNavigation.weight + getKeySequenceWeight(actionKeys),
  };
}

function buildVisualDeletePlan(
  codeSnippet: codeSnippet,
  startingOffset: number,
  startingPreferredX: number,
  firstAnchor: number,
  secondAnchor: number,
  options: SolverOptions
): deletePlanCandidate | null {
  const [firstNavWeight, firstNavSequence] = getShortestVimSequenceLazyMemoized(
    codeSnippet,
    startingOffset,
    firstAnchor,
    startingPreferredX,
    options
  );
  if (firstNavWeight < 0) return null;

  const firstEndState = replaySequenceEndState(
    codeSnippet,
    startingOffset,
    startingPreferredX,
    firstNavSequence
  );

  // The second leg is typed after `v`, so it follows visual-mode cursor rules.
  const [secondNavWeight, secondNavSequence] =
    getShortestVimSequenceLazyMemoized(
      codeSnippet,
      firstEndState.offset,
      secondAnchor,
      firstEndState.preferredX,
      { ...options, visualMode: true }
    );
  if (secondNavWeight < 0) return null;

  return {
    sequence: [...firstNavSequence, 'v', ...secondNavSequence, 'd'],
    weight: firstNavWeight + 1 + secondNavWeight + 1,
  };
}

function getDeleteRangeForCountedE(
  codeSnippet: codeSnippet,
  offset: number,
  count: number
): [number, number] | null {
  if (count < 1 || codeSnippet.wordIndices.length === 0) return null;
  const startLineNumber = getLineFromOffset(offset, codeSnippet);
  const startLineRange =
    startLineNumber >= 0
      ? codeSnippet.lineOffsetRanges[startLineNumber]
      : undefined;
  if (!startLineRange) return null;

  let currOffset = offset;
  let currPreferredX = currOffset - startLineRange[0];

  for (let i = 0; i < count; i++) {
    const [nextOffset, nextPreferredX] = resolveKeyOffset(
      currOffset,
      'e',
      codeSnippet,
      currPreferredX
    );
    if (nextOffset === currOffset) {
      // No further e-motion available from this position.
      return null;
    }
    currOffset = nextOffset;
    currPreferredX = nextPreferredX;
  }

  // The game editor stops `d{count}e` at the end of the line instead of carrying the
  // count onto the next line, so a range that crosses a line break is not offered.
  if (codeSnippet.code.slice(offset, currOffset).includes('\n')) return null;

  // d{count}e deletes through the target character (inclusive).
  return [offset, Math.min(codeSnippet.code.length, currOffset + 1)];
}

function getMatchingCountedEMotions(
  codeSnippet: codeSnippet,
  from: number,
  to: number
): number[] {
  const matches: number[] = [];
  for (let count = 1; count <= codeSnippet.wordIndices.length; count++) {
    const simulatedRange = getDeleteRangeForCountedE(codeSnippet, from, count);
    if (!simulatedRange) continue;
    const [simulatedFrom, simulatedTo] = simulatedRange;
    if (simulatedFrom === from && simulatedTo === to) {
      matches.push(count);
    }
  }
  return matches;
}

function uniqueValidOffsets(offsets: number[], codeLength: number): number[] {
  const unique = new Set<number>();
  for (const offset of offsets) {
    if (offset >= 0 && offset < codeLength) unique.add(offset);
  }
  return [...unique];
}

/**
 * Opening bracket typed after `da` / `di` for each bracket delete strategy
 * (`PARENTHESIS` → `da(`, `INNER_PARENTHESIS` → `di(`, ...).
 */
const BRACKET_DELETE_STRATEGY_OPEN_CHAR: Partial<
  Record<DeleteStrategy, BracketOpenChar>
> = {
  CURLY_BRACE: '{',
  INNER_CURLY_BRACE: '{',
  PARENTHESIS: '(',
  INNER_PARENTHESIS: '(',
  BRACKET: '[',
  INNER_BRACKET: '[',
};

/**
 * Cursor offsets from which the bracket text object `openChar` (as in `da(` / `di(`)
 * acts on exactly the pair `[pairOpen, pairCloseExclusive)`, per the editor model in
 * bracketTextObject.ts.
 */
function getBracketTextObjectAnchors(
  codeSnippet: codeSnippet,
  openChar: BracketOpenChar,
  pairOpen: number,
  pairCloseExclusive: number
): number[] {
  return getCursorOffsetsSelectingBracketPair(
    codeSnippet.code,
    openChar,
    BRACKET_TEXT_OBJECT_DELIMITERS[openChar],
    pairOpen,
    pairCloseExclusive
  );
}

/**
 * Recommends the shortest key plan to delete code[from, to). For 'TO_END_OF_LINE' the plan
 * assumes `to` is the end of the line containing `from` (before the newline), since `D`
 * deletes exactly that span.
 */
export function getRecommendedDeleteSequence(
  codeSnippet: codeSnippet,
  strategy: DeleteStrategy,
  from: number,
  to: number,
  startingOffset = 0,
  options: SolverOptions = {}
): deleteRecommendation | null {
  const startingPreferredX = getOffsetColumn(codeSnippet, startingOffset);
  const inclusiveEnd = Math.max(from, to - 1);
  const candidates: deletePlanCandidate[] = [];
  const featuredFamilies = options.featuredFamilies ?? [];
  // `D` is offered only when its family is on; otherwise a to-end-of-line delete is solved
  // like any other range, with the visual and counted-`e` plans.
  const usesDeleteToEndOfLine =
    strategy === 'TO_END_OF_LINE' && featuredFamilies.includes('DELETE_TO_EOL');
  const usesBaselinePlans =
    strategy === 'TO_END_OF_LINE' && !usesDeleteToEndOfLine;

  if (usesDeleteToEndOfLine) {
    const candidate = buildSingleAnchorDeletePlan(
      codeSnippet,
      startingOffset,
      startingPreferredX,
      from,
      ['D'],
      options
    );
    if (candidate) candidates.push(candidate);
  }

  if (usesBaselinePlans) {
    // Without the featured `D`, the plain Vim way to clear to end of line is `d$`; it is a
    // baseline plan so `D`'s keystroke savings are measured against `d$`, not against
    // visual mode or counted `e`.
    const deleteToEndCandidate = buildSingleAnchorDeletePlan(
      codeSnippet,
      startingOffset,
      startingPreferredX,
      from,
      ['d', '$'],
      options
    );
    if (deleteToEndCandidate) candidates.push(deleteToEndCandidate);
  }

  if (strategy === 'WORD' || usesBaselinePlans) {
    // Single-character target ranges are reliably handled by x.
    if (to === from + 1) {
      const xCandidate = buildSingleAnchorDeletePlan(
        codeSnippet,
        startingOffset,
        startingPreferredX,
        from,
        ['x'],
        options
      );
      if (xCandidate) candidates.push(xCandidate);
    }

    const matchingCounts = getMatchingCountedEMotions(codeSnippet, from, to);
    for (const count of matchingCounts) {
      const actionKeys = count === 1 ? ['d', 'e'] : ['d', String(count), 'e'];
      const candidate = buildSingleAnchorDeletePlan(
        codeSnippet,
        startingOffset,
        startingPreferredX,
        from,
        actionKeys,
        options
      );
      if (candidate) candidates.push(candidate);
    }
  }

  const bracketOpenChar = BRACKET_DELETE_STRATEGY_OPEN_CHAR[strategy];
  const isOuterBracketStrategy =
    strategy === 'CURLY_BRACE' ||
    strategy === 'PARENTHESIS' ||
    strategy === 'BRACKET';

  if (bracketOpenChar && isOuterBracketStrategy) {
    // `d%` from either bracket of the pair.
    const anchors = uniqueValidOffsets(
      [from, inclusiveEnd],
      codeSnippet.code.length
    );
    for (const anchor of anchors) {
      const candidate = buildSingleAnchorDeletePlan(
        codeSnippet,
        startingOffset,
        startingPreferredX,
        anchor,
        ['d', '%'],
        options
      );
      if (candidate) candidates.push(candidate);
    }

    // `da(` from any cursor that selects this pair: anywhere inside it (outside nested
    // pairs of the same kind) or before it with no enclosing pair in the way.
    const aroundCandidate = buildAnyAnchorDeletePlan(
      codeSnippet,
      startingOffset,
      startingPreferredX,
      getBracketTextObjectAnchors(codeSnippet, bracketOpenChar, from, to),
      ['d', 'a', bracketOpenChar],
      options
    );
    if (aroundCandidate) candidates.push(aroundCandidate);
  }

  if (bracketOpenChar && !isOuterBracketStrategy) {
    // `di(` deletes [from, to), so the pair's brackets sit just outside that range.
    const innerCandidate = buildAnyAnchorDeletePlan(
      codeSnippet,
      startingOffset,
      startingPreferredX,
      getBracketTextObjectAnchors(
        codeSnippet,
        bracketOpenChar,
        from - 1,
        to + 1
      ),
      ['d', 'i', bracketOpenChar],
      options
    );
    if (innerCandidate) candidates.push(innerCandidate);
  }

  if (strategy === 'RANDOM' || usesBaselinePlans) {
    const aToB = buildVisualDeletePlan(
      codeSnippet,
      startingOffset,
      startingPreferredX,
      from,
      inclusiveEnd,
      options
    );
    if (aToB) candidates.push(aToB);

    const bToA = buildVisualDeletePlan(
      codeSnippet,
      startingOffset,
      startingPreferredX,
      inclusiveEnd,
      from,
      options
    );
    if (bToA) candidates.push(bToA);
  }

  const best = getBestCandidate(candidates);
  if (!best) return null;
  return {
    recommendedSequence: best.sequence,
    recommendedWeight: best.weight,
  };
}

export interface yankPasteRecommendation {
  recommendedSequence: string[];
  recommendedWeight: number;
}

/**
 * Solver options for yank+paste planning. `pasteMode: 'before'` means the paste must land
 * immediately before the marker (characterwise) or on a new line above the marked line
 * (linewise), so the plan may end in `P` (needs PASTE_BEFORE) or in `p` one step earlier.
 */
export type YankPasteSolverOptions = SolverOptions & { pasteMode?: 'before' };

interface pasteLegCandidate {
  sequence: string[];
  weight: number;
}

/**
 * Cheapest "navigate to the paste position, then paste" leg starting from `fromOffset`.
 * Without `pasteMode` this is the classic "navigate to pasteOffset, then p". With
 * `pasteMode: 'before'` it is the cheaper of "pasteOffset, then P" (only when
 * PASTE_BEFORE is on) and "one position earlier, then p" (skipped when impossible, i.e.
 * offset 0 or the first line). Linewise pastes accept any offset on the relevant line.
 */
function buildPasteLeg(
  codeSnippet: codeSnippet,
  fromOffset: number,
  pasteOffset: number,
  linewise: boolean,
  options: YankPasteSolverOptions
): pasteLegCandidate | null {
  const fromPreferredX = getOffsetColumn(codeSnippet, fromOffset);
  const navigateTo = (target: number): pasteLegCandidate | null => {
    const [weight, sequence] = getShortestVimSequenceLazyMemoized(
      codeSnippet,
      fromOffset,
      target,
      fromPreferredX,
      options
    );
    return weight < 0 ? null : { sequence, weight };
  };
  const navigateToAnyOnLine = (lineIndex: number): pasteLegCandidate | null => {
    const range = codeSnippet.lineOffsetRanges[lineIndex];
    if (!range) return null;
    const targets: number[] = [];
    for (let i = range[0]; i < range[1]; i++) targets.push(i);
    const best = shortestVimSequenceLazyToAnyTarget(
      codeSnippet,
      fromOffset,
      targets,
      fromPreferredX,
      options
    );
    return best ? { sequence: best.sequence, weight: best.weight } : null;
  };
  const withPasteKey = (
    nav: pasteLegCandidate | null,
    key: 'p' | 'P'
  ): pasteLegCandidate | null =>
    nav ? { sequence: [...nav.sequence, key], weight: nav.weight + 1 } : null;

  if (options.pasteMode !== 'before') {
    // A yanked line pastes below the cursor's line from any column, so any character
    // on the marked line will do; a characterwise paste needs the exact character.
    const nav = linewise
      ? navigateToAnyOnLine(getLineFromOffset(pasteOffset, codeSnippet))
      : navigateTo(pasteOffset);
    return withPasteKey(nav, 'p');
  }

  const candidates: pasteLegCandidate[] = [];
  const canUseP = options.featuredFamilies?.includes('PASTE_BEFORE') ?? false;
  if (linewise) {
    const markedLine = getLineFromOffset(pasteOffset, codeSnippet);
    if (canUseP) {
      const leg = withPasteKey(navigateToAnyOnLine(markedLine), 'P');
      if (leg) candidates.push(leg);
    }
    if (markedLine > 0) {
      const leg = withPasteKey(navigateToAnyOnLine(markedLine - 1), 'p');
      if (leg) candidates.push(leg);
    }
  } else {
    if (canUseP) {
      const leg = withPasteKey(navigateTo(pasteOffset), 'P');
      if (leg) candidates.push(leg);
    }
    if (pasteOffset > 0) {
      const leg = withPasteKey(navigateTo(pasteOffset - 1), 'p');
      if (leg) candidates.push(leg);
    }
  }
  return getBestCandidate(candidates);
}

/**
 * Build a yank+paste plan: navigate to anchor → yank → navigate to paste → paste.
 * `cursorAfterYank` is where the cursor ends up after the yank action.
 */
function buildYankPastePlan(
  codeSnippet: codeSnippet,
  startingOffset: number,
  startingPreferredX: number,
  yankAnchor: number,
  yankActionKeys: string[],
  cursorAfterYank: number,
  pasteOffset: number,
  options: YankPasteSolverOptions
): deletePlanCandidate | null {
  const [navToYankWeight, navToYankSeq] = getShortestVimSequenceLazyMemoized(
    codeSnippet,
    startingOffset,
    yankAnchor,
    startingPreferredX,
    options
  );
  if (navToYankWeight < 0) return null;

  const yankActionWeight = getKeySequenceWeight(yankActionKeys);

  const pasteLeg = buildPasteLeg(
    codeSnippet,
    cursorAfterYank,
    pasteOffset,
    false,
    options
  );
  if (!pasteLeg) return null;

  return {
    sequence: [...navToYankSeq, ...yankActionKeys, ...pasteLeg.sequence],
    weight: navToYankWeight + yankActionWeight + pasteLeg.weight,
  };
}

/**
 * The ways a characterwise paste leg can finish: navigate to the key's offset, then press
 * it. Without `pasteMode` that is just `p` at pasteOffset. With `pasteMode: 'before'`
 * it is `P` at pasteOffset (only when PASTE_BEFORE is on) or `p` one position earlier
 * (impossible at offset 0). Listed in tie-break order: earlier entries win ties.
 */
function getCharacterwisePasteFinishes(
  pasteOffset: number,
  options: YankPasteSolverOptions
): { offset: number; key: 'p' | 'P' }[] {
  if (options.pasteMode !== 'before')
    return [{ offset: pasteOffset, key: 'p' }];
  const finishes: { offset: number; key: 'p' | 'P' }[] = [];
  if (options.featuredFamilies?.includes('PASTE_BEFORE')) {
    finishes.push({ offset: pasteOffset, key: 'P' });
  }
  if (pasteOffset > 0) finishes.push({ offset: pasteOffset - 1, key: 'p' });
  return finishes;
}

/**
 * Cheapest "navigate to an anchor → type `middleKeys` → navigate → finish key" plan, or
 * null if none is strictly cheaper than `weightToBeat` (pass Infinity for no limit). Used for `ya(`, where any of many cursors works and the editor
 * leaves the cursor at that anchor, so the best anchor depends on both legs.
 *
 * One Dijkstra over two phases: phase 0 navigates from the start; reaching an anchor
 * adds an edge (costing `middleKeys`) into phase 1 at the same offset, with the column
 * reset as after an operator; phase 1 navigates until it reaches a finish offset. Costs
 * about the same as a single navigation search, versus one search per anchor.
 */
function shortestAnchorThenFinishPlan(
  codeSnippet: codeSnippet,
  startingOffset: number,
  startingPreferredX: number,
  anchorOffsets: number[],
  middleKeys: string[],
  finishes: { offset: number; key: string }[],
  weightToBeat: number,
  options: SolverOptions
): deletePlanCandidate | null {
  const anchors = new Set(anchorOffsets);
  const finishKeyByOffset = new Map<number, string>();
  for (const finish of finishes) {
    if (!finishKeyByOffset.has(finish.offset)) {
      finishKeyByOffset.set(finish.offset, finish.key);
    }
  }
  if (anchors.size === 0 || finishKeyByOffset.size === 0) return null;

  const keyData = buildSolverKeyData(
    options.featuredFamilies ?? [],
    options.withoutFindKeys ?? false
  );
  const middleWeight = getKeySequenceWeight(middleKeys);
  const heap = new minHeap();
  const bestByState = new Map<string, dijkstraStateInfo>();
  const phaseStateKey = (phase: 0 | 1, state: vimCursorState) =>
    `${phase}|${encodeStateKey(state)}`;

  const relax = (key: string, distance: number, sequence: string[]) => {
    const existing = bestByState.get(key);
    const isShorterPath = !existing || distance < existing.distance;
    const isPreferredTie =
      !!existing &&
      distance === existing.distance &&
      shouldPreferCandidateOnTie(sequence, existing.sequence);
    if (!isShorterPath && !isPreferredTie) return;
    bestByState.set(key, { distance, sequence });
    heap.push({ stateKey: key, distance });
  };

  relax(
    phaseStateKey(0, {
      offset: startingOffset,
      preferredX: startingPreferredX,
    }),
    0,
    []
  );

  while (!heap.isEmpty()) {
    const currentEntry = heap.pop();
    if (!currentEntry) break;
    const currentBest = bestByState.get(currentEntry.stateKey);
    if (!currentBest || currentEntry.distance > currentBest.distance) {
      continue; // stale heap entry
    }
    // Any plan from here costs at least one more key (the finish key).
    if (currentEntry.distance + 1 >= weightToBeat) return null;

    const separator = currentEntry.stateKey.indexOf('|');
    const phase = currentEntry.stateKey.slice(0, separator) === '1' ? 1 : 0;
    const currentState = decodeStateKey(
      currentEntry.stateKey.slice(separator + 1)
    );

    if (phase === 1) {
      const finishKey = finishKeyByOffset.get(currentState.offset);
      if (finishKey !== undefined) {
        // Every finish costs one key, so the first one settled is the cheapest plan.
        return {
          sequence: [...currentBest.sequence, finishKey],
          weight: currentBest.distance + 1,
        };
      }
    } else if (anchors.has(currentState.offset)) {
      relax(
        phaseStateKey(1, {
          offset: currentState.offset,
          preferredX: getOffsetColumn(codeSnippet, currentState.offset),
        }),
        currentBest.distance + middleWeight,
        [...currentBest.sequence, ...middleKeys]
      );
    }

    for (const neighbor of getLazyNeighbors(
      currentState,
      codeSnippet,
      keyData
    )) {
      relax(
        phaseStateKey(phase, neighbor.to),
        currentBest.distance + neighbor.weight,
        [...currentBest.sequence, ...neighbor.keySequence]
      );
    }
  }
  return null;
}

/**
 * Compute recommended vim sequence for a yank+paste task.
 * Strategy-aware: WORD (ye), LINE (yy), BRACKET (y% or ya( / ya[ / ya{).
 */
export function getRecommendedYankPasteSequence(
  codeSnippet: codeSnippet,
  strategy: YankStrategy,
  yankFrom: number,
  yankTo: number,
  pasteOffset: number,
  startingOffset = 0,
  options: YankPasteSolverOptions = {}
): yankPasteRecommendation | null {
  const startingPreferredX = getOffsetColumn(codeSnippet, startingOffset);
  const candidates: deletePlanCandidate[] = [];

  if (strategy === 'WORD') {
    // Single-character words: `ye` overshoots to the end of the *next* word
    // since the cursor is already on the word's last (and only) character.
    // Use `yl` instead, which yanks just the character under the cursor.
    const isSingleChar = yankTo - yankFrom === 1;
    // Navigate to yankFrom → ye/yl → navigate to pasteOffset → p
    // After ye/yl, cursor stays at yankFrom
    const plan = buildYankPastePlan(
      codeSnippet,
      startingOffset,
      startingPreferredX,
      yankFrom,
      isSingleChar ? ['y', 'l'] : ['y', 'e'],
      yankFrom,
      pasteOffset,
      options
    );
    if (plan) candidates.push(plan);
  }

  if (strategy === 'LINE') {
    // Navigate to any char on the yank line → yy (or Y) → navigate to paste → paste
    // After yy, cursor stays at the anchor position
    const lineIndex = getLineFromOffset(yankFrom, codeSnippet);
    const lineRange =
      lineIndex >= 0 ? codeSnippet.lineOffsetRanges[lineIndex] : undefined;
    if (lineRange) {
      const lineAnchors: number[] = [];
      for (let i = lineRange[0]; i < lineRange[1]; i++) lineAnchors.push(i);
      const bestNav = shortestVimSequenceLazyToAnyTarget(
        codeSnippet,
        startingOffset,
        lineAnchors,
        startingPreferredX,
        options
      );
      if (bestNav) {
        const anchorOffset = bestNav.targetOffset;
        const pasteLeg = buildPasteLeg(
          codeSnippet,
          anchorOffset,
          pasteOffset,
          true,
          options
        );
        if (pasteLeg) {
          const yankLineKeys: string[][] = [['y', 'y']];
          if (options.featuredFamilies?.includes('YANK_LINE')) {
            yankLineKeys.push(['Y']);
          }
          for (const yankKeys of yankLineKeys) {
            candidates.push({
              sequence: [
                ...bestNav.sequence,
                ...yankKeys,
                ...pasteLeg.sequence,
              ],
              weight: bestNav.weight + yankKeys.length + pasteLeg.weight,
            });
          }
        }
      }
    }
  }

  if (strategy === 'BRACKET') {
    // Navigate to either bracket endpoint → y% → navigate to pasteOffset → p.
    // The game editor leaves the cursor where `y%` was typed (unlike Vim, which moves
    // it to the opening bracket), so the paste leg starts from the anchor.
    const inclusiveEnd = Math.max(yankFrom, yankTo - 1);
    const anchors = uniqueValidOffsets(
      [yankFrom, inclusiveEnd],
      codeSnippet.code.length
    );
    for (const anchor of anchors) {
      const plan = buildYankPastePlan(
        codeSnippet,
        startingOffset,
        startingPreferredX,
        anchor,
        ['y', '%'],
        anchor,
        pasteOffset,
        options
      );
      if (plan) candidates.push(plan);
    }

    // `ya(` from any cursor that selects this pair. The game editor leaves the cursor
    // where it was after `ya(`, so the paste leg starts from that same anchor.
    const bracketOpenChar = codeSnippet.code[yankFrom];
    if (isBracketOpenChar(bracketOpenChar)) {
      const plan = shortestAnchorThenFinishPlan(
        codeSnippet,
        startingOffset,
        startingPreferredX,
        getBracketTextObjectAnchors(
          codeSnippet,
          bracketOpenChar,
          yankFrom,
          yankTo
        ),
        ['y', 'a', bracketOpenChar],
        getCharacterwisePasteFinishes(pasteOffset, options),
        getBestCandidate(candidates)?.weight ?? Infinity,
        options
      );
      if (plan) candidates.push(plan);
    }
  }

  const best = getBestCandidate(candidates);
  if (!best) return null;
  return {
    recommendedSequence: best.sequence,
    recommendedWeight: best.weight,
  };
}
