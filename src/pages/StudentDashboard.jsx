import React, { useMemo, useState } from 'react';
import Sidebar from '../components/Sidebar';
import { useApi } from '../hooks/useApi';
import './StudentDashboard.css';

const TERM_LABELS = {
  FIRST: 'الفصل الأول',
  SECOND: 'الفصل الثاني',
  SUMMER: 'الفصل الصيفي',
};

const EXAM_TYPE_LABELS = {
  FIRST: 'الأول',
  SECOND: 'الثاني',
  MID: 'منتصف الفصل',
  MIDTERM: 'منتصف الفصل',
  FINAL: 'نهائي',
};

// دالة تحديد التقدير حسب المعدل المئوي
const getGpaRating = (gpa, completedHours) => {
  const score = Number(gpa);
  if (Number.isNaN(score) || (score <= 0 && !completedHours)) return 'غير محتسب';
  if (score >= 84) return 'امتياز';
  if (score >= 76) return 'جيد جداً';
  if (score >= 68) return 'جيد';
  if (score >= 50) return 'مقبول';
  return 'ضعيف';
};

// دالة تنسيق عرض علامة المادة (رقمية أو ناجح/راسب)
const formatCourseGrade = (course) => {
  if (course.grade !== null && course.grade !== undefined) {
    return Number(course.grade);
  }
  if (course.status === 'PASSED') return 'ناجح';
  if (course.status === 'FAILED') return 'راسب';
  return 'غير مرصود';
};

// دالة تحديد لون شارة العلامة في السجل الأكاديمي
const getGradeColorClass = (course) => {
  if (course.grade === null || course.grade === undefined) {
    if (course.status === 'PASSED') return 'grade-pass';
    if (course.status === 'FAILED') return 'grade-fail';
    return 'grade-current';
  }

  const score = Number(course.grade);
  if (Number.isNaN(score)) return 'grade-pass';
  if (score >= 84) return 'grade-excellent'; // امتياز (84 - 100)
  if (score >= 76) return 'grade-vgood';     // جيد جداً (76 - 83)
  if (score >= 68) return 'grade-good';      // جيد (68 - 75)
  if (score >= 50) return 'grade-pass';      // مقبول (50 - 67)
  return 'grade-fail';                       // راسب (أقل من 50)
};

