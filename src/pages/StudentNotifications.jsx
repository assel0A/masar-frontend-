import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useApi } from '../hooks/useApi';
import './StudentNotifications.css';

export default function StudentNotifications() {
  const { data, loading, error, reload } = useApi('/student/announcements');
  const [searchTerm, setSearchTerm] = useState('');

  const notices = Array.isArray(data) ? data : [];

  // تصفية الإعلانات حسب نص البحث مع حماية ضد القيم الفارغة (null)
  const filteredNotices = notices.filter((item) => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return true;

    return (
      (item.title || '').toLowerCase().includes(query) ||
      (item.body || '').toLowerCase().includes(query) ||
      (item.location || '').toLowerCase().includes(query)
    );
  });

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="student" />

      <main className="main-content-area">
        <div className="student-notices-container">

          {/* الترويسة */}
          <div className="notices-header-card">
            <div>
              <h2>📢 إعلانات ونشاطات الكلية</h2>
              <p>متابعة التنبيهات الأكاديمية، الورشات التدريبية، والفعاليات المتاحة لك</p>
            </div>

            {/* شريط البحث */}
            <div className="search-box">
              <input
                type="text"
                placeholder="🔍 ابحث في الإعلانات والورشات..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* شبكة الإعلانات */}
          <div className="student-notices-grid">
            {loading ? (
              <div className="no-data-card">
                جاري تحميل الإعلانات...
              </div>
            ) : error ? (
              <div className="no-data-card">
                <p style={{ marginBottom: '12px' }}>{error}</p>
                <button
                  type="button"
                  className="register-link-btn"
                  onClick={reload}
                  style={{ border: 'none', cursor: 'pointer' }}
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : filteredNotices.length > 0 ? (
              filteredNotices.map((notice) => (
                <div
                  key={notice.id}
                  className={`student-notice-card ${notice.isPinned ? 'is-pinned' : ''}`}
                >
                  {notice.isPinned && <div className="pinned-ribbon">📌 إعلان مثبت</div>}

                  <div className="card-top-info">
                    <span className="date-badge">📅 {notice.createdAt}</span>
                  </div>

                  <h3>{notice.title}</h3>
                  <p>{notice.body}</p>

                  {notice.location && (
                    <div className="location-info">
                      📍 <strong>المكان / المنصة:</strong> {notice.location}
                    </div>
                  )}

                  {notice.link && (
                    notice.link.startsWith('/') ? (
                      <Link to={notice.link} className="register-link-btn">
                        {notice.linkLabel ? `🔗 ${notice.linkLabel}` : '🏆 عرض لوحة الشرف'}
                      </Link>
                    ) : (
                      <a
                        href={notice.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="register-link-btn"
                      >
                        {notice.linkLabel ? `🔗 ${notice.linkLabel}` : '🔗 التسجيل في الورشة / التفاصيل'}
                      </a>
                    )
                  )}
                </div>
              ))
            ) : (
              <div className="no-data-card">
                {notices.length === 0
                  ? 'لا توجد إعلانات حالياً.'
                  : '🔍 لا توجد إعلانات مطابقة لخيارات البحث حالياً.'}
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}