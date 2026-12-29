import React, { Suspense, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import {
  fetchFeaturedLabFamilies,
  type FeaturedLabFamily,
} from '../api/featuredLab';
import { BrandedLoading } from '../components/BrandedLoading';
import { FeaturedKeyCallout } from '../components/FeaturedKeyCallout';
import { colors } from '../theme';
import type { FeaturedKeyFamily } from '../types/task';
import { formatTaskTypeLabel } from '../utils/keyFormatting';

// Lazy so this route does not pull CodeMirror into the main chunk.
const FeaturedLabSession = React.lazy(
  () => import('./featuredLab/FeaturedLabSession')
);

/**
 * Families the random task selector never rolls, so regular play never shows them.
 * Mirrors FAMILIES_EXCLUDED_FROM_SELECTION in backend featuredTaskSelector.ts.
 */
const FAMILIES_NOT_IN_REGULAR_PLAY: readonly FeaturedKeyFamily[] = [
  'REPEAT_FIND',
  'ENCLOSING_BRACKET',
  'PASTE_BEFORE',
];

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: colors.bgDark,
    color: colors.textPrimary,
    fontFamily: '"JetBrains Mono", monospace',
    padding: '32px 16px',
    boxSizing: 'border-box',
  },
  content: { maxWidth: '760px', margin: '0 auto' },
  title: { fontSize: '24px', margin: '0 0 8px' },
  subtitle: {
    color: colors.textSecondary,
    fontSize: '14px',
    margin: '0 0 24px',
  },
  list: { display: 'flex', flexDirection: 'column', gap: '12px' },
  card: {
    display: 'block',
    padding: '14px 16px',
    borderRadius: '10px',
    border: `1px solid ${colors.border}`,
    background: colors.bgCard,
    color: colors.textPrimary,
    textDecoration: 'none',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '12px',
    fontSize: '14px',
  },
  familyName: { fontWeight: 600, color: colors.primaryLight },
  meta: { color: colors.textMuted, fontSize: '12px' },
  note: { color: colors.warning, fontSize: '12px', marginTop: '8px' },
  error: { color: colors.secondaryLight },
};

/** Lists every featured-key family; each links to a lab session for that family. */
const FeaturedLabFamilyPicker: React.FC = () => {
  const [families, setFamilies] = useState<FeaturedLabFamily[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchFeaturedLabFamilies()
      .then(setFamilies)
      .catch((error: Error) => setLoadError(error.message));
  }, []);

  return (
    <div style={styles.page}>
      <div style={styles.content}>
        <h1 style={styles.title}>Featured Key Lab</h1>
        <p style={styles.subtitle}>
          Dev only. Pick a key family to play 10 tasks that all feature it, with
          the recommended sequence shown on each. Nothing is recorded.
        </p>
        {loadError && (
          <p style={styles.error}>
            Could not load families ({loadError}). Is the backend running
            locally?
          </p>
        )}
        {!families && !loadError && <p style={styles.meta}>Loading…</p>}
        <div style={styles.list}>
          {families?.map((summary) => (
            <Link
              key={summary.family}
              to={`/featured-lab?family=${summary.family}`}
              style={styles.card}
            >
              <div style={styles.cardHeader}>
                <span style={styles.familyName}>{summary.family}</span>
                <span style={styles.meta}>
                  {formatTaskTypeLabel(summary.taskType)}
                </span>
              </div>
              <FeaturedKeyCallout
                hint={{
                  family: summary.family,
                  keys: summary.hintKeys,
                  hint: summary.hintText,
                  keystrokesSaved: 0,
                }}
              />
              {FAMILIES_NOT_IN_REGULAR_PLAY.includes(summary.family) && (
                <div style={styles.note}>
                  Lab only: not served in regular play. Sessions may be short or
                  empty.
                </div>
              )}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * Route component for the dev-only `/featured-lab`: the family picker, or with
 * `?family=…` a lab session for that family. App.tsx mounts it only in dev builds.
 */
export default function FeaturedLabPage() {
  const [searchParams] = useSearchParams();
  const family = searchParams.get('family') as FeaturedKeyFamily | null;

  if (!family) return <FeaturedLabFamilyPicker />;

  return (
    <Suspense fallback={<BrandedLoading />}>
      <FeaturedLabSession key={family} family={family} />
    </Suspense>
  );
}
