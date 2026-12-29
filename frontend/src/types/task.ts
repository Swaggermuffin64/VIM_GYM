// Task types matching backend

export type TaskType = 'navigate' | 'delete' | 'yank_paste';

// Delete strategies - maps to vim commands
export type DeleteStrategy =
  | 'WORD' // dw, d2w, d3w
  | 'CURLY_BRACE' // da{
  | 'INNER_CURLY_BRACE' // di{
  | 'PARENTHESIS' // da(
  | 'INNER_PARENTHESIS' // di(
  | 'BRACKET' // da[
  | 'INNER_BRACKET' // di[
  | 'TO_END_OF_LINE' // D (cursor to end of line)
  | 'RANDOM'; // arbitrary range

/** A niche Vim key family a featured task teaches. Mirrors backend/types.ts. */
export type FeaturedKeyFamily =
  | 'LINE_FIRST_CHAR'
  | 'MATCH_BRACKET'
  | 'FILE_EDGES'
  | 'SCREEN_LINES'
  | 'ENCLOSING_BRACKET'
  | 'REPEAT_FIND'
  | 'WORD_SEARCH'
  | 'DELETE_TO_EOL'
  | 'PASTE_BEFORE'
  | 'YANK_LINE';

/**
 * A practice session that drills one kind of regular delete or yank (e.g. delete
 * around brackets). Mirrors backend/practiceStrategyFocus.ts.
 */
export type PracticeStrategyFocus =
  | 'DELETE_AROUND_BRACKETS'
  | 'DELETE_INSIDE_BRACKETS'
  | 'YANK_BRACKETS'
  | 'FIND_ON_LINE';

/** Hint shown to the player on a featured-key task. */
export interface FeaturedKeyHint {
  family: FeaturedKeyFamily;
  keys: string[];
  hint: string;
  keystrokesSaved: number;
}

export interface Position {
  line: number; // 1-indexed
  col: number; // 0-indexed
}

export interface PositionTask {
  id: string;
  type: 'navigate';
  description: string;
  codeSnippet: string;
  targetPosition: Position;
  targetOffset: number;
  /** Cursor start offset (backend taskStartOffset.ts); absent means 0 (older stored tasks). */
  startOffset?: number;
  /** Set on featured-key tasks: the niche key being taught and its hint. */
  featuredKey?: FeaturedKeyHint;
  recommendedSequence?: string[];
  recommendedWeight?: number;
  contentHash?: string;
}
export interface DeleteTask {
  id: string;
  type: 'delete';
  description: string;
  codeSnippet: string;
  targetRange: { from: number; to: number };
  expectedResult: string;
  strategy: DeleteStrategy;
  /** Cursor start offset (backend taskStartOffset.ts); absent means 0 (older stored tasks). */
  startOffset?: number;
  featuredKey?: FeaturedKeyHint;
  recommendedSequence?: string[];
  recommendedWeight?: number;
  contentHash?: string;
}

export type YankStrategy = 'WORD' | 'LINE' | 'BRACKET';

export interface YankPasteTask {
  id: string;
  type: 'yank_paste';
  description: string;
  codeSnippet: string;
  yankRange: { from: number; to: number };
  pasteOffset: number;
  /** All acceptable paste results (p/P, linewise/characterwise). */
  expectedResults: string[];
  yankedText: string;
  strategy: YankStrategy;
  linewise?: boolean;
  /** 'before' means the task is solved by P (paste before the cursor). */
  pasteMode?: 'before';
  /** Cursor start offset (backend taskStartOffset.ts); absent means 0 (older stored tasks). */
  startOffset?: number;
  featuredKey?: FeaturedKeyHint;
  recommendedSequence?: string[];
  recommendedWeight?: number;
  contentHash?: string;
}

export type Task = PositionTask | DeleteTask | YankPasteTask;

export interface TaskResponse {
  task: Task;
  startTime: number;
}

export interface TaskSummary {
  taskIndex: number;
  taskId: string;
  taskType: Task['type'];
  task: Task;
  durationMs: number;
  keyCount: number;
  keySequence: string;
  optimalSequence?: string;
  ourSolutionKeyCount?: number;
}

export interface PracticeSummary {
  totalTasks: number;
  navigateTasks: number;
  deleteTasks: number;
  navigateTasksWithRecommendation: number;
  deleteTasksWithRecommendation: number;
}
