import { randomUUID } from 'node:crypto';
import type {
  codeSnippet,
  FeaturedKeyFamily,
  IntTuple,
  YankPasteTask,
  YankStrategy,
} from '../types.js';
import {
  getRecommendedYankPasteSequence,
  type yankPasteRecommendation,
} from '../multiplayer/vimGraph.js';
import {
  characterwisePasteResults,
  linewisePasteResults,
} from '../taskBuilders.js';
import { buildFeaturedKeyHint } from './featuredKeyFamilies.js';
import { MAX_FEATURED_GENERATION_ATTEMPTS } from './featuredTaskConfig.js';
import { pickRandomTaskStartOffset } from '../taskStartOffset.js';

/** Single-character lines are skipped for line yanks so `yy` is never confused with `yl`. */
const MIN_YANKABLE_LINE_LENGTH = 2;

/** Keystrokes credited to `P` when no plan without it exists (offset 0 / first line). */
const KEYSTROKES_SAVED_WHEN_P_IS_ONLY_WAY = 1;

interface LineYankChoice {
  yankLine: IntTuple;
  pasteLine: IntTuple;
}

/** Picks a yankable line and a different line to paste at, or null if the snippet cannot offer that. */
function pickLineYankChoice(
  snippetData: codeSnippet,
  random: () => number
): LineYankChoice | null {
  const lines = snippetData.lineOffsetRanges;
  const yankableLines = lines.filter(
    ([from, to]) => to - from >= MIN_YANKABLE_LINE_LENGTH
  );
  if (yankableLines.length === 0 || lines.length < 2) return null;
  const yankLine = yankableLines[Math.floor(random() * yankableLines.length)]!;
  const otherLines = lines.filter((line) => line !== yankLine);
  const pasteLine = otherLines[Math.floor(random() * otherLines.length)]!;
  return { yankLine, pasteLine };
}

/** The four documents a linewise yank accepts: linewise p/P and characterwise p/P at the marker. */
function buildLinewiseYankResults(
  code: string,
  yankedText: string,
  pasteLine: IntTuple
): string[] {
  const linewise = linewisePasteResults(code, pasteLine, yankedText);
  const characterwise = characterwisePasteResults(
    code,
    pasteLine[0],
    yankedText
  );
  return [
    linewise.below,
    linewise.above,
    characterwise.after,
    characterwise.before,
  ];
}

function buildFeaturedYankPasteTask(fields: {
  code: string;
  yankRange: IntTuple;
  pasteOffset: number;
  expectedResults: string[];
  strategy: YankStrategy;
  linewise: boolean;
  description: string;
  pasteMode?: 'before';
  recommendation: yankPasteRecommendation;
  family: FeaturedKeyFamily;
  keystrokesSaved: number;
  startOffset: number;
}): YankPasteTask {
  const [from, to] = fields.yankRange;
  return {
    id: randomUUID(),
    type: 'yank_paste',
    description: fields.description,
    codeSnippet: fields.code,
    yankRange: { from, to },
    pasteOffset: fields.pasteOffset,
    expectedResults: fields.expectedResults,
    yankedText: fields.code.slice(from, to),
    strategy: fields.strategy,
    ...(fields.linewise ? { linewise: true } : {}),
    ...(fields.pasteMode ? { pasteMode: fields.pasteMode } : {}),
    startOffset: fields.startOffset,
    featuredKey: buildFeaturedKeyHint(fields.family, fields.keystrokesSaved),
    recommendedSequence: fields.recommendation.recommendedSequence,
    recommendedWeight: fields.recommendation.recommendedWeight,
  };
}

/**
 * Tries to build a regular linewise yank task (same line picking as the regular
 * generator) solved with `Y` instead of `yy`. `Y` is always exactly one keystroke
 * cheaper, but the saving is still checked against the plain plan. Returns null if no
 * attempt succeeds; the task selector then falls back to a regular task.
 */
export function tryGenerateYankLineTask(
  snippetData: codeSnippet,
  random: () => number
): YankPasteTask | null {
  for (let attempt = 0; attempt < MAX_FEATURED_GENERATION_ATTEMPTS; attempt++) {
    const choice = pickLineYankChoice(snippetData, random);
    if (!choice) return null;
    const [yankFrom, yankTo] = choice.yankLine;
    const pasteOffset = choice.pasteLine[0];
    const startOffset = pickRandomTaskStartOffset(snippetData.code, random);

    const baseline = getRecommendedYankPasteSequence(
      snippetData,
      'LINE',
      yankFrom,
      yankTo,
      pasteOffset,
      startOffset
    );
    const withY = getRecommendedYankPasteSequence(
      snippetData,
      'LINE',
      yankFrom,
      yankTo,
      pasteOffset,
      startOffset,
      { featuredFamilies: ['YANK_LINE'] }
    );
    if (!baseline || !withY) continue;
    if (withY.recommendedWeight >= baseline.recommendedWeight) continue;

    return buildFeaturedYankPasteTask({
      code: snippetData.code,
      yankRange: choice.yankLine,
      pasteOffset,
      expectedResults: buildLinewiseYankResults(
        snippetData.code,
        snippetData.code.slice(yankFrom, yankTo),
        choice.pasteLine
      ),
      strategy: 'LINE',
      linewise: true,
      description:
        'Yank the highlighted line and paste it anywhere on the marked line',
      recommendation: withY,
      family: 'YANK_LINE',
      startOffset,
      keystrokesSaved: baseline.recommendedWeight - withY.recommendedWeight,
    });
  }
  return null;
}

