import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';

import { fetchFeaturedLabTasks } from '../../api/featuredLab';
import type { RaceSessionConfig } from '../../racing/raceSessionConfig';
import type { FeaturedKeyFamily } from '../../types/task';
import { colors } from '../../theme';
import { RaceSessionPage } from '../practice/PracticeEditor';

/**
 * Race-engine config for one featured-key family in the dev-only lab: every task
 * teaches `family`, the recommended sequence shows from the start (F9 hides it), and
 * nothing is recorded (no keystrokes, no game session, no leaderboard).
 */
export function buildFeaturedLabConfig(
  family: FeaturedKeyFamily
): RaceSessionConfig {
  return {
    mode: 'practice',
    title: `Featured Key Lab: ${family}`,
    subtitle:
      'Every task features this key family. The recommended sequence is shown on each task (F9 toggles it). Nothing is recorded.',
    summaryTitle: `${family} Lab Summary`,
    showTaskBreakdown: true,
    fetchSession: async () => ({
      tasks: await fetchFeaturedLabTasks(family),
      gameId: null,
    }),
    submitCompletion: async () => null,
    allowNewTasks: true,
    allowSameTasksReplay: true,
    recordsKeystrokes: false,
    showsHintByDefault: true,
  };
}

const styles: Record<string, React.CSSProperties> = {
  backLink: {
    position: 'fixed',
    left: '16px',
    bottom: '16px',
    zIndex: 10,
    padding: '6px 10px',
    borderRadius: '6px',
    border: `1px solid ${colors.border}`,
    background: colors.bgCard,
    color: colors.textSecondary,
    fontFamily: '"JetBrains Mono", monospace',
    fontSize: '12px',
    textDecoration: 'none',
  },
};

/** The race engine running a lab session for one family, plus a way back to the picker. */
const FeaturedLabSession: React.FC<{ family: FeaturedKeyFamily }> = ({
  family,
}) => {
  const config = useMemo(() => buildFeaturedLabConfig(family), [family]);
  return (
    <>
      <RaceSessionPage config={config} />
      <Link to="/featured-lab" style={styles.backLink}>
        ← All key families
      </Link>
    </>
  );
};

export default FeaturedLabSession;
