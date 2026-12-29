import { describe, expect, it } from 'vitest';
import {
  buildDeleteTask,
  characterwisePasteResults,
  linewisePasteResults,
} from './taskBuilders.js';
import parityCases from './featuredKeys/featuredMotionParityCases.json' with { type: 'json' };

describe('buildDeleteTask', () => {
  it('splits the snippet around the deleted range', () => {
    const task = buildDeleteTask('ab cd', 1, 4, 'RANDOM', null, 0);
    expect(task.prefix).toBe('a');
    expect(task.suffix).toBe('d');
    expect(task.originalMiddle).toBe('b c');
    expect(task.expectedResult).toBe('ad');
    expect(task.targetRange).toEqual({ from: 1, to: 4 });
    expect(task.strategy).toBe('RANDOM');
    expect(task.type).toBe('delete');
  });

  it('records where the cursor starts', () => {
    expect(buildDeleteTask('ab cd', 1, 4, 'RANDOM', null, 3).startOffset).toBe(
      3
    );
  });

  it('omits recommendation fields when there is no recommendation', () => {
    const task = buildDeleteTask('ab cd', 1, 4, 'RANDOM', null, 0);
    expect(task).not.toHaveProperty('recommendedSequence');
    expect(task).not.toHaveProperty('recommendedWeight');
  });

  it('copies the recommendation onto the task', () => {
    const task = buildDeleteTask(
      'ab cd',
      1,
      4,
      'WORD',
      {
        recommendedSequence: ['l', 'd', '2', 'e'],
        recommendedWeight: 4,
      },
      0
    );
    expect(task.recommendedSequence).toEqual(['l', 'd', '2', 'e']);
    expect(task.recommendedWeight).toBe(4);
  });
});

describe('characterwisePasteResults', () => {
  it('returns the p (after) and P (before) results', () => {
    expect(characterwisePasteResults('abc', 1, 'X')).toEqual({
      after: 'abXc',
      before: 'aXbc',
    });
  });

  it('P matches the real editor after yiw then $ then P (parity fixture)', () => {
    const parityCase = parityCases.cases.find(
      (c) => c.name === 'P characterwise after yiw'
    )!;
    const pasteOffset = parityCase.doc.indexOf(';', parityCase.startOffset);
    const yanked = parityCase.doc.slice(
      parityCase.startOffset,
      parityCase.startOffset + 'return'.length
    );
    expect(
      characterwisePasteResults(parityCase.doc, pasteOffset, yanked).before
    ).toBe(parityCase.expectedDoc);
  });
});

describe('linewisePasteResults', () => {
  it('returns the below and above results', () => {
    expect(linewisePasteResults('a\nb', [2, 3], 'X')).toEqual({
      below: 'a\nb\nX',
      above: 'a\nX\nb',
    });
  });

  it('below handles a line that is not last', () => {
    expect(linewisePasteResults('a\nb\nc', [0, 1], 'X').below).toBe(
      'a\nX\nb\nc'
    );
  });

  it('above matches the real editor after Y j P (parity fixture)', () => {
    const parityCase = parityCases.cases.find(
      (c) => c.name === 'P linewise after Y on line 0'
    )!;
    const firstLineEnd = parityCase.doc.indexOf('\n');
    const secondLineEnd = parityCase.doc.indexOf('\n', firstLineEnd + 1);
    expect(
      linewisePasteResults(
        parityCase.doc,
        [firstLineEnd + 1, secondLineEnd],
        parityCase.doc.slice(0, firstLineEnd)
      ).above
    ).toBe(parityCase.expectedDoc);
  });

  it('below matches the real editor after Y p (parity fixture)', () => {
    const parityCase = parityCases.cases.find(
      (c) => c.name === 'Y then p pastes line below'
    )!;
    const firstLineEnd = parityCase.doc.indexOf('\n');
    const secondLineEnd = parityCase.doc.indexOf('\n', firstLineEnd + 1);
    expect(
      linewisePasteResults(
        parityCase.doc,
        [firstLineEnd + 1, secondLineEnd],
        parityCase.doc.slice(firstLineEnd + 1, secondLineEnd)
      ).below
    ).toBe(parityCase.expectedDoc);
  });
});
