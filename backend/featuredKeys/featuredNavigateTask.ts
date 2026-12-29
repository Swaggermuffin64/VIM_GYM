import { randomUUID } from 'crypto';
import type {
  codeSnippet,
  FeaturedKeyFamily,
  Position,
  PositionTask,
} from '../types.js';
import {
  replaySequenceEndState,
  shortestVimSequenceLazy,
} from '../multiplayer/vimGraph.js';
import {
  buildFeaturedKeyHint,
  FEATURED_KEY_FAMILIES,
  getFamiliesForTaskType,
} from './featuredKeyFamilies.js';
import { MAX_FEATURED_GENERATION_ATTEMPTS } from './featuredTaskConfig.js';
import { getTaskStartCandidates } from '../taskStartOffset.js';

/** Snippets taller than this are not featured for `M` (the whole snippet must fit on screen). */
export const SCREEN_LINES_MAX_SNIPPET_LINES = 16;

/** A REPEAT_FIND plan only teaches `;` when the target is at least this many matches past the start. */
const MIN_EARLIER_MATCHES_FOR_REPEAT_FIND = 2;

const BRACKET_CHARACTERS = '(){}[]';

function isWhitespace(character: string | undefined): boolean {
  return character === undefined || /\s/.test(character);
}

/** Splits snippet code into lines with each line's starting offset. */
function getLineStartOffsets(code: string): number[] {
  const starts = [0];
  for (let i = 0; i < code.length; i++) {
    if (code[i] === '\n') starts.push(i + 1);
  }
  return starts;
}

/** Converts a document offset to the PositionTask position (1-indexed line, 0-indexed column). */
function offsetToPosition(code: string, offset: number): Position {
  const lineStarts = getLineStartOffsets(code);
  let line = 0;
  while (
    line + 1 < lineStarts.length &&
    (lineStarts[line + 1] ?? 0) <= offset
  ) {
    line++;
  }
  return { line: line + 1, col: offset - (lineStarts[line] ?? 0) };
}

/** Offset of the end (exclusive, before the newline) of the line starting at lineStart. */
function getLineEndOffset(code: string, lineStart: number): number {
  const newline = code.indexOf('\n', lineStart);
  return newline === -1 ? code.length : newline;
}

/** First non-blank offset of every line (lines that are entirely blank are skipped). */
function getFirstNonBlankOffsets(code: string): number[] {
  const offsets: number[] = [];
  for (const lineStart of getLineStartOffsets(code)) {
    const lineEnd = getLineEndOffset(code, lineStart);
    for (let i = lineStart; i < lineEnd; i++) {
      if (!isWhitespace(code[i])) {
        offsets.push(i);
        break;
      }
    }
  }
  return offsets;
}

/**
 * Non-blank offsets on the middle line (where `M` lands), the only targets where `M`
 * can beat the base keys.
 */
function getMiddleLineOffsets(code: string): number[] {
  const lineStarts = getLineStartOffsets(code);
  const middleLineStart =
    lineStarts[Math.floor((lineStarts.length - 1) / 2)] ?? 0;
  const middleLineEnd = getLineEndOffset(code, middleLineStart);
  const offsets: number[] = [];
  for (let i = middleLineStart; i < middleLineEnd; i++) {
    if (!isWhitespace(code[i])) offsets.push(i);
  }
  return offsets;
}

/** Start offsets of every word (letters, digits, underscore) that occurs at least twice. */
function getRepeatedWordStartOffsets(code: string): number[] {
  const startsByWord = new Map<string, number[]>();
  for (const match of code.matchAll(/\w+/g)) {
    const starts = startsByWord.get(match[0]) ?? [];
    starts.push(match.index ?? 0);
    startsByWord.set(match[0], starts);
  }
  return [...startsByWord.values()]
    .filter((starts) => starts.length >= 2)
    .flat()
    .sort((a, b) => a - b);
}

