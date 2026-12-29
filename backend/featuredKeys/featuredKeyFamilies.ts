import type { FeaturedKeyFamily, FeaturedKeyHint, TaskType } from '../types.js';

/**
 * Describes one featured-key family: which niche Vim keys it teaches, which task type
 * it applies to, how the solver should treat its keys, and the hint text shown to players.
 */
export interface FeaturedKeyFamilyDefinition {
  family: FeaturedKeyFamily;
  taskType: TaskType;
  /** Motion keys the solver adds to its key set when this family is on. */
  solverMotionKeys: string[];
  /** Whether the solver may prefix these keys with a count (e.g. 3+). */
  allowsCount: boolean;
  /** True when a featured task must be strictly cheaper than the base solution. */
  requiresStrictSavings: boolean;
  /** Keys listed in the player-facing hint. */
  hintKeys: string[];
  hintText: string;
}

/**
 * Catalog of every featured-key family, in canonical order. Task generators pick from it
 * and the solver reads motion keys from it; the frontend mirrors the hint copy.
 */
export const FEATURED_KEY_FAMILIES: Record<
  FeaturedKeyFamily,
  FeaturedKeyFamilyDefinition
> = {
  LINE_FIRST_CHAR: {
    family: 'LINE_FIRST_CHAR',
    taskType: 'navigate',
    solverMotionKeys: ['+', '-'],
    allowsCount: true,
    requiresStrictSavings: true,
    hintKeys: ['+', '-'],
    hintText:
      '`+` / `-` jump to the first non-blank character of the next / previous line.',
  },
  MATCH_BRACKET: {
    family: 'MATCH_BRACKET',
    taskType: 'navigate',
    solverMotionKeys: ['%'],
    allowsCount: false,
    requiresStrictSavings: true,
    hintKeys: ['%'],
    hintText: '`%` jumps to the partner of the next bracket on this line.',
  },
  FILE_EDGES: {
    family: 'FILE_EDGES',
    taskType: 'navigate',
    solverMotionKeys: ['gg', 'G'],
    allowsCount: false,
    requiresStrictSavings: true,
    hintKeys: ['gg', 'G'],
    hintText: '`gg` / `G` jump to the first / last line.',
  },
  // Only `M`: every snippet fits on screen, so `H` / `L` always land where `gg` / `G`
  // do and teach nothing new. The family keeps its name so stored tasks still match.
  SCREEN_LINES: {
    family: 'SCREEN_LINES',
    taskType: 'navigate',
    solverMotionKeys: ['M'],
    allowsCount: false,
    requiresStrictSavings: true,
    hintKeys: ['M'],
    hintText: '`M` jumps to the middle line on screen.',
  },
  ENCLOSING_BRACKET: {
    family: 'ENCLOSING_BRACKET',
    taskType: 'navigate',
    solverMotionKeys: ['[{', ']}', '[(', '])'],
    allowsCount: false, // editor's N[{ is one findSymbol call, not N chained [{
    requiresStrictSavings: true,
    hintKeys: ['[{', ']}', '[(', '])'],
    hintText:
      "`[{` / `]}` jump to the `{` / `}` of the block you're in; `[(` / `])` do the same for parentheses.",
  },
  REPEAT_FIND: {
    family: 'REPEAT_FIND',
    taskType: 'navigate',
    // Handled by a dedicated edge rule in the solver, not by motion keys.
    solverMotionKeys: [],
    allowsCount: true,
    requiresStrictSavings: false,
    hintKeys: [';', ','],
    hintText:
      "`;` repeats your last `f`/`F` jump and `,` repeats it backwards, so there's no need to count.",
  },
  WORD_SEARCH: {
    family: 'WORD_SEARCH',
    taskType: 'navigate',
    solverMotionKeys: ['*', '#'],
    allowsCount: true,
    requiresStrictSavings: true,
    hintKeys: ['*', '#'],
    hintText:
      '`*` / `#` jump to the next / previous match of the word under the cursor.',
  },
  DELETE_TO_EOL: {
    family: 'DELETE_TO_EOL',
    taskType: 'delete',
    solverMotionKeys: [],
    allowsCount: false,
    requiresStrictSavings: true,
    hintKeys: ['D'],
    hintText: '`D` deletes from the cursor to the end of the line.',
  },
  PASTE_BEFORE: {
    family: 'PASTE_BEFORE',
    taskType: 'yank_paste',
    solverMotionKeys: [],
    allowsCount: false,
    requiresStrictSavings: true,
    hintKeys: ['P'],
    hintText:
      '`P` pastes before the cursor, or above the current line for a yanked line.',
  },
  YANK_LINE: {
    family: 'YANK_LINE',
    taskType: 'yank_paste',
    solverMotionKeys: [],
    allowsCount: false,
    requiresStrictSavings: true,
    hintKeys: ['Y'],
    hintText: '`Y` yanks the whole line, one key instead of `yy`.',
  },
};

const ALL_DEFINITIONS = Object.values(FEATURED_KEY_FAMILIES);

/** Lists the families a given task type can feature, in catalog order. */
export function getFamiliesForTaskType(
  taskType: TaskType
): FeaturedKeyFamily[] {
  return ALL_DEFINITIONS.filter(
    (definition) => definition.taskType === taskType
  ).map((definition) => definition.family);
}

/**
 * Collects the solver motion keys for the enabled families, deduplicated and in catalog
 * order (not input order), so solver key sets are deterministic.
 */
export function getSolverMotionKeys(
  families: readonly FeaturedKeyFamily[]
): string[] {
  const enabled = new Set(families);
  const keys = ALL_DEFINITIONS.filter((definition) =>
    enabled.has(definition.family)
  ).flatMap((definition) => definition.solverMotionKeys);
  return [...new Set(keys)];
}

/** Builds the hint attached to a featured task, including how many keystrokes it saves. */
export function buildFeaturedKeyHint(
  family: FeaturedKeyFamily,
  keystrokesSaved: number
): FeaturedKeyHint {
  const definition: FeaturedKeyFamilyDefinition = FEATURED_KEY_FAMILIES[family];
  return {
    family,
    keys: [...definition.hintKeys],
    hint: definition.hintText,
    keystrokesSaved,
  };
}
