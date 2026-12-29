import type { ReactElement } from 'react';
import { StaticRouter } from 'react-router';

import { HomeMenu } from './pages/home';
import { SignedOutLobby } from './pages/multiplayer';
import About from './pages/about';
import PrivacyPolicy from './pages/privacy';
import TermsOfService from './pages/terms';
import type { BodyPrerenderedRoute } from './seo/routeMeta';
import { PRACTICE_FOCUS_ROUTES } from './practice/practiceFocusRoutes';
import { PracticeFocusLayout } from './pages/practice/PracticeFocusLayout';

/**
 * The public component tree, rendered without AuthProvider.
 *
 * This is what the build-time prerender renders to static HTML. It never
 * mounts auth context, so it cannot call Supabase and cannot depend on a
 * browser. Anything added here must be renderable in Node — see
 * scripts/prerender.mts. Routes that cannot meet that bar are listed in
 * HEAD_ONLY_ROUTES and get metadata only.
 */
const VIEWS: Record<BodyPrerenderedRoute, () => ReactElement> = {
  ...(Object.fromEntries(
    PRACTICE_FOCUS_ROUTES.map((route) => [
      route.path,
      () => <PracticeFocusLayout route={route} />,
    ])
  ) as Record<
    (typeof PRACTICE_FOCUS_ROUTES)[number]['path'],
    () => ReactElement
  >),
  '/': () => <HomeMenu />,
  '/multiplayer': () => <SignedOutLobby />,
  '/about': () => <About />,
  '/privacy': () => <PrivacyPolicy />,
  '/terms': () => <TermsOfService />,
};

export function PublicApp({ route }: { route: BodyPrerenderedRoute }) {
  return <StaticRouter location={route}>{VIEWS[route]()}</StaticRouter>;
}
