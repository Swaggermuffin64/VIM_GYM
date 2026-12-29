import React from 'react';
import type { FeaturedKeyHint } from '../types/task';
import { editorColors as colors } from './VimRaceEditor';

const styles: Record<string, React.CSSProperties> = {
  callout: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '8px',
    marginTop: '10px',
    padding: '6px 10px',
    borderRadius: '8px',
    border: `1px solid ${colors.primary}55`,
    background: `${colors.primary}14`,
    fontSize: '13px',
    color: colors.textSecondary,
    fontFamily: '"JetBrains Mono", monospace',
  },
  key: {
    padding: '1px 6px',
    borderRadius: '4px',
    border: `1px solid ${colors.borderLight}`,
    background: colors.bgCard,
    color: colors.primaryLight,
    fontFamily: 'inherit',
    fontWeight: 600,
  },
  inlineCode: {
    color: colors.primaryLight,
    fontFamily: 'inherit',
    fontWeight: 600,
  },
  savings: {
    marginLeft: 'auto',
    color: colors.successLight,
    whiteSpace: 'nowrap',
  },
};

/**
 * Splits hint text on backticks; odd-numbered segments are key names and are
 * rendered as <code>. Plain React text nodes keep this free of raw HTML.
 */
function renderHintText(hintText: string): React.ReactNode[] {
  return hintText.split('`').map((segment, index) =>
    index % 2 === 1 ? (
      <code key={index} style={styles.inlineCode}>
        {segment}
      </code>
    ) : (
      <React.Fragment key={index}>{segment}</React.Fragment>
    )
  );
}

/**
 * Compact callout under the task description telling the player which niche
 * Vim key to try on a featured-key task. Used by RaceSessionPage (practice and
 * daily) and MultiplayerGame. Renders nothing for ordinary tasks.
 */
export const FeaturedKeyCallout: React.FC<{
  hint: FeaturedKeyHint | undefined;
}> = ({ hint }) => {
  if (!hint) return null;
  const savedLabel = hint.keystrokesSaved === 1 ? 'key' : 'keys';
  return (
    <div
      style={styles.callout}
      aria-label={`Featured key: ${hint.keys.join(' / ')}`}
    >
      {hint.keys.map((key) => (
        <kbd key={key} style={styles.key}>
          {key}
        </kbd>
      ))}
      <span>{renderHintText(hint.hint)}</span>
      {hint.keystrokesSaved > 0 && (
        <span style={styles.savings}>
          saves {hint.keystrokesSaved} {savedLabel}
        </span>
      )}
    </div>
  );
};
