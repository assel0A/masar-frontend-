import React from 'react';
import { useNavigate } from 'react-router-dom';
import "./LandingPage.css";

export default function LandingPage({ stats }) {
  const navigate = useNavigate();

  const scrollToFeatures = () => {
    const el = document.getElementById('features');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="landing-container">
      {/* Navbar */}
      <nav className="landing-navbar">
        <div className="logo-box">
          <div className="logo-icon-img">
            <img src="/logo.jpeg" alt="شعار منصة مسار" />
          </div>
          <div className="logo-text">
            <h1>منصة مسار</h1>
            <span>التخطيط الذكي لمسارك الجامعي</span>
          </div>
        </div>

        <button onClick={() => navigate('/login')} className="btn-login">
          تسجيل الدخول
        </button>
      </nav>

      {/* Hero Section */}
      <header className="hero-section">
        <div className="hero-glow-bg" aria-hidden="true"></div>
        <div className="hero-content">
          <div className="hero-badge">
            <span className="badge-dot"></span>
            جامعة الحسين بن طلال • كلية تكنولوجيا المعلومات
          </div>

          <h2 className="hero-title">
            المنظومة الذكية للإرشاد الأكاديمي وإدارة <span>المسار الجامعي</span>
          </h2>

          <p className="hero-desc">
            منصة متكاملة لتقديم توصيات ذكية، متابعة الخطط الدراسية التفاعلية، وبناء الجداول الأكاديمية لتسهيل اتخاذ القرار الجامعي بكل كفاءة.
          </p>

          <div className="hero-actions">
            <button onClick={() => navigate('/login')} className="btn-start">
              ابدأ الآن
            </button>
            <button onClick={scrollToFeatures} className="btn-secondary">
              استكشف المزايا
            </button>
          </div>
        </div>
      </header>

      {/* Stats Strip */}
      <section className="stats-strip-section">
        <div className="stat-card">
          <div className="stat-icon">👨‍🎓</div>
          <div className="stat-info">
            <h3>{stats?.studentsCount || '+1,200'}</h3>
            <p>طالب في الكلية</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">👨‍🏫</div>
          <div className="stat-info">
            <h3>{stats?.facultyCount || '+45'}</h3>
            <p>عضو هيئة تدريس</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">💻</div>
          <div className="stat-info">
            <h3>{stats?.majorsCount || '5'}</h3>
            <p>تخصصات أكاديمية</p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="features-section">
        <div className="section-header">
          <span className="section-tag">لماذا منصة مسار؟</span>
          <h2>أدوات ذكية مصممة لرحلتك الأكاديمية</h2>
          <p>نجمع بين التحليل الذكي للبيانات وسهولة الاستخدام لخدمة الطالب والهيئة التدريسية وإدارة الكلية</p>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="card-icon">📊</div>
            <h3>الخطة الشجرية التفاعلية</h3>
            <p>تتبع بصري تفاعلي للمواد (المكتملة، المتاحة، المقفلة) مع عرض المسارات المتسلسلة والمتطلبات السابقة بوضوح تام.</p>
          </div>

          <div className="feature-card">
            <div className="card-icon">🎓</div>
            <h3>بناء الجدول الذكي</h3>
            <p>خوارزميات ذكية تقترح أفضل جدول دراسي يناسب معدلك التراكمي، صعوبة المواد، والعبء الدراسي المسموح.</p>
          </div>

          <div className="feature-card">
            <div className="card-icon">🏛️</div>
            <h3>بوابة الكلية الذكية</h3>
            <p>إدارة متكاملة للشعب الدراسية، توقع الطلب بدقة، وترتيب جداول الامتحانات دون أي تعارضات زمنية.</p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <p>© 2026 - منصة مسار | كلية تكنولوجيا المعلومات - جامعة الحسين بن طلال</p>
      </footer>
    </div>
  );
}