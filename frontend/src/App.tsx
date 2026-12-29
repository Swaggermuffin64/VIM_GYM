import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import HomePage from './pages/home';
import PracticeEditor from './pages/practice';
import FocusedKeyPracticePage from './pages/focusedKeyPractice';
import { FOCUSED_KEY_ROUTES } from './practice/focusedKeyRoutes';
import MultiplayerPage from './pages/multiplayer';
import About from './pages/about';
import Login from './pages/login';
import PrivacyPolicy from './pages/privacy';
import TermsOfService from './pages/terms';
import ProfilePage from './pages/profile';
import PlayerProfilePage from './pages/player';
import DailyRoute from './pages/dailyRoute';
import Onboarding from './pages/onboarding';
import { AuthGuard } from './components/AuthGuard';
import { BadgeToast } from './components/BadgeToast';
import './App.css';

/* ------------------------------------------------------------------ */
/*  Scratch previews (dev only)                                       */
/* ------------------------------------------------------------------ */

/**
 * Every `src/pages/*.preview.tsx` is mounted, unauthenticated, at
 * `/preview/<name>` while running the dev server — a place to eyeball a screen
 * that is otherwise hard to reach (mid-race, out of attempts, signed out).
 *
 * These files are gitignored, so this glob legitimately matches nothing in a
 * clean checkout; discovering them beats importing them by name, which would
 * break the build for anyone who doesn't have them. The whole block is
 * compiled out of production builds. Previews are also skipped under vitest
 * (import.meta.env.VITEST) — they are a dev-server affordance that tests
 * should not mount, and their transitive imports (CodeMirror, etc.) would
 * otherwise bloat the test worker.
 */
const previewRoutes = Object.entries(
  import.meta.env.DEV && !import.meta.env.VITEST
    ? import.meta.glob<{ default: React.ComponentType }>(
        './pages/*.preview.tsx',
        { eager: true }
      )
    : {}
).map(([path, mod]) => {
  const name = path.replace('./pages/', '').replace('.preview.tsx', '');
  return (
    <Route key={name} path={`/preview/${name}`} element={<mod.default />} />
  );
});

/* ------------------------------------------------------------------ */
/*  Featured key lab (dev only)                                       */
/* ------------------------------------------------------------------ */

/**
 * `/featured-lab`: play tasks for one featured-key family at a time with the
 * recommended sequence showing (see pages/featuredLab.tsx). Dev builds only;
 * the backend serves its routes only outside production too. In production
 * builds `import.meta.env.DEV` is false, so the import is dropped entirely.
 */
const FeaturedLabPage = import.meta.env.DEV
  ? React.lazy(() => import('./pages/featuredLab'))
  : null;

/* ------------------------------------------------------------------ */
/*  Router                                                            */
/* ------------------------------------------------------------------ */

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        {previewRoutes}
        {/* Public legal pages — registered with Google OAuth, so no AuthGuard */}
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        {/* Public landing page; HomePage gates the signed-in menu itself. */}
        <Route path="/" element={<HomePage />} />
        {/* Public: indexable marketing copy, no session required. */}
        <Route path="/about" element={<About />} />
        {/* Public marketing view; the page gates the editor itself. */}
        <Route path="/practice" element={<PracticeEditor />} />
        {FOCUSED_KEY_ROUTES.map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={<FocusedKeyPracticePage route={route} />}
          />
        ))}
        {/* Public: share links land here; the page gates Start itself. */}
        <Route path="/daily" element={<DailyRoute />} />
        {/* Public marketing view; the page gates the game itself. */}
        <Route path="/multiplayer" element={<MultiplayerPage />} />
        <Route
          path="/profile"
          element={
            <AuthGuard>
              <ProfilePage />
            </AuthGuard>
          }
        />
        {/* Another player's read-only profile; linked from the daily rail. */}
        <Route
          path="/players/:id"
          element={
            <AuthGuard>
              <PlayerProfilePage />
            </AuthGuard>
          }
        />
        <Route
          path="/onboarding"
          element={
            <AuthGuard>
              <Onboarding />
            </AuthGuard>
          }
        />
        {/* Keep old route for backwards compatibility */}
        <Route path="/vim-editor" element={<PracticeEditor />} />
        {FeaturedLabPage && (
          <Route
            path="/featured-lab"
            element={
              <React.Suspense fallback={null}>
                <FeaturedLabPage />
              </React.Suspense>
            }
          />
        )}
      </Routes>
      <BadgeToast />
    </Router>
  );
}

export default App;
