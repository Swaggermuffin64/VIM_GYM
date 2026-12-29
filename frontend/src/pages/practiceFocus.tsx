import { useAuth } from '../contexts/AuthContext';
import { AuthGuard } from '../components/AuthGuard';
import { BrandedLoading } from '../components/BrandedLoading';
import type { PracticeFocusRoute } from '../practice/practiceFocusRoutes';
import { PracticeFocusLayout } from './practice/PracticeFocusLayout';

/**
 * Route component for a focused key practice page (`/practice/<key>`).
 *
 * Like `/practice`, everyone sees the page; without a session the Ready button sends
 * the visitor to sign in. AuthGuard wraps only the signed-in branch, for the
 * onboarding redirect.
 */
export default function PracticeFocusPage({
  route,
}: {
  route: PracticeFocusRoute;
}) {
  const { session, loading } = useAuth();
  if (loading) return <BrandedLoading />;
  const page = <PracticeFocusLayout route={route} />;
  return session ? <AuthGuard>{page}</AuthGuard> : page;
}
