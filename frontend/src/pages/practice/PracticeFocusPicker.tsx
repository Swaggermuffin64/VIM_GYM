import React from 'react';
import { Link } from 'react-router-dom';

import { PRACTICE_FOCUS_ROUTES } from '../../practice/practiceFocusRoutes';
import { colors } from '../../theme';
import { PracticeMenuHeading } from './PracticeMenuHeading';

const MONO = '"JetBrains Mono", monospace';

/** One Focus option: where it leads and what its button says. */
interface FocusOption {
  path: string;
  keysLabel: string;
  whatItDoes: string;
}

/** "All keys" (mixed practice at /practice), then one option per focused key page. */
const FOCUS_OPTIONS: readonly FocusOption[] = [
  {
    path: '/practice',
    keysLabel: 'All keys',
    whatItDoes: 'Every kind of task, mixed together',
  },
  ...PRACTICE_FOCUS_ROUTES,
];

const styles = {
  // Three columns on a laptop, so the menu fits without scrolling; fewer on a phone.
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
    gap: '10px',
    marginBottom: '22px',
  },
  option: {
    display: 'block',
    textAlign: 'left',
    textDecoration: 'none',
    background: colors.bgCard,
    border: `1px solid ${colors.border}`,
    borderRadius: '10px',
    padding: '12px 18px',
    color: colors.textBody,
    fontSize: '15px',
    lineHeight: 1.4,
    fontFamily: MONO,
  },
  selected: { borderColor: colors.primaryLight, color: colors.textPrimary },
  keys: {
    display: 'block',
    color: colors.primaryLight,
    fontSize: '21px',
    fontWeight: 800,
    marginBottom: '2px',
  },
} satisfies Record<string, React.CSSProperties>;

/**
 * The Focus picker on the practice menu. Practice is one mode; the focus decides
 * which tasks a session serves: everything mixed, or only tasks one key wins. Each
 * option is a link to that focus's page (its SEO route), and the page's own option
 * shows as selected. The grid has three columns on a laptop (twelve options make four
 * full rows), so the whole menu fits on screen without scrolling.
 */
export function PracticeFocusPicker({
  selectedPath,
}: {
  selectedPath: string;
}) {
  return (
    <nav aria-label="Practice focus">
      <PracticeMenuHeading>Focus</PracticeMenuHeading>
      <div style={styles.grid}>
        {FOCUS_OPTIONS.map((option) => {
          const isSelected = option.path === selectedPath;
          return (
            <Link
              key={option.path}
              to={option.path}
              replace
              aria-current={isSelected ? 'page' : undefined}
              style={{
                ...styles.option,
                ...(isSelected ? styles.selected : {}),
              }}
            >
              <span style={styles.keys}>{option.keysLabel}</span>
              {option.whatItDoes}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
