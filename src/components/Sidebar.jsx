import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Sidebar.css';

export default function Sidebar({ userRole = 'student' }) {
  const navigate = useNavigate();
  const { user, semester, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const studentLinks = [
    { path: '/student/dashboard', label: 'الرئيسية', icon: '🏠' },
    { path: '/student/plan-tree', label: 'الخطة الشجرية', icon: '🗺️' },
    { path: '/student/create-schedule', label: 'جدولي الدراسي', icon: '📅' },
    { path: '/student/catalog', label: 'الجريدة الدراسية', icon: '🗓️' },
    { path: '/student/notifications', label: 'التنبيهات', icon: '📢' },
    { path: '/student/honor-board', label: 'لوحة الشرف', icon: '🏆' },
  ];

  const doctorLinks = [
    { path: '/doctor/schedule', label: 'الجدول التدريسي الحالي', icon: '📅' },
    { path: '/doctor/dashboard', label: 'الرغبات والملف التدريسي', icon: '👨‍🏫' },
  ];

  const adminLinks = [
    { path: '/admin/catalog', label: 'توليد الجريدة بالـ AI', icon: '📅' },
    { path: '/admin/honor-board', label: 'لوحة الشرف', icon: '🏆' },
    { path: '/admin/notices-records', label: 'ادارة التنبيهات', icon: '📢' },
    { path: '/admin/predict-exams', label: 'جدولة الامتحانات', icon: '⚙️' },
    { path: '/admin/semester', label: 'إدارة وإنهاء الفصل', icon: '🔄' },
  ];

  // الاعتماد على الدور الحقيقي من الباك (مع إبقاء userRole كاحتياط)
  const effectiveRole =
    user?.role === 'ADMIN'
      ? 'admin'
      : user?.role === 'INSTRUCTOR'
      ? 'doctor'
      : user?.role === 'STUDENT'
      ? 'student'
      : userRole;

  // تحديد الروابط وعنوان القائمة حسب الدور (طالب / دكتور / أدمن)
  const currentLinks =
    effectiveRole === 'admin'
      ? adminLinks
      : effectiveRole === 'doctor'
      ? doctorLinks
      : studentLinks;

  const menuTitle =
    effectiveRole === 'admin'
      ? 'قائمة الإدارة'
      : effectiveRole === 'doctor'
      ? 'قائمة عضو هيئة التدريس'
      : 'قائمة الطالب';

  // حالة القائمة في الهاتف
  const [isOpen, setIsOpen] = useState(false);

  // حالة إخفاء/إظهار القائمة في اللابتوب
  const [isDesktopHidden, setIsDesktopHidden] = useState(() => {
    return localStorage.getItem('masar_desktop_sidebar_hidden') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('masar_desktop_sidebar_hidden', isDesktopHidden);
    document.body.classList.toggle('masar-desktop-sidebar-hidden', isDesktopHidden);

    return () => {
      document.body.classList.remove('masar-desktop-sidebar-hidden');
    };
  }, [isDesktopHidden]);

  const toggleSidebar = () => setIsOpen(!isOpen);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      // حتى لو فشل الطلب أو انتهت الجلسة مسبقاً، نكمّل التحويل لصفحة الدخول
    } finally {
      setIsLoggingOut(false);
      setIsOpen(false);
      navigate('/login', { replace: true });
    }
  };

  return (
    <>
      {/* 1. زر الـ Toggle الذي يظهر فقط في التلفون بالهيدر */}
      <button type="button" className="mobile-menu-toggle-btn" onClick={toggleSidebar}>
        {isOpen ? '✕' : '☰'}
      </button>

      {/* زر إعادة إظهار القائمة على اللابتوب عندما تكون مخفية */}
      {isDesktopHidden && (
        <button
          type="button"
          className="desktop-menu-expand-btn"
          onClick={() => setIsDesktopHidden(false)}
          title="إظهار القائمة الجانبية"
        >
          ☰
        </button>
      )}

      {/* 2. الـ Overlay السكني خلف المنيو عند الفتح على التلفون */}
      {isOpen && (
        <div className="sidebar-mobile-overlay" onClick={toggleSidebar}></div>
      )}

      {/* 3. حاوية المنيو الجانبي */}
      <aside className={`app-sidebar-container ${isOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand-box">
          <img src="/logo.jpeg" alt="مسار" className="sidebar-logo-img" />
          <div className="sidebar-brand-titles">
            <h2>منصة مسار</h2>
            <span>جامعة الحسين بن طلال</span>
          </div>

          <button
            type="button"
            className="desktop-menu-collapse-btn"
            onClick={() => setIsDesktopHidden(true)}
            title="إخفاء القائمة الجانبية"
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-nav-menu">
          <span className="menu-section-tag">{menuTitle}</span>
          {currentLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              onClick={() => setIsOpen(false)}
              className={({ isActive }) =>
                `sidebar-link-item ${isActive ? 'active' : ''}`
              }
            >
              <span className="link-icon">{link.icon}</span>
              <span className="link-label">{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom-wrapper">
          <div className="semester-info-card">
            <span className="sem-label">الفصل الدراسي الحالي</span>
            <span className="sem-value">{semester?.label || '—'}</span>
          </div>

          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <span className="logout-icon">🚪</span>
            <span>{isLoggingOut ? 'جاري الخروج...' : 'تسجيل الخروج'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}