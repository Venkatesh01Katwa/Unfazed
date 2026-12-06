import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader } from './index';
import { useAuth } from '../../hooks/useAuth';

/**
 * Restricts access to authenticated therapists.
 */
export function ProtectedRoute() {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <Loader message="Checking your session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (role !== 'therapist') {
    return <Navigate to="/portal" replace />;
  }

  return <Outlet />;
}

/**
 * Redirects authenticated users away from login/register pages.
 */
export function GuestRoute() {
  const { isAuthenticated, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <Loader message="Loading..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return (
      <Navigate to={role === 'client' ? '/portal' : '/dashboard'} replace />
    );
  }

  return <Outlet />;
}
