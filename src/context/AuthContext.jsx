import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

// مسار الصفحة الرئيسية لكل دور حسب المسارات الفعلية في App.jsx
export function getHomePathByRole(role) {
  if (role === 'STUDENT') return '/student/dashboard';
  if (role === 'INSTRUCTOR') return '/doctor/schedule';
  if (role === 'ADMIN') return '/admin/catalog';
  return '/';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [semester, setSemester] = useState(null);
  const [loading, setLoading] = useState(true);

  // التحقق من الجلسة وجلب المستخدم والفصل الحالي عند فتح الموقع أو عمل Refresh
  const loadSession = useCallback(async () => {
    try {
      const { data: me } = await api.get('/auth/me');
      const currentUser = me?.user ?? me;
      setUser(currentUser);

      try {
        const { data: currentSemester } = await api.get('/semester/current');
        setSemester(currentSemester);
      } catch {
        setSemester(null);
      }

      return currentUser;
    } catch {
      setUser(null);
      setSemester(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (universityId, password) => {
    await api.post('/auth/login', { universityId, password });
    return loadSession(); // يرجّع المستخدم ومعه دوره عشان التوجيه المباشر
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      setSemester(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        semester,
        loading,
        login,
        logout,
        reloadSemester: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);