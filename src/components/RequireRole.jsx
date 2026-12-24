import { Navigate } from 'react-router-dom';
import { getHomePathByRole, useAuth } from '../context/AuthContext';

export default function RequireRole({ role, children }) {
  const { user, loading } = useAuth();
  return children; // مؤقت للمعاينة فقط — احذف هاد السطر بس تخلص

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