// @vitest-environment jsdom
/**
 * The practice Ready screen is public. These tests pin the one behaviour that
 * differs for a visitor: the Ready button becomes a sign-in link.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';

const AUTH: { session: Session | null } = { session: null };
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => AUTH }));

const TASKS = [
  {
    id: 1,
    type: 'navigate',
    codeSnippet: 'hello world',
    targetRange: { from: 6, to: 11 },
  },
];

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ tasks: TASKS, gameId: null }),
    })
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const { default: PracticeEditor } = await import('./PracticeEditor');

function renderPractice() {
  return render(
    <MemoryRouter initialEntries={['/practice']}>
      <Routes>
        <Route path="/practice" element={<PracticeEditor />} />
        <Route path="/login" element={<div>LOGIN PAGE</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('practice Ready screen for a visitor', () => {
  it('sends Ready to sign-in', async () => {
    AUTH.session = null;
    renderPractice();
    const button = await screen.findByText('Sign in to start');
    await waitFor(() =>
      expect((button as HTMLButtonElement).disabled).toBe(false)
    );
    fireEvent.click(button);
    expect(await screen.findByText('LOGIN PAGE')).toBeDefined();
  });

  it('picks the focus in place of the old what-to-expect card', async () => {
    AUTH.session = null;
    renderPractice();
    const allKeys = await screen.findByRole('link', { name: /All keys/ });
    expect(allKeys.getAttribute('aria-current')).toBe('page');
    expect(screen.queryByText('What to expect')).toBeNull();
  });

  it('shows no subtitle under the Practice heading', async () => {
    AUTH.session = null;
    renderPractice();
    const title = await screen.findByRole('heading', {
      level: 1,
      name: 'Practice',
    });
    expect(title.nextElementSibling?.tagName).not.toBe('P');
    expect(screen.queryByText(/10 tasks on real code/)).toBeNull();
  });

  it('shows the settings under a Config heading, above the button', async () => {
    AUTH.session = null;
    renderPractice();
    const button = await screen.findByText('Sign in to start');
    const config = screen.getByRole('heading', { name: 'Config' });
    const toggle = screen.getByLabelText('Toggle relative line numbers');
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(config.compareDocumentPosition(toggle) & follows).toBeTruthy();
    expect(toggle.compareDocumentPosition(button) & follows).toBeTruthy();
  });

  it('pre-selects the key on a focused key page', async () => {
    AUTH.session = null;
    const { RaceSessionPage } = await import('./PracticeEditor');
    const { buildFocusedPracticeConfig } =
      await import('./focusedPracticeConfig');
    const { PRACTICE_FOCUS_ROUTES } =
      await import('../../practice/practiceFocusRoutes');
    const percent = PRACTICE_FOCUS_ROUTES.find(
      (route) => route.path === '/practice/vim-percent-match-bracket'
    )!;
    render(
      <MemoryRouter>
        <RaceSessionPage config={buildFocusedPracticeConfig(percent)} />
      </MemoryRouter>
    );
    const link = await screen.findByRole('link', {
      name: new RegExp(percent.whatItDoes),
    });
    expect(link.getAttribute('aria-current')).toBe('page');

    // SEO: the explainer stays on the menu (Google indexes the rendered page),
    // between the Focus grid and the Config settings.
    const about = screen.getByRole('region', { name: 'About %' });
    const focusGrid = screen.getByRole('navigation', {
      name: 'Practice focus',
    });
    const config = screen.getByRole('heading', { name: 'Config' });
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(focusGrid.compareDocumentPosition(about) & follows).toBeTruthy();
    expect(about.compareDocumentPosition(config) & follows).toBeTruthy();
  });

  it('explains the key under Keys Pressed during a focused session', async () => {
    AUTH.session = { access_token: 'tok' } as Session;
    const { RaceSessionPage } = await import('./PracticeEditor');
    const { buildFocusedPracticeConfig } =
      await import('./focusedPracticeConfig');
    const { PRACTICE_FOCUS_ROUTES } =
      await import('../../practice/practiceFocusRoutes');
    const percent = PRACTICE_FOCUS_ROUTES.find(
      (route) => route.path === '/practice/vim-percent-match-bracket'
    )!;
    render(
      <MemoryRouter>
        <RaceSessionPage config={buildFocusedPracticeConfig(percent)} />
      </MemoryRouter>
    );
    const ready = await screen.findByText('Ready');
    await waitFor(() =>
      expect((ready as HTMLButtonElement).disabled).toBe(false)
    );
    fireEvent.click(ready);

    const keysPressed = await screen.findByText('Keys Pressed (Current Task)');
    const about = screen.getByRole('region', { name: 'About %' });
    expect(
      keysPressed.compareDocumentPosition(about) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('labels the button Ready for a member', async () => {
    AUTH.session = { access_token: 'tok' } as Session;
    renderPractice();
    expect(await screen.findByText('Ready')).toBeDefined();
  });
});

describe('practice sidebar with the inline cheatsheet open', () => {
  // The inline cheatsheet is long; it must sit below the keys-pressed box so
  // the player's live keystrokes stay visible at the top of the sidebar.
  it('shows the keys-pressed box above the cheatsheet', async () => {
    AUTH.session = { access_token: 'tok' } as Session;
    renderPractice();
    fireEvent.click(
      await screen.findByLabelText('Toggle cheatsheet visibility')
    );
    const ready = await screen.findByText('Ready');
    await waitFor(() =>
      expect((ready as HTMLButtonElement).disabled).toBe(false)
    );
    fireEvent.click(ready);

    const keysPressed = await screen.findByText('Keys Pressed (Current Task)');
    const cheatSheet = await screen.findByText('Basic Cheat Sheet');
    // Mixed practice has no single key to explain.
    expect(screen.queryByRole('region', { name: /^About / })).toBeNull();
    expect(
      keysPressed.compareDocumentPosition(cheatSheet) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});

describe('practice Ready screen load errors', () => {
  it('shows the message of an error meant for players', async () => {
    const { RaceSessionPage } = await import('./PracticeEditor');
    const { UserFacingLoadError } =
      await import('../../racing/raceSessionConfig');
    AUTH.session = null;
    render(
      <MemoryRouter>
        <RaceSessionPage
          config={{
            mode: 'practice',
            title: 'T',
            subtitle: 'S',
            summaryTitle: 'R',
            showTaskBreakdown: true,
            fetchSession: async () => {
              throw new UserFacingLoadError('Still warming up, try again.');
            },
            submitCompletion: async () => null,
            allowNewTasks: true,
            allowSameTasksReplay: true,
          }}
        />
      </MemoryRouter>
    );
    expect(
      await screen.findByText('Still warming up, try again.')
    ).toBeDefined();
  });
});

describe('practice Ready screen load errors in a dev build', () => {
  it('shows the underlying error under the generic message', async () => {
    const { RaceSessionPage } = await import('./PracticeEditor');
    AUTH.session = null;
    render(
      <MemoryRouter>
        <RaceSessionPage
          config={{
            mode: 'practice',
            title: 'T',
            subtitle: 'S',
            summaryTitle: 'R',
            showTaskBreakdown: true,
            fetchSession: async () => {
              throw new Error('Server responded with 500');
            },
            submitCompletion: async () => null,
            allowNewTasks: true,
            allowSameTasksReplay: true,
          }}
        />
      </MemoryRouter>
    );
    expect(await screen.findByText('Failed to load tasks')).toBeDefined();
    expect(screen.getByText('Server responded with 500')).toBeDefined();
  });
});
