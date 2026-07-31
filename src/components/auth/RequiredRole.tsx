import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';

interface RequireRoleProps {
  allowed: UserRole[];
  children: ReactNode;
}

/**
 * Route-level access gate. This is what actually stops a
 * floor_manager/salesperson/front_desk user from reaching a
 * restricted page by typing the URL directly — hiding the sidebar
 * link alone does not prevent that, it only hides the affordance.
 * The backend's permission_classes remain the real security
 * boundary; this exists purely so the UI doesn't render a page that
 * will just 403 against every request it makes.
 */
export function RequireRole({ allowed, children }: RequireRoleProps) {
  const { user } = useAuth();

  if (!user || !allowed.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}