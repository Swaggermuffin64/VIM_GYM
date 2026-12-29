import React from 'react';

import type { FocusedKeyRoute } from '../../practice/focusedKeyRoutes';
import { colors } from '../../theme';

const styles: Record<string, React.CSSProperties> = {
  section: {
    maxWidth: '720px',
    margin: '0 auto',
    padding: '48px 16px 64px',
    color: colors.textSecondary,
    fontFamily: '"JetBrains Mono", monospace',
    lineHeight: 1.7,
    boxSizing: 'border-box',
  },
  heading: { color: colors.textPrimary, fontSize: '20px', margin: '0 0 16px' },
  code: { color: colors.primaryLight },
  paragraph: { margin: '0 0 12px', fontSize: '14px' },
};

/** Renders `text`, showing each `backticked` part as inline code. */
function WithInlineCode({ text }: { text: string }) {
  const parts = text.split('`');
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <code key={index} style={styles.code}>
            {part}
          </code>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

/**
 * The static "about this key" section of a focused key practice page: what the key
 * does, when it wins, and an example. It imports no editor code, so the build-time
 * prerender can include it in the page's HTML for search engines.
 */
export function FocusedKeyExplainer({ route }: { route: FocusedKeyRoute }) {
  return (
    <section style={styles.section} aria-labelledby="focused-key-heading">
      <h2 id="focused-key-heading" style={styles.heading}>
        About <code style={styles.code}>{route.keysLabel}</code>
      </h2>
      {route.explainer.map((sentence) => (
        <p key={sentence} style={styles.paragraph}>
          <WithInlineCode text={sentence} />
        </p>
      ))}
    </section>
  );
}
