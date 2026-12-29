import React from 'react';
import { Link } from 'react-router-dom';

import { FOCUSED_KEY_ROUTES } from '../../practice/focusedKeyRoutes';
import { colors } from '../../theme';

const styles: Record<string, React.CSSProperties> = {
  section: { width: '100%', maxWidth: '480px', marginTop: '28px' },
  heading: {
    color: colors.textSecondary,
    fontSize: '12px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    textAlign: 'center',
    margin: '0 0 12px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
    gap: '8px',
  },
  link: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    padding: '10px 12px',
    borderRadius: '8px',
    border: `1px solid ${colors.border}`,
    background: colors.bgCard,
    textDecoration: 'none',
    fontFamily: '"JetBrains Mono", monospace',
  },
  keys: { color: colors.primaryLight, fontSize: '15px', fontWeight: 600 },
  label: { color: colors.textMuted, fontSize: '11px' },
};

/**
 * "Drill one key" on the practice Ready screen: one link per focused key practice
 * page, so a player can switch from a mixed session to drilling a single key.
 */
export function FocusedKeyPicker() {
  return (
    <nav style={styles.section} aria-label="Drill one key">
      <h2 style={styles.heading}>Drill one key</h2>
      <div style={styles.grid}>
        {FOCUSED_KEY_ROUTES.map((route) => (
          <Link key={route.path} to={route.path} style={styles.link}>
            <span style={styles.keys}>{route.keysLabel}</span>
            <span style={styles.label}>{route.shortLabel}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
