// Shared task types for vim racing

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

/** A niche Vim key family a featured task teaches. */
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

/** Hint shown to the player on a featured-key task. */
export interface FeaturedKeyHint {
  family: FeaturedKeyFamily;
  keys: string[];
  hint: string;
  keystrokesSaved: number;
}

export interface Position {
  line: number; // 1-indexed line number
  col: number; // 0-indexed column
}

export interface PositionTask {
  id: string;
  /** sha256 content hash — stable identity for stats; set by the task pool. */
  contentHash?: string;
  type: 'navigate';
  description: string;
  codeSnippet: string;
  targetPosition: Position;
  // Character offset in the document (for CodeMirror highlighting)
  targetOffset: number;
  /** Cursor start offset (see taskStartOffset.ts); absent means 0 (older stored tasks). */
  startOffset?: number;
  /** Set on featured-key tasks: the niche key being taught and its hint. */
  featuredKey?: FeaturedKeyHint;
  // Optional backend recommendation for fastest vim path.
  recommendedSequence?: string[];
  recommendedWeight?: number;
}

export interface DeleteTask {
  id: string;
  /** sha256 content hash — stable identity for stats; set by the task pool. */
  contentHash?: string;
  type: 'delete';
  description: string;
  codeSnippet: string;
  targetRange: { from: number; to: number };
  expectedResult: string;
  /** Text before the target range — precomputed at generation time. */
  prefix: string;
  /** Text after the target range — precomputed at generation time. */
  suffix: string;
  /** Original text within the target range — precomputed at generation time. */
  originalMiddle: string;
  strategy: DeleteStrategy;
  /** Cursor start offset (see taskStartOffset.ts); absent means 0 (older stored tasks). */
  startOffset?: number;
  /** Set on featured-key tasks: the niche key being taught and its hint. */
  featuredKey?: FeaturedKeyHint;
  recommendedSequence?: string[];
  recommendedWeight?: number;
}

export type YankStrategy = 'WORD' | 'LINE' | 'BRACKET';

export interface YankPasteTask {
  id: string;
  /** sha256 content hash — stable identity for stats; set by the task pool. */
  contentHash?: string;
  type: 'yank_paste';
  description: string;
  codeSnippet: string;
  yankRange: { from: number; to: number };
  pasteOffset: number;
  /** All acceptable paste results (p/P, linewise/characterwise). */
  expectedResults: string[];
  yankedText: string;
  strategy: YankStrategy;
  /** For LINE strategy, true signals linewise paste behavior. */
  linewise?: boolean;
  /** 'before' means the paste must land before the marker (needs P). */
  pasteMode?: 'before';
  /** Cursor start offset (see taskStartOffset.ts); absent means 0 (older stored tasks). */
  startOffset?: number;
  /** Set on featured-key tasks: the niche key being taught and its hint. */
  featuredKey?: FeaturedKeyHint;
  recommendedSequence?: string[];
  recommendedWeight?: number;
}

export type Task = PositionTask | DeleteTask | YankPasteTask;

export interface TaskResponse {
  task: Task;
  startTime: number;
}

export interface PracticeSummary {
  totalTasks: number;
  navigateTasks: number;
  deleteTasks: number;
  navigateTasksWithRecommendation: number;
  deleteTasksWithRecommendation: number;
}

export type KeystrokeSource = 'practice' | 'multiplayer' | 'daily';

export interface KeystrokeEvent {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  dtMs: number;
}

export interface TaskKeystrokeSubmission {
  source: KeystrokeSource;
  taskId: string;
  taskType: TaskType;
  startedAt: number;
  completedAt: number;
  roomId?: string;
  playerId?: string;
  events: KeystrokeEvent[];
}

export interface codeSnippet {
  code: string;
  wordIndices: IntTuple[];
  curlyBraceIndices: IntTuple[];
  parenthesisIndices: IntTuple[];
  bracketIndices: IntTuple[];
  lineOffsetRanges: IntTuple[];
  precomputed?: {
    lineStartOffsets: number[];
    // Maps each character offset to its 0-indexed line.
    offsetToLine: number[];
    // Per-line motion keys to avoid rebuilding find-char keys repeatedly.
    motionKeysByLine: string[][];
  };
}

export type IntTuple = [number, number];
