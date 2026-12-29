// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PracticeFocusPicker } from './PracticeFocusPicker';
import { PRACTICE_FOCUS_ROUTES } from '../../practice/practiceFocusRoutes';

afterEach(cleanup);

function renderPicker(selectedPath: string) {
  render(
    <MemoryRouter>
      <PracticeFocusPicker selectedPath={selectedPath} />
    </MemoryRouter>
  );
}

describe('PracticeFocusPicker', () => {
  it('offers all keys first, then every key page', () => {
    renderPicker('/practice');
    const hrefs = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual([
      '/practice',
      ...PRACTICE_FOCUS_ROUTES.map((route) => route.path),
    ]);
  });

  it('says what each key does on its button', () => {
    renderPicker('/practice');
    for (const route of PRACTICE_FOCUS_ROUTES) {
      const link = screen.getByRole('link', {
        name: new RegExp(route.whatItDoes),
      });
      expect(link.textContent).toContain(route.keysLabel);
    }
  });

  it('marks only the selected focus as current', () => {
    const percent = PRACTICE_FOCUS_ROUTES.find(
      (route) => route.path === '/practice/vim-percent-match-bracket'
    )!;
    renderPicker(percent.path);
    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current.map((link) => link.getAttribute('href'))).toEqual([
      percent.path,
    ]);
  });
});