/** Offsets of non-blank characters that are at least the 3rd occurrence of that character on their line. */
function getThirdOrLaterOccurrenceOffsets(code: string): number[] {
  const offsets: number[] = [];
  for (const lineStart of getLineStartOffsets(code)) {
    const lineEnd = getLineEndOffset(code, lineStart);
    const seenCounts = new Map<string, number>();
    for (let i = lineStart; i < lineEnd; i++) {
      const character = code[i] as string;
      const seen = (seenCounts.get(character) ?? 0) + 1;
      seenCounts.set(character, seen);
      if (seen >= 3 && !isWhitespace(character)) offsets.push(i);
    }
  }
  return offsets;
}

/**
 * Lists the offsets where a family's keys tend to beat the base key set, so the generator
 * spends its attempts on promising targets. Used by tryGenerateFeaturedNavigateTask.
 */
export function getFeaturedTargetCandidates(
  family: FeaturedKeyFamily,
  codeSnippet: codeSnippet
): number[] {
  const code = codeSnippet.code;
  switch (family) {
    case 'LINE_FIRST_CHAR':
    case 'FILE_EDGES':
      return getFirstNonBlankOffsets(code);
    case 'SCREEN_LINES':
      return getLineStartOffsets(code).length > SCREEN_LINES_MAX_SNIPPET_LINES
        ? []
        : getMiddleLineOffsets(code);
    case 'MATCH_BRACKET':
    case 'ENCLOSING_BRACKET':
      return [...code].flatMap((character, offset) =>
        BRACKET_CHARACTERS.includes(character) ? [offset] : []
      );
    case 'WORD_SEARCH':
      return getRepeatedWordStartOffsets(code);
    case 'REPEAT_FIND':
      return getThirdOrLaterOccurrenceOffsets(code);
    default:
      return [];
  }
}

/** Picks a random item, or undefined for an empty list. */
function pickRandom<T>(
  items: readonly T[],
  random: () => number
): T | undefined {
  return items[Math.floor(random() * items.length)];
}

/**
 * For REPEAT_FIND: starts on the target's line, before it, with at least two earlier
 * copies of the target character between start and target (so `f{c}` `;` `;` is the plan).
 */
function getRepeatFindStartOffsets(
  code: string,
  targetOffset: number
): number[] {
  const targetCharacter = code[targetOffset] as string;
  const lineStart = code.lastIndexOf('\n', targetOffset - 1) + 1;
  const starts: number[] = [];
  let earlierMatches = 0;
  for (let i = targetOffset - 1; i >= lineStart; i--) {
    if (
      earlierMatches >= MIN_EARLIER_MATCHES_FOR_REPEAT_FIND &&
      !isWhitespace(code[i])
    ) {
      starts.push(i);
    }
    if (code[i] === targetCharacter) earlierMatches++;
  }
  return starts;
}

/**
 * Builds the explicit `f{c}` + `;`×n plan from start to a later same-line character,
 * or null if the character cannot be reached that way.
 */
function buildRepeatFindPlan(
  code: string,
  startOffset: number,
  targetOffset: number
): string[] | null {
  const character = code[targetOffset] as string;
  let matchesUpToTarget = 0;
  for (let i = startOffset + 1; i <= targetOffset; i++) {
    if (code[i] === character) matchesUpToTarget++;
  }
  if (matchesUpToTarget < 1) return null;
  return [`f${character}`, ...Array(matchesUpToTarget - 1).fill(';')];
}

function sequenceUsesFamilyKey(
  family: FeaturedKeyFamily,
  sequence: readonly string[]
): boolean {
  const familyKeys =
    family === 'REPEAT_FIND'
      ? [';', ',']
      : FEATURED_KEY_FAMILIES[family].solverMotionKeys;
  return sequence.some((token) => familyKeys.includes(token));
}

interface FeaturedPlan {
  weight: number;
  sequence: string[];
}

/**
 * The navigation families other than `family`. A featured plan must beat the best route
 * that uses all of them too, so a task never teaches `]}` where `G` would be faster.
 */
function getOtherNavigationFamilies(
  family: FeaturedKeyFamily
): FeaturedKeyFamily[] {
  return getFamiliesForTaskType('navigate').filter((other) => other !== family);
}