export default function StudentDashboard() {
  const { data, loading, error, reload } = useApi('/student/homepage');
  const [selectedYear, setSelectedYear] = useState('');

  // 1. تجهيز نقاط خط اتجاه المعدل الفصلي (استبعاد الفصول التي ليس لها معدل رقمي)
  const gpaTrend = useMemo(() => {
    const list = Array.isArray(data?.gpaBySemester) ? data.gpaBySemester : [];
    return list
      .filter((item) => item.gpa !== null && item.gpa !== undefined && !Number.isNaN(Number(item.gpa)))
      .map((item) => ({
        key: item.semesterId,
        year: item.academicYear,
        term: TERM_LABELS[item.term] || item.term,
        gpa: Number(item.gpa),
      }));
  }, [data]);

  // 2. تجميع السجل الأكاديمي حسب العام الدراسي
  const academicYearsData = useMemo(() => {
    const grouped = {};
    const list = Array.isArray(data?.semesters) ? data.semesters : [];
    for (const sem of list) {
      const year = sem.academicYear;
      if (!grouped[year]) grouped[year] = [];
      const courses = Array.isArray(sem.courses) ? sem.courses : [];
      const hours = courses.reduce((sum, c) => sum + (Number(c.creditHours) || 0), 0);

      grouped[year].push({
        semesterId: sem.semesterId,
        term: TERM_LABELS[sem.term] || sem.term,
        gpa: sem.gpa,
        hours,
        courses,
      });
    }
    return grouped;
  }, [data]);

  const yearKeys = Object.keys(academicYearsData);
  const activeYear =
    selectedYear && academicYearsData[selectedYear]
      ? selectedYear
      : yearKeys[yearKeys.length - 1] || '';

  const student = data?.student || null;
  const exams = Array.isArray(data?.exams) ? data.exams : [];

  // حسابات الخطة الأكاديمية
  const totalPlanHours = Number(student?.requiredHours) || 0;
  const completedHours = Number(student?.completedHours) || 0;
  const remainingHours = Math.max(0, totalPlanHours - completedHours);
  const progressPercentage =
    totalPlanHours > 0 ? Math.min(100, Math.round((completedHours / totalPlanHours) * 100)) : 0;
  const cumulativeGpa = Number(student?.gpa ?? 0);
  const currentSemesterHours = Number(student?.currentSemesterHours) || 0;

  // حساب إحداثيات المنحنى من اليمين (600) إلى اليسار (0) على مقياس 50 إلى 100
  const chartPoints = gpaTrend.map((item, idx) => {
    const x =
      gpaTrend.length > 1
        ? Math.round(600 - (idx * 600) / (gpaTrend.length - 1))
        : 300;
    const clampedGpa = Math.min(100, Math.max(50, item.gpa));
    const y = Math.round(160 - ((clampedGpa - 50) / 50) * 150);
    return { x, y };
  });

  const linePathD = chartPoints
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');

  const areaPolygonPoints = [
    '600,160',
    ...chartPoints.map((pt) => `${pt.x},${pt.y}`),
    '0,160',
  ].join(' ');

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="student" />

      <main className="main-content-area">
        <div className="student-dashboard-container">

          {loading ? (
            <div className="student-card" style={{ textAlign: 'center', padding: '40px' }}>
              <p>جاري تحميل بيانات لوحة الطالب...</p>
            </div>
          ) : error ? (
            <div className="student-card" style={{ textAlign: 'center', padding: '40px' }}>
              <p style={{ marginBottom: '14px', color: '#b91c1c', fontWeight: 600 }}>{error}</p>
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
          ) : !student ? (
            <div className="student-card" style={{ textAlign: 'center', padding: '40px' }}>
              <p>تعذّر تحميل بيانات الطالب.</p>
            </div>
          ) : (
            <>
              {/* الترويسة الرئيسية */}
              <div className="welcome-banner-student">
                <div>
                  <h2>مرحباً بك، {student.name} 👋</h2>
                  <div className="student-badges-column">
                    <span className="student-info-badge">التخصص: {student.major}</span>
                    <span className="student-info-badge">الرقم الجامعي: {student.universityId}</span>
                  </div>
                </div>
              </div>

              {/* 1. الكروت الإحصائية الـ 4 */}
              <div className="stats-cards-grid-4">
                <div className="stat-card-item">
                  <div className="stat-card-info">
                    <span className="stat-card-title">المعدل التراكمي</span>
                    <strong className="stat-card-main-val">
                      <bdi dir="ltr">{cumulativeGpa.toFixed(2)} / 100</bdi>
                    </strong>
                    <span className="stat-card-sub-tag text-teal">
                      تقدير: {getGpaRating(cumulativeGpa, completedHours)}
                    </span>
                  </div>
                  <div className="stat-card-icon-box bg-purple-light">🎓</div>
                </div>

                <div className="stat-card-item">
                  <div className="stat-card-info">
                    <span className="stat-card-title">الترتيب على الدفعة</span>
                    <strong className="stat-card-main-val text-green">
                      {student.batchRank !== null && student.batchRank !== undefined
                        ? student.batchRank
                        : '-'}
                    </strong>
                  </div>
                  <div className="stat-card-icon-box bg-green-light">🏅</div>
                </div>

                <div className="stat-card-item">
                  <div className="stat-card-info">
                    <span className="stat-card-title">الساعات المقطوعة</span>
                    <strong className="stat-card-main-val">
                      {completedHours} / {totalPlanHours} ساعة
                    </strong>
                    <span className="stat-card-sub-tag text-muted">
                      متبقي {remainingHours} ساعة للتخرج
                    </span>
                  </div>
                  <div className="stat-card-icon-box bg-teal-light">⏱️</div>
                </div>

                <div className="stat-card-item highlighted-border">
                  <div className="stat-card-info">
                    <span className="stat-card-title">ساعات الفصل الحالي</span>
                    <strong className="stat-card-main-val">{currentSemesterHours} ساعة</strong>
                  </div>
                  <div className="stat-card-icon-box bg-orange-light">📚</div>
                </div>
              </div>

              {/* 2. كارت التقدم في الخطة الدراسية */}
              <div className="student-card plan-progress-card">
                <div className="plan-progress-header-between">
                  <div className="plan-title-wrapper">
                    <h3 className="plan-progress-title">التقدم في الخطة الدراسية</h3>
                  </div>

                  <div className="percent-badge-box">
                    <span>{progressPercentage}%</span>
                  </div>
                </div>

                <div className="plan-progress-bar-track">
                  <div
                    className="plan-progress-bar-fill"
                    style={{ width: `${progressPercentage}%` }}
                  ></div>
                </div>
              </div>

              {/* 3. كارت اتجاه المعدل الفصلي الخطي */}
              <div className="student-card full-width-chart-card">
                <div className="line-chart-header">
                  <h3 className="line-chart-title">اتجاه المعدل الفصلي</h3>
                </div>

                {gpaTrend.length === 0 ? (
                  <div className="no-term-courses" style={{ padding: '24px 0', textAlign: 'center' }}>
                    لا توجد فصول مكتملة بمعدل رقمي لعرض الرسم البياني بعد.
                  </div>
                ) : gpaTrend.length === 1 ? (
                  <div className="no-term-courses" style={{ padding: '24px 0', textAlign: 'center' }}>
                    معدل فصل واحد متاح حالياً:{' '}
                    <strong>
                      {gpaTrend[0].year} ({gpaTrend[0].term}) — {gpaTrend[0].gpa.toFixed(2)}
                    </strong>
                  </div>
                ) : (
                  <div className="area-chart-container">
                    <div className="svg-chart-wrapper">
                      <svg viewBox="0 0 600 160" preserveAspectRatio="none" className="line-chart-svg">
                        <defs>
                          <linearGradient id="blueGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.01" />
                          </linearGradient>
                        </defs>
                        <polygon points={areaPolygonPoints} fill="url(#blueGradient)" />
                        <path
                          d={linePathD}
                          fill="none"
                          stroke="#2563eb"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>

                      <div className="x-axis-labels">
                        {gpaTrend.map((item) => (
                          <div key={item.key} className="x-axis-tick">
                            <strong className="x-year-label">{item.year}</strong>
                            <span className="x-term-label">{item.term}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="y-axis-labels-column">
                      <span>100</span>
                      <span>90</span>
                      <span>80</span>
                      <span>70</span>
                      <span>60</span>
                      <span>50</span>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. كارت جدول الامتحانات */}
              <div className="student-card full-width-exams-card">
                <div className="card-header-styled">
                  <h3>📅 جدول الامتحانات القادمة</h3>
                  <span className="badge-navy">{exams.length} امتحانات منشورة</span>
                </div>

                {exams.length === 0 ? (
                  <div className="no-term-courses" style={{ padding: '20px 0', textAlign: 'center' }}>
                    لا توجد امتحانات منشورة للفصل الحالي.
                  </div>
                ) : (
                  <div className="exams-grid-3">
                    {exams.map((exam, idx) => (
                      <div
                        key={`${exam.code}-${exam.section}-${exam.type}-${exam.date}-${idx}`}
                        className="exam-card-item-styled"
                      >
                        <div className="exam-header-top">
                          <strong>
                            {exam.name} ({exam.code} - شعبة {exam.section})
                          </strong>
                        </div>
                        <div className="exam-details-rows">
                          <span>
                            📝 النوع:{' '}
                            <strong>{EXAM_TYPE_LABELS[exam.type] || exam.type}</strong>
                          </span>
                          <span>
                            🗓️ التاريخ: <strong>{exam.date}</strong>
                          </span>
                          <span>
                            ⏰ الوقت:{' '}
                            <strong>
                              <bdi dir="ltr">
                                {exam.startTime} - {exam.endTime}
                              </bdi>
                            </strong>
                          </span>
                          <span>
                            🏛️ القاعة: <strong>{exam.room || 'غير محدد'}</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 5. السجل الأكاديمي الشامل */}
              <div className="student-card academic-history-section">
                <div className="card-header-styled flex-between">
                  <div>
                    <h3>🎓 السجل الأكاديمي وعلامات الفصول السابقة</h3>
                    <p className="card-subtitle">
                      استعراض المواد والعلامات مقسمة حسب كل عام دراسي وفصوله
                    </p>
                  </div>

                  {yearKeys.length > 0 && (
                    <div className="year-tabs-selector">
                      {yearKeys.map((year) => (
                        <button
                          key={year}
                          type="button"
                          onClick={() => setSelectedYear(year)}
                          className={`year-tab-btn ${activeYear === year ? 'active' : ''}`}
                        >
                          العام الدراسي {year}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {yearKeys.length === 0 ? (
                  <div className="no-term-courses" style={{ padding: '24px 0', textAlign: 'center' }}>
                    لا توجد فصول منتهية مسجلة في السجل الأكاديمي بعد.
                  </div>
                ) : (
                  <div className="terms-grid-3">
                    {(academicYearsData[activeYear] || []).map((termData) => (
                      <div key={termData.semesterId} className="term-box-card">
                        <div className="term-box-header">
                          <h4>{termData.term}</h4>
                          <span className="term-gpa-badge">
                            {termData.gpa !== null && termData.gpa !== undefined
                              ? `المعدل: ${Number(termData.gpa).toFixed(2)}`
                              : 'غير محتسب'}
                          </span>
                        </div>

                        <div className="term-courses-list">
                          {termData.courses.length > 0 ? (
                            termData.courses.map((course, cIdx) => (
                              <div key={`${course.code}-${cIdx}`} className="course-row-item">
                                <div>
                                  <span className="course-code">{course.code}</span>
                                  <strong className="course-title-name">{course.name}</strong>
                                </div>
                                <span className={`grade-tag ${getGradeColorClass(course)}`}>
                                  {formatCourseGrade(course)}
                                </span>
                              </div>
                            ))
                          ) : (
                            <div className="no-term-courses">لا يوجد تسجيل مواد لهذا الفصل</div>
                          )}
                        </div>

                        {termData.hours > 0 && (
                          <div className="term-box-footer">
                            <span>إجمالي الساعات: {termData.hours} ساعة</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

        </div>
      </main>
    </div>
  );
}