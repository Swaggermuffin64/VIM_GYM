import React, { Suspense, useEffect, useState } from 'react';

import type { FocusedKeyRoute } from '../../practice/focusedKeyRoutes';
import { PageMeta } from '../../seo/PageMeta';
import type { PublicRoute } from '../../seo/routeMeta';
import { colors } from '../../theme';
import { FocusedKeyExplainer } from './FocusedKeyExplainer';

// Lazy so the prerender (which cannot load CodeMirror) renders only the explainer.
const FocusedKeyPracticeSession = React.lazy(
  () => import('./FocusedKeyPracticeSession')
);

const pageStyle: React.CSSProperties = { background: colors.bgDark };

/**
 * False during the prerender and the first client render, true after mount. The
 * editor waits for it: rendering a lazy component on the server aborts that part of
 * the HTML, and React then logs a hydration error for every visitor.
 */
function useHasMounted(): boolean {
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => setHasMounted(true), []);
  return hasMounted;
}

/**
 * A focused key practice page: the editor's Ready screen for that key, with the
 * static explainer below it. The prerender (PublicApp.tsx) and a visitor's first
 * client render both produce the explainer with an empty editor slot, so the
 * prerendered HTML hydrates in place; the editor then loads into the slot.
 */
export function FocusedKeyPracticeLayout({
  route,
}: {
  route: FocusedKeyRoute;
}) {
  const hasMounted = useHasMounted();
  return (
    <div style={pageStyle}>
      <PageMeta route={route.path as PublicRoute} />
      {hasMounted && (
        <Suspense fallback={null}>
          <FocusedKeyPracticeSession route={route} />
        </Suspense>
      )}
      <FocusedKeyExplainer route={route} />
    </div>
  );
}