/** Everything a paste-before task needs besides the solver result. */
interface PasteBeforeTarget {
  strategy: YankStrategy;
  yankRange: IntTuple;
  pasteOffset: number;
  expectedResult: string;
  linewise: boolean;
  description: string;
}

/** Picks a word yank and a marker word start outside it, pasted characterwise before the marker. */
function pickWordPasteBeforeTarget(
  snippetData: codeSnippet,
  random: () => number
): PasteBeforeTarget | null {
  const words = snippetData.wordIndices;
  if (words.length < 2) return null;
  const yankRange = words[Math.floor(random() * words.length)]!;
  const markerOffsets = words
    .map(([start]) => start)
    .filter((offset) => offset < yankRange[0] || offset >= yankRange[1]);
  if (markerOffsets.length === 0) return null;
  const pasteOffset =
    markerOffsets[Math.floor(random() * markerOffsets.length)]!;
  return {
    strategy: 'WORD',
    yankRange,
    pasteOffset,
    expectedResult: characterwisePasteResults(
      snippetData.code,
      pasteOffset,
      snippetData.code.slice(yankRange[0], yankRange[1])
    ).before,
    linewise: false,
    description:
      'Yank the highlighted text and paste it right before the marker',
  };
}

/** Picks a line yank and a different marked line, pasted on a new line above the marked line. */
function pickLinePasteBeforeTarget(
  snippetData: codeSnippet,
  random: () => number
): PasteBeforeTarget | null {
  const choice = pickLineYankChoice(snippetData, random);
  if (!choice) return null;
  const [yankFrom, yankTo] = choice.yankLine;
  return {
    strategy: 'LINE',
    yankRange: choice.yankLine,
    pasteOffset: choice.pasteLine[0],
    expectedResult: linewisePasteResults(
      snippetData.code,
      choice.pasteLine,
      snippetData.code.slice(yankFrom, yankTo)
    ).above,
    linewise: true,
    description:
      'Yank the highlighted line and paste it on a new line above the marked line',
  };
}

/**
 * Tries to build a task that must paste before the marker (a word yank pasted right
 * before a word, or a line yank pasted above a line; 50/50) and where `P` is strictly
 * cheaper than the best plan without it (`p` one position earlier). When the marker is
 * at offset 0 or on line 0 there is no plan without `P`, so it is accepted with a
 * saving of one keystroke. Only the single before/above result is accepted. Returns
 * null if no attempt succeeds; the task selector then falls back to a regular task.
 */
export function tryGeneratePasteBeforeTask(
  snippetData: codeSnippet,
  random: () => number
): YankPasteTask | null {
  for (let attempt = 0; attempt < MAX_FEATURED_GENERATION_ATTEMPTS; attempt++) {
    const target =
      random() < 0.5
        ? pickWordPasteBeforeTarget(snippetData, random)
        : pickLinePasteBeforeTarget(snippetData, random);
    if (!target) continue;

    const [yankFrom, yankTo] = target.yankRange;
    const startOffset = pickRandomTaskStartOffset(snippetData.code, random);
    const solve = (
      options: Parameters<typeof getRecommendedYankPasteSequence>[6]
    ) =>
      getRecommendedYankPasteSequence(
        snippetData,
        target.strategy,
        yankFrom,
        yankTo,
        target.pasteOffset,
        startOffset,
        options
      );
    const baseline = solve({ pasteMode: 'before' });
    const withP = solve({
      pasteMode: 'before',
      featuredFamilies: ['PASTE_BEFORE'],
    });
    if (!withP) continue;
    if (baseline && withP.recommendedWeight >= baseline.recommendedWeight) {
      continue;
    }

    return buildFeaturedYankPasteTask({
      code: snippetData.code,
      yankRange: target.yankRange,
      pasteOffset: target.pasteOffset,
      expectedResults: [target.expectedResult],
      strategy: target.strategy,
      linewise: target.linewise,
      description: target.description,
      pasteMode: 'before',
      recommendation: withP,
      family: 'PASTE_BEFORE',
      keystrokesSaved: baseline
        ? baseline.recommendedWeight - withP.recommendedWeight
        : KEYSTROKES_SAVED_WHEN_P_IS_ONLY_WAY,
      startOffset,
    });
  }
  return null;
}
