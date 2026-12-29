import type { ReactNode } from 'react';

import { colors } from '../../theme';

/**
 * A section heading on the practice menu ("Focus", "Config"): small, uppercase and
 * muted, left-aligned above its section.
 */
export function PracticeMenuHeading({ children }: { children: ReactNode }) {
  return (
    <h2
      style={{
        fontSize: '11px',
        fontWeight: 600,
        color: colors.textMuted,
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
        textAlign: 'left',
        margin: '0 0 10px',
        fontFamily: '"JetBrains Mono", monospace',
      }}
    >
      {children}
    </h2>
  );
}
