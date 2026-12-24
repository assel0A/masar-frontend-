import React, { useMemo, useState } from 'react';
import Sidebar from '../components/Sidebar';
import { useApi } from '../hooks/useApi';
import './StudentCourseCatalog.css';

const DAY_FULL_NAMES = {
  'ح': 'أحد',
  'ن': 'اثنين',
  'ث': 'ثلاثاء',
  'ر': 'أربعاء',
  'خ': 'خميس',
  'ج': 'جمعة',
  'س': 'سبت',
};

const formatDaysLabel = (days) =>
  `${days.split(' ').map((d) => DAY_FULL_NAMES[d] || d).join(' - ')} (${days})`;

export default function StudentCourseCatalog() {
  const { data, loading, error, reload } = useApi('/student/gazette');
  const [searchTerm, setSearchTerm] = useState('');
  const [daysFilter, setDaysFilter] = useState('الكل');

  const courses = useMemo(
    () => (Array.isArray(data?.sections) ? data.sections : []),
    [data]
  );

  const semesterLabel = data?.semester?.label || '';
  const isPublished = Boolean(data?.semester && courses.length > 0);

  // توليد خيارات فلتر الأيام من البيانات الفعلية الراجعة من الباك
  const uniqueDays = useMemo(
    () => [...new Set(courses.map((course) => course.days).filter(Boolean))],
    [courses]
  );

  const filteredCourses = courses.filter((course) => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      (course.code || '').toLowerCase().includes(term) ||
      (course.name || '').toLowerCase().includes(term) ||
      (course.doctor || '').toLowerCase().includes(term);

    const matchesDays = daysFilter === 'الكل' || course.days === daysFilter;

    return matchesSearch && matchesDays;
  });

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="student" />

      <main className="main-content-area">
        <div className="scc-container">

          {/* الترويسة */}
          <div className="scc-header-row">
            <div>
              <h1 className="scc-page-title">🗓️ الجريدة الدراسية - كلية تكنولوجيا المعلومات</h1>
              <p className="scc-page-subtitle">
                {!loading && !error && isPublished
                  ? `المواد والشعب المطروحة رسمياً${semesterLabel ? ` — ${semesterLabel}` : ''}`
                  : 'جامعة الحسين بن طلال • استعراض مواعيد الشعب والقاعات الدراسية'}
              </p>
            </div>

            {!loading && !error && isPublished && (
              <div className="scc-count-badge">
                إجمالي الشعب المطروحة: <strong>{courses.length}</strong>
              </div>
            )}
          </div>

          {/* حالات التحميل / الخطأ / عدم النشر */}
          {loading ? (
            <div className="scc-card scc-pending-card">
              <div className="scc-pending-icon">⏳</div>
              <h2 className="scc-pending-title">جاري تحميل الجريدة الدراسية...</h2>
            </div>
          ) : error ? (
            <div className="scc-card scc-pending-card">
              <div className="scc-pending-icon">⚠️</div>
              <p className="scc-pending-desc" style={{ marginBottom: '16px' }}>
                {error}
              </p>
              <button
                type="button"
                onClick={reload}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                إعادة المحاولة
              </button>
            </div>
          ) : !isPublished ? (
            <div className="scc-card scc-pending-card">
              <div className="scc-pending-icon">⏳</div>
              <h2 className="scc-pending-title">
                الجريدة الدراسية للفصل القادم قيد الإعداد والاعتماد
              </h2>
              <p className="scc-pending-desc">
                سيتم عرض جدول المواد والشعب وأوقاتها فور الانتهاء من جدولتها واعتمادها رسمياً من عمادة الكلية.
              </p>
            </div>
          ) : (
            <div className="scc-card">
              {/* شريط البحث والفلترة */}
              <div className="scc-toolbar">
                <div className="scc-search-box">
                  <input
                    type="text"
                    className="scc-search-input"
                    placeholder="🔍 ابحث برمز المادة، اسمها، أو اسم المدرس..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      className="scc-clear-btn"
                      onClick={() => setSearchTerm('')}
                      title="مسح البحث"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="scc-filter-group">
                  <label htmlFor="scc-days-select">الأيام:</label>
                  <select
                    id="scc-days-select"
                    className="scc-days-select"
                    value={daysFilter}
                    onChange={(e) => setDaysFilter(e.target.value)}
                  >
                    <option value="الكل">جميع الأيام</option>
                    {uniqueDays.map((dayStr) => (
                      <option key={dayStr} value={dayStr}>
                        {formatDaysLabel(dayStr)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* جدول الجريدة الدراسية */}
              <div className="scc-table-wrapper">
                <table className="scc-table">
                  <thead>
                    <tr>
                      <th>رمز المادة</th>
                      <th>اسم المادة</th>
                      <th>الشعبة</th>
                      <th>مدرس المساق</th>
                      <th>الأيام</th>
                      <th>الوقت</th>
                      <th>القاعة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCourses.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="scc-empty-row">
                          🔍 لا توجد شعب مطابقة لخيارات البحث الحالية.
                        </td>
                      </tr>
                    ) : (
                      filteredCourses.map((course) => (
                        <tr key={course.id}>
                          <td>
                            <span className="scc-code-tag">{course.code}</span>
                          </td>
                          <td className="scc-name-cell">{course.name}</td>
                          <td>
                            <span className="scc-section-badge">{course.section}</span>
                          </td>
                          <td className="scc-doctor-cell">{course.doctor}</td>
                          <td>
                            <span className="scc-days-pill">{course.days}</span>
                          </td>
                          <td className="scc-time-cell">⏰ {course.time}</td>
                          <td className="scc-room-cell">🏛️ {course.room}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}