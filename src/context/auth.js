import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

// مسار الصفحة الرئيسية لكل دور حسب المسارات الفعلية في App.jsx
export function getHomePathByRole(role) {
  if (role === 'STUDENT') return '/student/dashboard';
  if (role === 'INSTRUCTOR') return '/doctor/schedule';
  if (role === 'ADMIN') return '/admin/catalog';
  return '/';
}