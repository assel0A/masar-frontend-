import { Navigate } from 'react-router-dom';
import { getHomePathByRole, useAuth } from '../context/auth';
export default function RequireRole({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <p style={{ padding: '24px', textAlign: 'center' }}>جاري التحميل...</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to={getHomePathByRole(user.role)} replace />;
  }

  return children;
}