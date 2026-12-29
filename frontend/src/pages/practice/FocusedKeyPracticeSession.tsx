import React, { useMemo } from 'react';

import type { FocusedKeyRoute } from '../../practice/focusedKeyRoutes';
import { buildFocusedPracticeConfig } from './focusedPracticeConfig';
import { RaceSessionPage } from './PracticeEditor';

/**
 * The race engine running focused practice for one key. Loaded lazily by
 * FocusedKeyPracticeLayout because it pulls in CodeMirror.
 */
const FocusedKeyPracticeSession: React.FC<{ route: FocusedKeyRoute }> = ({
  route,
}) => {
  const config = useMemo(() => buildFocusedPracticeConfig(route), [route]);
  return <RaceSessionPage config={config} />;
};

export default FocusedKeyPracticeSession;