/**
 * Chooses the featured plan for one (start, target) pair, or null when the pair does not
 * teach the family. The plan uses the base keys plus this family; the baseline is the
 * best route with the base keys plus every other navigation family. Strict families need
 * a strictly cheaper family plan; REPEAT_FIND accepts ties and may substitute the
 * explicit `f{c};;` plan when the solver prefers an equal-weight plan without `;`.
 * @internal test seam
 */
export function planFeaturedNavigation(
  family: FeaturedKeyFamily,
  snippet: codeSnippet,
  startOffset: number,
  targetOffset: number
): { featured: FeaturedPlan; baseWeight: number } | null {
  const startColumn = offsetToPosition(snippet.code, startOffset).col;
  const [baseWeight] = shortestVimSequenceLazy(
    snippet,
    startOffset,
    targetOffset,
    startColumn,
    { featuredFamilies: getOtherNavigationFamilies(family) }
  );
  const [featuredWeight, featuredSequence] = shortestVimSequenceLazy(
    snippet,
    startOffset,
    targetOffset,
    startColumn,
    { featuredFamilies: [family] }
  );
  if (baseWeight < 0 || featuredWeight < 0) return null;

  const { requiresStrictSavings } = FEATURED_KEY_FAMILIES[family];
  const savesKeystrokes = featuredWeight < baseWeight;
  if (
    !savesKeystrokes &&
    (requiresStrictSavings || featuredWeight > baseWeight)
  )
    return null;

  if (sequenceUsesFamilyKey(family, featuredSequence)) {
    return {
      featured: { weight: featuredWeight, sequence: featuredSequence },
      baseWeight,
    };
  }
  if (family !== 'REPEAT_FIND') return null;

  // The solver tied with a plan that has no `;`; use the explicit `f{c};;` plan if it is optimal.
  const explicitPlan = buildRepeatFindPlan(
    snippet.code,
    startOffset,
    targetOffset
  );
  if (!explicitPlan) return null;
  const explicitWeight = explicitPlan[0]!.length + explicitPlan.length - 1;
  if (explicitWeight !== featuredWeight) return null;
  const landing = replaySequenceEndState(
    snippet,
    startOffset,
    startColumn,
    explicitPlan
  );
  if (landing.offset !== targetOffset) return null;
  return {
    featured: { weight: explicitWeight, sequence: explicitPlan },
    baseWeight,
  };
}

/**
 * Tries to build a navigate task whose best solution uses the given family's keys
 * (strictly fewer keystrokes than the base keys plus every other featured navigation
 * key, or a tie for REPEAT_FIND). Starts the
 * cursor at a random non-blank offset so backward keys can win. Returns null if no
 * attempt succeeds; Task 9's selector then falls back to a regular task.
 */
export function tryGenerateFeaturedNavigateTask(
  family: FeaturedKeyFamily,
  snippetData: codeSnippet,
  random: () => number
): PositionTask | null {
  const candidates = getFeaturedTargetCandidates(family, snippetData);
  if (candidates.length === 0) return null;
  const startPool = getTaskStartCandidates(snippetData.code);

  for (let attempt = 0; attempt < MAX_FEATURED_GENERATION_ATTEMPTS; attempt++) {
    const targetOffset = pickRandom(candidates, random);
    if (targetOffset === undefined) return null;
    const startOffset =
      family === 'REPEAT_FIND'
        ? pickRandom(
            getRepeatFindStartOffsets(snippetData.code, targetOffset),
            random
          )
        : pickRandom(startPool, random);
    if (startOffset === undefined || startOffset === targetOffset) continue;

    const plan = planFeaturedNavigation(
      family,
      snippetData,
      startOffset,
      targetOffset
    );
    if (!plan) continue;

    return {
      id: randomUUID(),
      type: 'navigate',
      description: 'Move cursor to the highlighted character',
      codeSnippet: snippetData.code,
      targetPosition: offsetToPosition(snippetData.code, targetOffset),
      targetOffset,
      startOffset,
      featuredKey: buildFeaturedKeyHint(
        family,
        plan.baseWeight - plan.featured.weight
      ),
      recommendedSequence: plan.featured.sequence,
      recommendedWeight: plan.featured.weight,
    };
  }
  return null;
}
