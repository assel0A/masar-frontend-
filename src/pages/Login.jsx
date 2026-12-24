import React, { useState } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { useAuth, getHomePathByRole } from '../context/AuthContext';
import './Login.css';

export default function Login() {
  const navigate = useNavigate();
  const { user, loading: authLoading, login } = useAuth();

  const [role, setRole] = useState('student');
  const [showPassword, setShowPassword] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [formData, setFormData] = useState({
    universityId: '',
    password: ''
  });

  // إذا المستخدم مسجّل دخول أصلاً، وجّهه مباشرة لبوابته
  if (!authLoading && user) {
    return <Navigate to={getHomePathByRole(user.role)} replace />;
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (errorMsg) setErrorMsg('');
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleRoleChange = (newRole) => {
    setRole(newRole);
    if (errorMsg) setErrorMsg('');
  };

  // دالة تشغيل التنبيه عند الضغط على نسيت كلمة السر
  const handleForgotPassword = (e) => {
    e.preventDefault();
    setShowToast(true);
    setTimeout(() => {
      setShowToast(false);
    }, 5000);
  };

  // إرسال بيانات تسجيل الدخول عبر AuthContext ثم التوجيه حسب الدور القادم من الباك
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);

    try {
      const loggedInUser = await login(
        formData.universityId.trim(),
        formData.password
      );

      if (!loggedInUser) {
        setErrorMsg('تعذّر قراءة بيانات الجلسة بعد تسجيل الدخول. تأكد من إعدادات localhost و CORS.');
        return;
      }

      navigate(getHomePathByRole(loggedInUser.role), { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'تعذر تسجيل الدخول، تحقق من البيانات وحاول مرة أخرى.');
    } finally {
      setIsLoading(false);
    }
  };

  // تحديد نص التسمية للحقل الأول بناءً على الدور المختار (التصميم فقط)
  const getUserIdLabel = () => {
    if (role === 'student') return 'الرقم الجامعي';
    if (role === 'doctor') return 'الرقم الوظيفي';
    return 'اسم المستخدم الإداري';
  };

  return (
    <div className="login-page-wrapper">
      
      {/* --- إشعار التنبيه الأنيق (Toast Notification) --- */}
      {showToast && (
        <div className="toast-notification">
          <span className="toast-icon">ℹ️</span>
          <div className="toast-content">
            <h4>إعادة تعيين كلمة السر</h4>
            <p>يرجى مراجعة مركز الحاسوب في الكلية.</p>
          </div>
          <button className="toast-close-btn" onClick={() => setShowToast(false)}>✕</button>
        </div>
      )}

      {/* زر العودة للرئيسية */}
      <div className="top-nav-bar">
        <Link to="/" className="back-home-link">← العودة للرئيسية</Link>
      </div>

      {/* الكارد الرئيسية */}
      <div className="main-login-card">
        
        {/* --- الجهة اليسرى (الترحيبية والميزات) --- */}
        <div className="login-hero-side">
          <div className="brand-header-custom">
            <img src="/logo.jpeg" alt="شعار مسار" className="login-logo-img" />
            <span className="brand-name-text">منصة مسار</span>
          </div>

          <div className="hero-main-text">
            <h2>أهلاً بك مجدداً</h2>
            <p>
              نظم مسارك الأكاديمي، تتبع خطتك الدراسية، وتواصل بكفاءة عالية ضمن منظومة جامعة الحسين بن طلال.
            </p>
          </div>

          <div className="features-mini-list">
            <div className="mini-feature-item">
              <div className="mini-icon-box"><span>🎓</span></div>
              <div>
                <h4>التخطيط الذكي للمواد</h4>
                <p>توصيات دقيقة تناسب معدلك وساعاتك</p>
              </div>
            </div>

            <div className="mini-feature-item">
              <div className="mini-icon-box"><span>📊</span></div>
              <div>
                <h4>الخطة الشجرية التفاعلية</h4>
                <p>تتبع المتطلبات والمواد المتاحة بوضوح</p>
              </div>
            </div>

            <div className="mini-feature-item">
              <div className="mini-icon-box"><span>🏛️</span></div>
              <div>
                <h4>إدارة الكلية والإرشاد</h4>
                <p>إشراف متكامل على الشعب والخطط الدراسية</p>
              </div>
            </div>
          </div>

          <div className="login-footer-copy">
            <span>جميع الحقوق محفوظة © 2026 - جامعة الحسين بن طلال</span>
          </div>
        </div>

        {/* --- الجهة اليمنى (صندوق تسجيل الدخول) --- */}
        <div className="login-form-side-box">
          <div className="form-content-wrap">
            <span className="sub-tag">تسجيل الدخول للنظام</span>
            <h3>مرحباً بك</h3>
            <p className="form-sub-desc">أدخل بياناتك المعتمدة للوصول</p>

            <div className="role-switch-box">
              <button
                type="button"
                className={`role-tab ${role === 'student' ? 'active' : ''}`}
                onClick={() => handleRoleChange('student')}
              >
                طالب
              </button>
              <button
                type="button"
                className={`role-tab ${role === 'doctor' ? 'active' : ''}`}
                onClick={() => handleRoleChange('doctor')}
              >
                هيئة تدريسية
              </button>
              <button
                type="button"
                className={`role-tab ${role === 'administration' ? 'active' : ''}`}
                onClick={() => handleRoleChange('administration')}
              >
                إدارة الكلية
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="input-box-group">
                <label>{getUserIdLabel()}</label>
                <input
                  type="text"
                  name="universityId"
                  value={formData.universityId}
                  onChange={handleChange}
                  autoComplete="username"
                  required
                />
              </div>

              <div className="input-box-group">
                <label>كلمة المرور</label>
                <div className="input-password-wrapper">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="toggle-password-btn"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? "👁️" : "👁️‍🗨️"}
                  </button>
                </div>
              </div>

              <div className="form-extra-opts">
                <a href="#forgot" className="forgot-pass-link" onClick={handleForgotPassword}>
                  نسيت كلمة السر؟
                </a>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                    marginBottom: '12px',
                    textAlign: 'right'
                  }}
                >
                  {errorMsg}
                </div>
              )}

              <button type="submit" className="submit-login-btn" disabled={isLoading}>
                {isLoading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
}