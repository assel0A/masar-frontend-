import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { useApi } from '../hooks/useApi';
import './HonorBoard.css';

export default function HonorBoard() {
  const [selectedSemesterId, setSelectedSemesterId] = useState('');

  const apiPath = selectedSemesterId
    ? `/student/honor-board?semesterId=${selectedSemesterId}`
    : '/student/honor-board';

  const { data, loading, error, reload } = useApi(apiPath);

  const semesters = Array.isArray(data?.semesters) ? data.semesters : [];
  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const activeSemesterId = data?.selectedSemesterId ?? null;
  const activeSemester =
    semesters.find((s) => s.id === activeSemesterId) || null;

  // البحث عن سجل الطالب الحالي اعتماداً على حقل isMe من الباك
  const myEntry = entries.find((student) => student.isMe) || null;

  const handleSemesterChange = (e) => {
    setSelectedSemesterId(e.target.value);
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="student" />

      <main className="main-content-area">
        <div className="honor-board-container">

          {/* الترويسة الرسمية على غرار لوحة الجامعة */}
          <div className="official-honor-header">
            <div className="uni-emblem">🎓</div>
            <h2>جامعة الحسين بن طلال - عمادة كلية تكنولوجيا المعلومات</h2>
            <h1>
              {activeSemester
                ? `لوحة شرف الكلية لـ ${activeSemester.label}`
                : 'لوحة شرف كلية تكنولوجيا المعلومات'}
            </h1>
            <span className="criteria-note">
              شروط الإدراج: تسجيل (15) ساعة معتمدة فأكثر وتحقيق معدل فصلي (84%) فأعلى
            </span>
          </div>

          {/* شريط التنقل بين الفصول المنشورة (يظهر عند توفر فصول) */}
          {semesters.length > 0 && (
            <div
              className="student-card honor-table-card"
              style={{ marginBottom: '16px', paddingBottom: '14px' }}
            >
              <div className="honor-toolbar" style={{ marginBottom: 0 }}>
                <div className="major-filter-group">
                  <label htmlFor="honor-archive-select">
                    🗂️ أرشيف لوحة الشرف:
                  </label>
                  <select
                    id="honor-archive-select"
                    value={
                      selectedSemesterId ||
                      (activeSemesterId !== null ? String(activeSemesterId) : '')
                    }
                    onChange={handleSemesterChange}
                    disabled={loading}
                  >
                    {semesters.map((item) => (
                      <option key={item.id} value={String(item.id)}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="legend-highlight-hint">
                  <span className="highlight-dot"></span>
                  <span>الصف المميز يمثل موقعك في اللوحة</span>
                </div>
              </div>
            </div>
          )}

          {/* حالات التحميل / الخطأ / عدم وجود لوحات منشورة / عرض الجدول */}
          {loading ? (
            <div className="student-card honor-pending-box">
              <div className="pending-emblem">⏳</div>
              <h3>جاري تحميل لوحة الشرف...</h3>
            </div>
          ) : error ? (
            <div className="student-card honor-pending-box">
              <div className="pending-emblem">⚠️</div>
              <p style={{ marginBottom: '16px' }}>{error}</p>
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
          ) : semesters.length === 0 ? (
            <div className="student-card honor-pending-box">
              <div className="pending-emblem">⏳</div>
              <h3>لا توجد لوحة شرف منشورة حالياً</h3>
              <p>
                سيتم عرض قائمة الطلبة المتفوقين وترتيبهم فور اعتمادها ونشرها رسمياً من عمادة الكلية.
              </p>
            </div>
          ) : (
            <>
              {/* رسالة تهنئة مخصصة إذا كان الطالب موجوداً في لوحة هذا الفصل */}
              {myEntry && (
                <div className="my-honor-alert-banner">
                  <span className="celebrate-icon">🌟</span>
                  <div>
                    <strong>
                      مبارك يا {myEntry.name}! اسمك مدرج في لوحة شرف{' '}
                      {activeSemester?.label || 'الكلية'}
                    </strong>
                    <p>
                      ترتيبك على مستوى الكلية في هذا الفصل هو المركز{' '}
                      <strong>(#{myEntry.rank})</strong> بمعدل فصلي{' '}
                      <strong>{Number(myEntry.semesterGpa).toFixed(2)}%</strong>.
                    </p>
                  </div>
                </div>
              )}

              {/* بطاقة الجدول الرسمي */}
              <div className="student-card honor-table-card">
                <div className="table-responsive-wrapper">
                  <table className="official-honor-table">
                    <thead>
                      <tr>
                        <th className="col-rank">ت</th>
                        <th>الرقم الجامعي</th>
                        <th>الاسم</th>
                        <th>التخصص</th>
                        <th>المعدل الفصلي</th>
                        <th>عدد الساعات المسجلة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.length > 0 ? (
                        entries.map((student) => (
                          <tr
                            key={student.universityId}
                            className={student.isMe ? 'highlighted-student-row' : ''}
                          >
                            <td className="rank-cell">
                              {student.rank === 1
                                ? '🥇 1'
                                : student.rank === 2
                                ? '🥈 2'
                                : student.rank === 3
                                ? '🥉 3'
                                : student.rank}
                            </td>
                            <td className="id-cell">{student.universityId}</td>
                            <td className="name-cell">
                              <strong>{student.name}</strong>
                              {student.isMe && <span className="me-badge">أنت ⭐</span>}
                            </td>
                            <td>{student.major}</td>
                            <td className="gpa-cell">
                              {Number(student.semesterGpa).toFixed(2)}
                            </td>
                            <td className="hours-cell">{student.semesterHours}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan="6"
                            style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}
                          >
                            لا توجد بيانات مسجلة لهذا الفصل.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

        </div>
      </main>
    </div>
  );
}