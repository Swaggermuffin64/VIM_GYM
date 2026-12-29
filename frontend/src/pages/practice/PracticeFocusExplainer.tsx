import React from 'react';

import type { PracticeFocusRoute } from '../../practice/practiceFocusRoutes';
import { colors } from '../../theme';

const styles: Record<string, React.CSSProperties> = {
  section: {
    padding: '18px 20px',
    background: colors.bgCard,
    border: `1px solid ${colors.border}`,
    borderRadius: '10px',
    color: colors.textBody,
    fontFamily: '"JetBrains Mono", monospace',
    lineHeight: 1.65,
    textAlign: 'left',
  },
  // A code sample like `if (a && b) {` never breaks across lines.
  code: { color: colors.primaryLight, whiteSpace: 'nowrap' },
  // Pretty wrapping avoids a lone word or `)` on a paragraph's last line.
  paragraph: { margin: '0 0 8px', textWrap: 'pretty' },
  lastParagraph: { marginBottom: 0 },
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
 * The "about these keys" box of a practice focus page: what the keys do, when they
 * win, and an example. On the practice menu it sits between the Focus grid and Config
 * (`placement="menu"`), so search engines index it on the rendered page; during a session it sits in the gameplay sidebar under
 * Keys Pressed (`placement="sidebar"`); on its own (`placement="page"`) it is what the
 * build-time prerender puts in the page's HTML. It has no visible
 * heading; screen readers announce it as "About <keys>". It imports no editor code, so the build-time prerender can
 * put it in the page's HTML for search engines (see PracticeFocusLayout).
 */
/** Where the explainer box sits; sets its width, spacing and text size. */
type ExplainerPlacement = 'page' | 'menu' | 'sidebar';
const PLACEMENT_STYLES: Record<ExplainerPlacement, React.CSSProperties> = {
  page: { maxWidth: '560px', margin: '96px auto', fontSize: '15px' },
  menu: { marginBottom: '20px', fontSize: '15px' },
  sidebar: { marginTop: '16px', fontSize: '14px' },
};

export function PracticeFocusExplainer({
  route,
  placement = 'page',
}: {
  route: PracticeFocusRoute;
  placement?: ExplainerPlacement;
}) {
  return (
    <section
      style={{ ...styles.section, ...PLACEMENT_STYLES[placement] }}
      aria-label={`About ${route.keysLabel}`}
    >
      {route.explainer.map((sentence, index) => (
        <p
          key={sentence}
          style={{
            ...styles.paragraph,
            ...(index === route.explainer.length - 1
              ? styles.lastParagraph
              : {}),
          }}
        >
          <WithInlineCode text={sentence} />
        </p>
      ))}
    </section>
  );
}
