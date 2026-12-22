import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import type { Role } from '@/types/enums';

/**
 * Renders a different page for the same URL depending on the user's single role
 * (e.g. /requests is the manager's own list, but the HR review queue for HR).
 */
export function ByRole({
  pages,
  fallback,
}: {
  pages: Partial<Record<Role, ReactNode>>;
  fallback: ReactNode;
}) {
  const { user } = useAuth();
  const page = user ? pages[user.role] : undefined;
  return <>{page ?? fallback}</>;
}
