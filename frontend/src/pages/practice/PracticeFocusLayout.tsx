import React, { Suspense, useSyncExternalStore } from 'react';

import type { PracticeFocusRoute } from '../../practice/practiceFocusRoutes';
import { PageMeta } from '../../seo/PageMeta';
import type { PublicRoute } from '../../seo/routeMeta';
import { colors } from '../../theme';
import { PracticeFocusExplainer } from './PracticeFocusExplainer';

import { LazyPracticeSession } from './LazyPracticeSession';

const pageStyle: React.CSSProperties = { background: colors.bgDark };

const subscribeToNothing = () => () => {};

/**
 * True during the prerender and while React hydrates prerendered HTML; false for any
 * other client render, such as navigating here from another practice page. The
 * editor waits while it is true: rendering a lazy component on the server aborts
 * that part of the HTML, and React then logs a hydration error for every visitor.
 * (useSyncExternalStore uses the server snapshot exactly in those two cases.)
 */
function useIsServerOrHydrating(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => false,
    () => true
  );
}

/**
 * A practice focus page: the editor's Ready screen for that focus. The prerender
 * (PublicApp.tsx) and a visitor's first client render while hydrating both produce
 * the focus's explainer alone, so the prerendered HTML hydrates in place and search
 * engines see it. The editor then loads, and the explainer moves to the gameplay
 * sidebar under Keys Pressed. Navigating here from another practice page skips the
 * explainer-only frame and, with the editor already loaded, renders the new menu at
 * once.
 */
export function PracticeFocusLayout({ route }: { route: PracticeFocusRoute }) {
  const isServerOrHydrating = useIsServerOrHydrating();
  const explainer = <PracticeFocusExplainer route={route} />;
  return (
    <div style={pageStyle}>
      <PageMeta route={route.path as PublicRoute} />
      {isServerOrHydrating ? (
        explainer
      ) : (
        <Suspense fallback={explainer}>
          <LazyPracticeSession focusRoute={route} />
        </Suspense>
      )}
    </div>
  );
}
