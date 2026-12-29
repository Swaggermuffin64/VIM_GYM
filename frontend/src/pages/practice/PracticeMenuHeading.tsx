import type { ReactNode } from 'react';

import { colors } from '../../theme';

/**
 * A section heading on the practice menu ("Focus", "Config"): small, uppercase and
 * muted, left-aligned above its section, or beside it when `inline` (Config sits on
 * one row with its checkboxes to keep the menu short).
 */
export function PracticeMenuHeading({
  children,
  inline = false,
}: {
  children: ReactNode;
  inline?: boolean;
}) {
  return (
    <h2
      style={{
        fontSize: '12px',
        fontWeight: 600,
        color: colors.textMuted,
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
        textAlign: 'left',
        margin: inline ? 0 : '0 0 12px',
        fontFamily: '"JetBrains Mono", monospace',
      }}
    >
      {children}
    </h2>
  );
}
