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

/** The options after "All keys" leave one alone on the last row. */
const isLastOfOddRemainder = (FOCUS_OPTIONS.length - 1) % 2 === 1;

const styles = {
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    marginBottom: '28px',
  },
  option: {
    display: 'block',
    textAlign: 'left',
    textDecoration: 'none',
    background: colors.bgCard,
    border: `1px solid ${colors.border}`,
    borderRadius: '10px',
    padding: '14px 16px',
    color: colors.textBody,
    fontSize: '14px',
    lineHeight: 1.45,
    fontFamily: MONO,
  },
  selected: { borderColor: colors.primaryLight, color: colors.textPrimary },
  keys: {
    display: 'block',
    color: colors.primaryLight,
    fontSize: '20px',
    fontWeight: 800,
    marginBottom: '4px',
  },
} satisfies Record<string, React.CSSProperties>;

/**
 * The Focus picker on the practice menu. Practice is one mode; the focus decides
 * which tasks a session serves: everything mixed, or only tasks one key wins. Each
 * option is a link to that focus's page (its SEO route), and the page's own option
 * shows as selected. "All keys" spans both columns; when the options after it don't
 * pair up evenly, the last one spans both columns too, so the grid has no gap.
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
        {FOCUS_OPTIONS.map((option, index) => {
          const isSelected = option.path === selectedPath;
          const isLast = index === FOCUS_OPTIONS.length - 1;
          const spansBothColumns =
            index === 0 || (isLastOfOddRemainder && isLast);
          return (
            <Link
              key={option.path}
              to={option.path}
              replace
              aria-current={isSelected ? 'page' : undefined}
              style={{
                ...styles.option,
                ...(isSelected ? styles.selected : {}),
                ...(spansBothColumns ? { gridColumn: 'span 2' } : {}),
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
