// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { Session } from '@supabase/supabase-js';
import type { Profile, ProfileStatus } from './contexts/AuthContext';

/* ------------------------------------------------------------------ */
/*  Auth mock — controls what every component sees for session state   */
/* ------------------------------------------------------------------ */

const authState: {
  session: Session | null;
  loading: boolean;
  profile: Profile | null;
  profileStatus: ProfileStatus;
} = {
  session: null,
  loading: false,
  profile: null,
  profileStatus: 'ready',
};
vi.mock('./contexts/AuthContext', () => ({ useAuth: () => authState }));

/* ------------------------------------------------------------------ */
/*  Gated page stubs                                                  */
/*                                                                    */
/*  These pages are never the subject of this suite — they live behind */
/*  AuthGuard in App.tsx. Stubbing them avoids transforming their full */
/*  module trees (daily.tsx starts a live countdown, profile.tsx and   */
/*  login.tsx touch the network, PracticeEditor and MultiplayerGame   */
/*  pull in CodeMirror / socket.io). The redirect assertions check    */
/*  window.location.pathname, so stubs do not weaken them.            */
/* ------------------------------------------------------------------ */

vi.mock('./pages/daily', () => ({ default: () => <div>DAILY PAGE</div> }));
vi.mock('./pages/profile', () => ({ default: () => <div>PROFILE PAGE</div> }));
vi.mock('./pages/onboarding', () => ({
  default: () => <div>ONBOARDING PAGE</div>,
}));
vi.mock('./pages/login', () => ({ default: () => <div>LOGIN PAGE</div> }));

// The gated components are heavy (CodeMirror, sockets); stub them so this
// suite tests routing decisions, not editor internals.
vi.mock('./pages/practice/PracticeEditor', () => ({
  default: () => <div>PRACTICE EDITOR</div>,
  RaceSessionPage: () => <div>RACE SESSION</div>,
}));
vi.mock('./pages/multiplayer/MultiplayerGame', () => ({
  default: () => <div>MULTIPLAYER GAME</div>,
}));

// Network-touching utilities used by the public pages.
vi.mock('./components/LeaderboardTable', () => ({
  LeaderboardTable: () => <div>LEADERBOARD</div>,
}));
vi.mock('./api/daily', () => ({
  fetchDailyRaceCached: vi.fn().mockResolvedValue({ status: 'error' }),
  fetchChallenge: vi.fn().mockResolvedValue(null),
  invalidateDailyRaceCache: vi.fn(),
}));

/* ------------------------------------------------------------------ */
/*  Import App after mocks are in place                               */
/* ------------------------------------------------------------------ */

const { default: App } = await import('./App');

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

const FAKE_SESSION = { access_token: 'token-abc' } as Session;
const READY_PROFILE: Profile = {
  id: 'u1',
  display_name: 'zaphod',
  avatar_url: null,
  is_premium: false,
  has_completed_onboarding: true,
};

function renderAt(path: string) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

beforeEach(() => {
  authState.session = null;
  authState.loading = false;
  authState.profile = null;
  authState.profileStatus = 'ready';
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(cleanup);

/* ------------------------------------------------------------------ */
/*  Tests                                                             */
/* ------------------------------------------------------------------ */

const PUBLIC_PATHS = ['/', '/about', '/practice', '/multiplayer', '/daily'];

describe('public routes when logged out', () => {
  it.each(PUBLIC_PATHS)(
    'renders %s without redirecting to login',
    async (path) => {
      renderAt(path);
      await waitFor(() => {
        expect(screen.queryByText(/sign in with google/i)).toBeNull();
      });
      expect(window.location.pathname).toBe(path);
    }
  );

  // The editor owns its own sign-in gate on the Ready button.
  it('renders the editor at /practice without a session', async () => {
    renderAt('/practice');
    expect(await screen.findByText('PRACTICE EDITOR')).toBeDefined();
  });

  it('renders the visitor lobby, never the game, at /multiplayer', async () => {
    renderAt('/multiplayer');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Multiplayer' })
    ).toBeDefined();
    expect(screen.queryByText('MULTIPLAYER GAME')).toBeNull();
  });

  // Share links land here; the page's own Start button is the sign-in gate.
  it('renders the daily page at /daily without a session', async () => {
    renderAt('/daily');
    expect(await screen.findByText('DAILY PAGE')).toBeDefined();
  });

  it('shows the full menu at /, daily link included', async () => {
    renderAt('/');
    expect(await screen.findByText('Race now')).toBeDefined();
    expect(screen.getByText('Quick Play')).toBeDefined();
  });
});

describe('practice focus routes', () => {
  // The explainer itself is covered by the prerender and Ready screen tests; here the
  // session component is stubbed, so this checks only that each path is routed.
  it('renders the practice session at each focus page', async () => {
    const { PRACTICE_FOCUS_ROUTES } =
      await import('./practice/practiceFocusRoutes');
    for (const route of PRACTICE_FOCUS_ROUTES) {
      renderAt(route.path);
      expect(await screen.findByText('RACE SESSION')).toBeDefined();
      expect(window.location.pathname).toBe(route.path);
      cleanup();
    }
  });
});

describe('public routes when logged in', () => {
  beforeEach(() => {
    authState.session = FAKE_SESSION;
    authState.profile = READY_PROFILE;
    authState.profileStatus = 'ready';
  });

  it('renders the editor at /practice', async () => {
    renderAt('/practice');
    expect(await screen.findByText('PRACTICE EDITOR')).toBeDefined();
  });

  it('renders the game at /multiplayer', async () => {
    renderAt('/multiplayer');
    expect(await screen.findByText('MULTIPLAYER GAME')).toBeDefined();
  });
});

// These must behave exactly as they did before the refactor.
describe('gated routes remain gated', () => {
  it.each(['/profile'])(
    'redirects %s to /login when logged out',
    async (path) => {
      renderAt(path);
      await waitFor(() => {
        expect(window.location.pathname).toBe('/login');
      });
    }
  );

  it('redirects to onboarding when it is incomplete', async () => {
    authState.session = FAKE_SESSION;
    authState.profile = { ...READY_PROFILE, has_completed_onboarding: false };
    authState.profileStatus = 'ready';
    renderAt('/practice');
    await waitFor(() => {
      expect(window.location.pathname).toBe('/onboarding');
    });
  });

  it('sends a rejected profile back to login', async () => {
    authState.session = FAKE_SESSION;
    authState.profileStatus = 'rejected';
    renderAt('/practice');
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
  });
});

// Regression guard: challenge links land on '/' after OAuth and must still be
// forwarded to the daily race. See AuthGuard.tsx and lib/challengeRedirect.
describe('challenge link forwarding', () => {
  it('forwards a signed-in visitor with a stashed slug from / to /daily', async () => {
    const { stashChallengeSlug } = await import('./lib/challengeRedirect');
    stashChallengeSlug('abc1234567');
    authState.session = FAKE_SESSION;
    authState.profile = READY_PROFILE;
    authState.profileStatus = 'ready';
    renderAt('/');
    await waitFor(() => {
      expect(window.location.pathname).toBe('/daily');
    });
  });
});
