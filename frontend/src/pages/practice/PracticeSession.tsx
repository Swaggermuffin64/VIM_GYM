import React, { useMemo } from 'react';

import type { PracticeFocusRoute } from '../../practice/practiceFocusRoutes';
import { buildFocusedPracticeConfig } from './focusedPracticeConfig';
import PracticeEditor, { RaceSessionPage } from './PracticeEditor';

/**
 * The race engine for any practice page: mixed practice ("All keys") when
 * `focusRoute` is null, otherwise that focus. Every practice route loads this one
 * module through LazyPracticeSession, so once any practice page has loaded the editor,
 * switching focus renders at once instead of showing a loading screen. The session is
 * keyed by focus, so switching starts a fresh session with that focus's tasks.
 */
const PracticeSession: React.FC<{ focusRoute: PracticeFocusRoute | null }> = ({
  focusRoute,
}) => {
  const focusedConfig = useMemo(
    () => (focusRoute ? buildFocusedPracticeConfig(focusRoute) : null),
    [focusRoute]
  );
  if (!focusRoute || !focusedConfig) return <PracticeEditor />;
  return <RaceSessionPage key={focusRoute.path} config={focusedConfig} />;
};

export default PracticeSession;
