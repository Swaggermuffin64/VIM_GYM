import React from 'react';

/**
 * The practice race engine, loaded lazily because it pulls in CodeMirror. It is one
 * shared lazy component for /practice and every focus page: a separate React.lazy per
 * page would each suspend on first use, flashing a loading screen when switching
 * between focuses even though the code is already loaded.
 */
export const LazyPracticeSession = React.lazy(
  () => import('./PracticeSession')
);

/** Starts loading the practice editor early (e.g. when hovering its menu link). */
export function preloadPracticeSession(): Promise<unknown> {
  return import('./PracticeSession');
}
