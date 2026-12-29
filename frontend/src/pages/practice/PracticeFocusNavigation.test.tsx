// @vitest-environment jsdom
/**
 * Regression: switching between "All keys" (/practice) and a focus page flashed text
 * at the top of the screen. Client-side navigation must go straight from one practice
 * menu to the other: no explainer-only frame (that frame is only for hydrating
 * prerendered HTML) and no loading screen once the editor code is loaded.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type React from 'react';

const renders = vi.hoisted(() => ({ explainer: 0, loading: 0 }));

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ session: null, loading: false }),
}));
vi.mock('./PracticeSession', () => ({
  default: () => <div>EDITOR</div>,
}));
vi.mock('./PracticeFocusExplainer', () => ({
  PracticeFocusExplainer: () => {
    renders.explainer++;
    return <div>EXPLAINER</div>;
  },
}));
vi.mock('../../components/BrandedLoading', () => ({
  BrandedLoading: () => {
    renders.loading++;
    return <div>LOADING</div>;
  },
}));

import { PRACTICE_FOCUS_ROUTES } from '../../practice/practiceFocusRoutes';

const percent = PRACTICE_FOCUS_ROUTES.find(
  (route) => route.path === '/practice/vim-percent-match-bracket'
)!;

// Lazy components cache their module once loaded, so each test imports the pages
// fresh; otherwise an earlier test's loading would hide this one's flash.
let PracticePage: React.FC;
let PracticeFocusPage: React.FC<{ route: typeof percent }>;
beforeEach(async () => {
  vi.resetModules();
  PracticePage = (await import('../practice')).default;
  PracticeFocusPage = (await import('../practiceFocus')).default;
});
afterEach(cleanup);

async function showMixedPractice() {
  render(
    <MemoryRouter>
      <PracticePage />
    </MemoryRouter>
  );
  await screen.findByText('EDITOR');
  cleanup();
}

async function showFocusPage() {
  render(
    <MemoryRouter>
      <PracticeFocusPage route={percent} />
    </MemoryRouter>
  );
  await screen.findByText('EDITOR');
  cleanup();
}

describe('navigating between practice focuses', () => {
  it('goes from All keys to a focus without flashing the explainer', async () => {
    await showMixedPractice();
    renders.explainer = 0;
    await showFocusPage();
    expect(renders.explainer).toBe(0);
  });

  it('goes from a focus back to All keys without a loading screen', async () => {
    await showFocusPage();
    renders.loading = 0;
    await showMixedPractice();
    expect(renders.loading).toBe(0);
  });
});
