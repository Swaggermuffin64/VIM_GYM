// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { FeaturedKeyHint } from '../types/task';
import { FeaturedKeyCallout } from './FeaturedKeyCallout';

afterEach(cleanup);

const wordSearchHint: FeaturedKeyHint = {
  family: 'WORD_SEARCH',
  keys: ['*', '#'],
  hint: '`*` / `#` jump to the next / previous match of the word under the cursor.',
  keystrokesSaved: 2,
};

describe('FeaturedKeyCallout', () => {
  it('renders nothing when there is no hint', () => {
    const { container } = render(<FeaturedKeyCallout hint={undefined} />);
    expect(container.innerHTML).toBe('');
  });

  it('shows each key, the savings, and an accessible label', () => {
    const { container } = render(<FeaturedKeyCallout hint={wordSearchHint} />);
    expect(screen.getByLabelText('Featured key: * / #')).toBeTruthy();
    const kbds = Array.from(container.querySelectorAll('kbd')).map(
      (k) => k.textContent
    );
    expect(kbds).toEqual(['*', '#']);
    expect(screen.getByText('saves 2 keys')).toBeTruthy();
  });

  it('renders backticked spans as code elements, not raw backticks', () => {
    const { container } = render(<FeaturedKeyCallout hint={wordSearchHint} />);
    const codes = Array.from(container.querySelectorAll('code')).map(
      (c) => c.textContent
    );
    expect(codes).toEqual(['*', '#']);
    expect(container.textContent).not.toContain('`');
  });

  it('uses the singular for one saved key', () => {
    render(
      <FeaturedKeyCallout hint={{ ...wordSearchHint, keystrokesSaved: 1 }} />
    );
    expect(screen.getByText('saves 1 key')).toBeTruthy();
  });

  it('omits the savings text when nothing is saved', () => {
    render(
      <FeaturedKeyCallout
        hint={{
          family: 'REPEAT_FIND',
          keys: [';', ','],
          hint: '`;` repeats your last `f`/`F` jump.',
          keystrokesSaved: 0,
        }}
      />
    );
    expect(screen.queryByText(/saves/)).toBeNull();
  });
});
