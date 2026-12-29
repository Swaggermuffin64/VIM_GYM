import { EditorView } from '@codemirror/view';
import { EditorSelection, EditorState } from '@codemirror/state';
import { vim, Vim, getCM } from '@replit/codemirror-vim';

/**
 * A real CodeMirror 6 editor running @replit/codemirror-vim with no UI mounted.
 * Used by the parity tests to record and check what the actual game editor does
 * for a key sequence, so the backend solver can be verified against it.
 */
export type HeadlessVimEditor = {
  /** Sends each string as one keystroke (e.g. ['[', '{'], never ['[{']). */
  pressKeys(keys: string[]): void;
  cursorOffset(): number;
  doc(): string;
  destroy(): void;
};

/**
 * jsdom lacks layout APIs that CodeMirror calls while measuring and scrolling.
 * These no-op stubs let the editor run headless; they do not affect Vim logic.
 */
function installJsdomLayoutStubs(): void {
  const emptyRect = {
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  };
  const rangePrototype = Range.prototype as unknown as Record<string, unknown>;
  rangePrototype.getClientRects ??= () => [];
  rangePrototype.getBoundingClientRect ??= () => emptyRect;
  const elementPrototype = Element.prototype as unknown as Record<
    string,
    unknown
  >;
  elementPrototype.getClientRects ??= () => [];
}

/**
 * jsdom has no layout, so CodeMirror's visual-line `moveVertically` jumps to the
 * end of the document, which breaks j/k/+/-. In the real (unwrapped) game editor
 * a visual line is a document line, so this stub moves by document lines and
 * clamps at the first/last line, matching what the browser does without wrapping.
 */
function stubVerticalMovementByDocumentLine(view: EditorView): void {
  view.moveVertically = (start, forward) => {
    const doc = view.state.doc;
    const currentLine = doc.lineAt(start.head);
    const targetNumber = Math.min(
      Math.max(currentLine.number + (forward ? 1 : -1), 1),
      doc.lines
    );
    const targetLine = doc.line(targetNumber);
    const column = Math.min(start.head - currentLine.from, targetLine.length);
    return EditorSelection.cursor(targetLine.from + column);
  };
}

/**
 * Creates a vim-enabled editor holding `doc` with the cursor at `cursorOffset`
 * (character offset from the start of the document), in normal mode.
 */
export function createHeadlessVimEditor(
  doc: string,
  cursorOffset: number
): HeadlessVimEditor {
  installJsdomLayoutStubs();
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [vim()],
      selection: { anchor: cursorOffset },
    }),
  });
  stubVerticalMovementByDocumentLine(view);
  const cm = getCM(view);
  if (!cm) throw new Error('codemirror-vim did not attach to the editor view');

  return {
    pressKeys(keys) {
      for (const key of keys) Vim.handleKey(cm, key, 'user');
    },
    cursorOffset: () => view.state.selection.main.head,
    doc: () => view.state.doc.toString(),
    destroy() {
      view.destroy();
      parent.remove();
    },
  };
}
