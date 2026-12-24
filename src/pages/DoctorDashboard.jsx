import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import './DoctorDashboard.css';

// جدول النصاب الأساسي المعتمد حسب الرتبة الأكاديمية
const RANK_BASE_LOAD = {
  'أستاذ دكتور': 9,
  'أستاذ مشارك': 12,
  'أستاذ مساعد': 12,
  'مدرّس': 15,
};

export default function DoctorDashboard() {
  // 1. بيانات الدكتور الثابتة (تُجلب تلقائياً من حساب تسجيل الدخول)
  const doctorProfile = {
    name: 'د. إبراهيم الجازي',
    employeeId: 'FAC-2041',
    department: 'علم الحاسوب',
    rank: 'أستاذ مشارك',
  };

  const [courseSearch, setCourseSearch] = useState('');
  const [showOnlySelected, setShowOnlySelected] = useState(false);
  const baseLoad = RANK_BASE_LOAD[doctorProfile.rank] || 15;

  // 2. حالة توفر عضو هيئة التدريس ('available' | 'unavailable')
  const [availabilityStatus, setAvailabilityStatus] = useState('available');
  const isUnavailable = availabilityStatus !== 'available';

  // 3. الرغبة بالعمل الإضافي عند التوفر للتدريس
  const [wantsOvertime, setWantsOvertime] = useState(false);

  // 4. قائمة مواد الكلية المتاحة
  const availableCollegeCourses = [
    { id: '0612112', name: 'لغة برمجة (1)', hours: 3 },
    { id: '0612214', name: 'البرمجة الشيئية (1)', hours: 3 },
    { id: '0612222', name: 'تراكيب البيانات', hours: 3 },
    { id: '0612321', name: 'خوارزميات الحاسوب', hours: 3 },
    { id: '0613341', name: 'برمجة الإنترنت', hours: 3 },
    { id: '0612342', name: 'الذكاء الاصطناعي', hours: 3 },
    { id: '0613313', name: 'نظم قواعد البيانات', hours: 3 },
    { id: '0612332', name: 'مقدمة في شبكات الحاسوب', hours: 3 },
    { id: '0612331', name: 'نظم تشغيل الحاسوب', hours: 3 },
    { id: '0614204', name: 'مقدمة في هندسة البرمجيات', hours: 3 },
  ];

  // المواد التي يمكن للدكتور تدريسها (اختيار مفتوح بدون تحديد عدد شعب)
  const [selectedCourses, setSelectedCourses] = useState([
    { id: '0612214', name: 'البرمجة الشيئية (1)', hours: 3 },
    { id: '0613341', name: 'برمجة الإنترنت', hours: 3 },
  ]);

  const [isSaved, setIsSaved] = useState(false);

  // تغيير حالة التوفر
  const handleStatusChange = (newStatus) => {
    setIsSaved(false);
    setAvailabilityStatus(newStatus);
  };

  // إضافة أو إزالة مادة (الاختيار مفتوح لجميع المواد)
  const toggleCourseSelection = (course) => {
    if (isUnavailable) return;
    setIsSaved(false);

    const exists = selectedCourses.some((c) => c.id === course.id);
    if (exists) {
      setSelectedCourses(selectedCourses.filter((c) => c.id !== course.id));
    } else {
      setSelectedCourses([...selectedCourses, course]);
    }
  };

  // حفظ البيانات وإرسالها لقاعدة البيانات / محرك الجدولة الذكي
  const handleSaveDoctorSettings = (e) => {
    e.preventDefault();
    if (!isUnavailable && selectedCourses.length === 0) return;

    const payload = {
      doctorProfile,
      availabilityStatus,
      baseLoad: isUnavailable ? 0 : baseLoad,
      wantsOvertime: isUnavailable ? false : wantsOvertime,
      selectedCourses: isUnavailable ? [] : selectedCourses,
      selectedCoursesCount: isUnavailable ? 0 : selectedCourses.length,
      updatedAt: new Date().toLocaleString('ar-JO'),
    };
    localStorage.setItem('masar_doctor_submission', JSON.stringify(payload));
    setIsSaved(true);
  };

  const getStatusText = () =>
    isUnavailable ? 'غير متاح (تفرغ علمي / إجازة)' : 'متاح للتدريس';

  const filteredCollegeCourses = availableCollegeCourses.filter((course) => {
    const term = courseSearch.trim().toLowerCase();
    const matchesSearch =
      course.name.toLowerCase().includes(term) ||
      course.id.toLowerCase().includes(term);

    const isSelected = selectedCourses.some((c) => c.id === course.id);
    const matchesFilter = !showOnlySelected || isSelected;

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="doctor" />

      <main className="main-content-area">
        <div className="doctor-dashboard-container">

          {/* الترويسة */}
          <div className="admin-header-row">
            <div>
              <h1 className="admin-page-title">👨‍🏫 بوابة عضو هيئة التدريس</h1>
              <p className="admin-page-subtitle">
                تحديد حالة التفرغ الأكاديمي والمواد التي يمكنك تدريسها لنظام الجدولة الذكي (AI)
              </p>
            </div>

            {isUnavailable ? (
              <div className="load-indicator-pill unavailable">
                الحالة: <strong>{getStatusText()} (0 ساعات تدريسية)</strong>
              </div>
            ) : (
              <div className="load-indicator-pill">
                المواد المختارة للتدريس: <strong>{selectedCourses.length}</strong> مادة
              </div>
            )}
          </div>

          {isSaved && (
            <div className="doctor-save-banner">
              {isUnavailable
                ? `✅ تم تثبيت حالتك كـ (${getStatusText()}) بنجاح! لن يتم إسناد أي مواد أو شعب لك في جدول الفصل القادم.`
                : '✅ تم حفظ حالة الدوام وقائمة المواد التي يمكنك تدريسها بنجاح! سيتم اعتمادها تلقائياً عند توليد جريدة المواد بالذكاء الاصطناعي.'}
            </div>
          )}

          <form onSubmit={handleSaveDoctorSettings}>
            {/* الكرت 1: المعلومات الأكاديمية + حالة التفرغ */}
            <div className="admin-card" style={{ marginBottom: '20px' }}>
              <div className="card-header-styled" style={{ marginBottom: '12px' }}>
                <h3 className="admin-card-title" style={{ margin: 0 }}>🪪 المعلومات الأكاديمية وحالة الدوام</h3>
                <span className="readonly-badge">🔒 بيانات معتمدة</span>
              </div>

              <div className="doc-form-grid">
                <div className="doc-field">
                  <label>الاسم الكامل</label>
                  <div className="readonly-field-box">{doctorProfile.name}</div>
                </div>

                <div className="doc-field">
                  <label>القسم الأكاديمي</label>
                  <div className="readonly-field-box">{doctorProfile.department}</div>
                </div>

                <div className="doc-field">
                  <label>الرتبة الأكاديمية</label>
                  <div className="readonly-field-box">{doctorProfile.rank}</div>
                </div>

                <div className="doc-field">
                  <label>النصاب الأساسي (حسب الرتبة)</label>
                  <div className="readonly-field-box highlight-load">
                    {isUnavailable ? '0 ساعات (معفى)' : `${baseLoad} ساعة معتمدة`}
                  </div>
                </div>

                {/* اختيار حالة الدوام: خياران فقط (متاح / غير متاح) */}
                <div className="doc-field full-span">
                  <label>حالة عضو هيئة التدريس للفصل القادم:</label>
                  <div className="availability-options-grid two-options">
                    <button
                      type="button"
                      className={`avail-btn ${!isUnavailable ? 'active-available' : ''}`}
                      onClick={() => handleStatusChange('available')}
                    >
                      <span>✅</span>
                      <strong>متاح للتدريس</strong>
                    </button>

                    <button
                      type="button"
                      className={`avail-btn ${isUnavailable ? 'active-unavailable' : ''}`}
                      onClick={() => handleStatusChange('unavailable')}
                    >
                      <span>🚫</span>
                      <strong>غير متاح (تفرغ علمي / إجازة)</strong>
                    </button>
                  </div>
                </div>

                {isUnavailable && (
                  <div className="doc-field full-span">
                    <div className="unavailable-lock-banner">
                      🔒 تم قفل إعدادات العمل الإضافي والمواد تلقائياً لأن حالتك محددة كـ <strong>({getStatusText()})</strong>. اضغط على زر الحفظ بالأسفل لاعتماد الحالة.
                    </div>
                  </div>
                )}

                {/* خيار الرغبة بالعمل الإضافي (بدون تحديد عدد ساعات) */}
                <div className={`doc-field full-span ${isUnavailable ? 'locked-section' : ''}`}>
                  <label>الرغبة بتدريس ساعات عمل إضافي:</label>
                  <div className="overtime-control-box">
                    <label className="overtime-checkbox-label">
                      <input
                        type="checkbox"
                        checked={wantsOvertime}
                        disabled={isUnavailable}
                        onChange={(e) => {
                          setIsSaved(false);
                          setWantsOvertime(e.target.checked);
                        }}
                      />
                      <span>أرغب بتدريس ساعات عمل إضافي فوق نصابي الأساسي</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* الكرت 2: تحديد المواد التي يمكن للدكتور تدريسها (اختيار مفتوح + بحث) */}
            <div className={`admin-card doc-courses-card ${isUnavailable ? 'locked-section' : ''}`}>
              <div className="card-header-styled">
                <div>
                  <h3 className="admin-card-title">📚 تحديد المواد التي يمكنك تدريسها للفصل القادم</h3>
                  <p className="card-subtitle-desc">
                    انقر لتحديد جميع المواد التي يمكنك تدريسها (الاختيار مفتوح بدون حد أقصى لعدد المواد):
                  </p>
                </div>

                {/* شريط البحث وفلتر المختارة */}
                <div className="doc-courses-toolbar">
                  <div className="doc-search-wrapper">
                    <input
                      type="text"
                      className="doc-course-search-input"
                      placeholder="🔍 ابحث باسم المادة أو رمزها..."
                      value={courseSearch}
                      disabled={isUnavailable}
                      onChange={(e) => setCourseSearch(e.target.value)}
                    />
                    {courseSearch && (
                      <button
                        type="button"
                        className="doc-clear-search-btn"
                        onClick={() => setCourseSearch('')}
                        title="مسح البحث"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    className={`doc-filter-selected-btn ${showOnlySelected ? 'active' : ''}`}
                    disabled={isUnavailable}
                    onClick={() => setShowOnlySelected(!showOnlySelected)}
                  >
                    {showOnlySelected ? '📋 عرض الكل' : `✅ المختارة (${selectedCourses.length})`}
                  </button>
                </div>
              </div>

              {filteredCollegeCourses.length === 0 ? (
                <div className="doc-no-courses-msg">
                  🔍 لا توجد مواد مطابقة لبحثك "{courseSearch}".
                </div>
              ) : (
                <div className="courses-picker-grid">
                  {filteredCollegeCourses.map((course) => {
                    const isSelected = !isUnavailable && selectedCourses.some((c) => c.id === course.id);

                    return (
                      <div
                        key={course.id}
                        className={`doc-course-item ${isSelected ? 'selected' : ''}`}
                        onClick={() => toggleCourseSelection(course)}
                        title={isSelected ? 'انقر لإلغاء اختيار المادة' : 'انقر لاختيار المادة'}
                      >
                        <div className="doc-course-top">
                          <span className="doc-course-code">{course.id}</span>
                          <span className="doc-course-check">
                            {isSelected ? '✅' : '➕'}
                          </span>
                        </div>
                        <div className="doc-course-name">{course.name}</div>
                        <div className="doc-course-hours">{course.hours} ساعات معتمدة</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="doc-submit-row">
              <button
                type="submit"
                className="btn-save-doc-prefs"
                disabled={!isUnavailable && selectedCourses.length === 0}
              >
                {isUnavailable
                  ? `💾 اعتماد حالة (${getStatusText()}) وإبلاغ الإدارة`
                  : '💾 حفظ واعتماد البيانات والمواد التدريسية'}
              </button>
            </div>
          </form>

        </div>
      </main>
    </div>
  );
}