import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';
import './DoctorDashboard.css';

function getApiErrorMessage(err, fallback) {
  return (
    err?.message ||
    err?.data?.message ||
    err?.response?.data?.message ||
    fallback
  );
}

export default function DoctorDashboard() {
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [semesterLabel, setSemesterLabel] = useState('');

  const [courseSearch, setCourseSearch] = useState('');
  const [showOnlySelected, setShowOnlySelected] = useState(false);

  // 'available' | 'unavailable'
  const [availabilityStatus, setAvailabilityStatus] = useState('available');
  const isUnavailable = availabilityStatus !== 'available';

  const [wantsOvertime, setWantsOvertime] = useState(false);
  const [availableCollegeCourses, setAvailableCollegeCourses] = useState([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  const fetchProfile = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    setErrorBanner('');

    try {
      const { data } = await api.get('/instructor/profile');
      const courses = Array.isArray(data?.courses) ? data.courses : [];

      setDoctorProfile(data?.instructor || null);
      setSemesterLabel(data?.semester?.label || '');
      setAvailabilityStatus(
        data?.settings?.isAvailable === false ? 'unavailable' : 'available'
      );
      setWantsOvertime(Boolean(data?.settings?.acceptsExtraLoad));
      setAvailableCollegeCourses(
        courses.map((c) => ({
          id: c.courseId,
          code: c.code,
          name: c.name,
          hours: c.hours,
        }))
      );
      setSelectedCourseIds(
        courses.filter((c) => c.selected).map((c) => c.courseId)
      );
    } catch (err) {
      setLoadError(
        getApiErrorMessage(err, 'تعذّر تحميل بيانات الملف التدريسي.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const baseLoad = doctorProfile?.baseLoad ?? 15;

  const selectedSet = useMemo(
    () => new Set(selectedCourseIds),
    [selectedCourseIds]
  );

  const handleStatusChange = (newStatus) => {
    setSaveMessage('');
    setErrorBanner('');
    setAvailabilityStatus(newStatus);
  };

  const toggleCourseSelection = (courseId) => {
    if (isUnavailable || isSaving) return;
    setSaveMessage('');
    setErrorBanner('');

    setSelectedCourseIds((prev) =>
      prev.includes(courseId)
        ? prev.filter((id) => id !== courseId)
        : [...prev, courseId]
    );
  };

  const handleSaveDoctorSettings = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    if (!isUnavailable && selectedCourseIds.length === 0) return;

    setIsSaving(true);
    setSaveMessage('');
    setErrorBanner('');

    const payload = {
      isAvailable: !isUnavailable,
      acceptsExtraLoad: isUnavailable ? false : Boolean(wantsOvertime),
      courseIds: isUnavailable ? [] : selectedCourseIds,
    };

    try {
      const { data } = await api.put('/instructor/profile', payload);
      if (isUnavailable) {
        setWantsOvertime(false);
        setSelectedCourseIds([]);
      }
      setSaveMessage(
        data?.message ||
          (isUnavailable
            ? 'تم تثبيت حالتك كغير متاح بنجاح!'
            : 'تم حفظ حالة الدوام وقائمة المواد التدريسية بنجاح!')
      );
    } catch (err) {
      setErrorBanner(
        getApiErrorMessage(err, 'تعذّر حفظ الإعدادات، حاول مرة أخرى.')
      );
    } finally {
      setIsSaving(false);
    }
  };

  const getStatusText = () =>
    isUnavailable ? 'غير متاح (تفرغ علمي / إجازة)' : 'متاح للتدريس';

  const filteredCollegeCourses = useMemo(() => {
    const term = courseSearch.trim().toLowerCase();
    return availableCollegeCourses.filter((course) => {
      const matchesSearch =
        !term ||
        course.name.toLowerCase().includes(term) ||
        String(course.code).toLowerCase().includes(term);

      const matchesFilter = !showOnlySelected || selectedSet.has(course.id);
      return matchesSearch && matchesFilter;
    });
  }, [availableCollegeCourses, courseSearch, showOnlySelected, selectedSet]);

  return (
    <div className="dashboard-layout" dir="rtl">
      <Sidebar userRole="doctor" />

      <main className="main-content-area" dir="rtl">
        <div className="doctor-dashboard-container">
          {/* الترويسة */}
          <div className="admin-header-row">
            <div>
              <h1 className="admin-page-title">👨‍🏫 بوابة عضو هيئة التدريس</h1>
              <p className="admin-page-subtitle">
                {semesterLabel
                  ? `تحديد حالة التفرغ الأكاديمي والمواد التي يمكنك تدريسها لـ ${semesterLabel}`
                  : 'تحديد حالة التفرغ الأكاديمي والمواد التي يمكنك تدريسها لنظام الجدولة الذكي (AI)'}
              </p>
            </div>

            {!isLoading && !loadError && (
              isUnavailable ? (
                <div className="load-indicator-pill unavailable">
                  الحالة: <strong>{getStatusText()} (0 ساعات تدريسية)</strong>
                </div>
              ) : (
                <div className="load-indicator-pill">
                  المواد المختارة للتدريس: <strong>{selectedCourseIds.length}</strong> مادة
                </div>
              )
            )}
          </div>

          {saveMessage && (
            <div className="doctor-save-banner" role="status">
              ✅ {saveMessage}
            </div>
          )}

          {errorBanner && (
            <div className="doctor-save-banner" role="alert" style={{ background: '#fef2f2', color: '#b91c1c', borderColor: '#fecaca' }}>
              {errorBanner}
            </div>
          )}

          {isLoading ? (
            <div className="admin-card" aria-busy="true">
              <p className="card-subtitle-desc">جاري تحميل بيانات الملف التدريسي...</p>
            </div>
          ) : loadError ? (
            <div className="admin-card" role="alert" style={{ textAlign: 'center', padding: '28px 20px' }}>
              <p style={{ color: '#b91c1c', fontWeight: 700, marginBottom: '14px' }}>
                {loadError}
              </p>
              <button
                type="button"
                className="btn-save-doc-prefs"
                onClick={fetchProfile}
              >
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveDoctorSettings}>
              {/* الكرت 1: المعلومات الأكاديمية + حالة التفرغ */}
              <div className="admin-card" style={{ marginBottom: '20px' }}>
                <div className="card-header-styled" style={{ marginBottom: '12px' }}>
                  <h3 className="admin-card-title" style={{ margin: 0 }}>
                    🪪 المعلومات الأكاديمية وحالة الدوام
                  </h3>
                  <span className="readonly-badge">🔒 بيانات معتمدة</span>
                </div>

                <div className="doc-form-grid">
                  <div className="doc-field">
                    <label>الاسم الكامل</label>
                    <div className="readonly-field-box">{doctorProfile?.name || '—'}</div>
                  </div>

                  <div className="doc-field">
                    <label>القسم الأكاديمي</label>
                    <div className="readonly-field-box">{doctorProfile?.department || '—'}</div>
                  </div>

                  <div className="doc-field">
                    <label>الرتبة الأكاديمية</label>
                    <div className="readonly-field-box">
                      {doctorProfile?.academicRankLabel || doctorProfile?.academicRank || '—'}
                    </div>
                  </div>

                  <div className="doc-field">
                    <label>النصاب الأساسي (حسب الرتبة)</label>
                    <div className="readonly-field-box highlight-load">
                      {isUnavailable ? '0 ساعات (معفى)' : `${baseLoad} ساعة معتمدة`}
                    </div>
                  </div>

                  {/* اختيار حالة الدوام */}
                  <div className="doc-field full-span">
                    <label>حالة عضو هيئة التدريس للفصل القادم:</label>
                    <div className="availability-options-grid two-options">
                      <button
                        type="button"
                        className={`avail-btn ${!isUnavailable ? 'active-available' : ''}`}
                        onClick={() => handleStatusChange('available')}
                        disabled={isSaving}
                      >
                        <span>✅</span>
                        <strong>متاح للتدريس</strong>
                      </button>

                      <button
                        type="button"
                        className={`avail-btn ${isUnavailable ? 'active-unavailable' : ''}`}
                        onClick={() => handleStatusChange('unavailable')}
                        disabled={isSaving}
                      >
                        <span>🚫</span>
                        <strong>غير متاح (تفرغ علمي / إجازة)</strong>
                      </button>
                    </div>
                  </div>

                  {isUnavailable && (
                    <div className="doc-field full-span">
                      <div className="unavailable-lock-banner">
                        🔒 تم قفل إعدادات العمل الإضافي والمواد تلقائياً لأن حالتك محددة كـ{' '}
                        <strong>({getStatusText()})</strong>. اضغط على زر الحفظ بالأسفل لاعتماد الحالة.
                      </div>
                    </div>
                  )}

                  {/* خيار الرغبة بالعمل الإضافي */}
                  <div className={`doc-field full-span ${isUnavailable ? 'locked-section' : ''}`}>
                    <label>الرغبة بتدريس ساعات عمل إضافي:</label>
                    <div className="overtime-control-box">
                      <label className="overtime-checkbox-label">
                        <input
                          type="checkbox"
                          checked={wantsOvertime}
                          disabled={isUnavailable || isSaving}
                          onChange={(e) => {
                            setSaveMessage('');
                            setErrorBanner('');
                            setWantsOvertime(e.target.checked);
                          }}
                        />
                        <span>أرغب بتدريس ساعات عمل إضافي فوق نصابي الأساسي</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* الكرت 2: تحديد المواد التي يمكن للدكتور تدريسها */}
              <div className={`admin-card doc-courses-card ${isUnavailable ? 'locked-section' : ''}`}>
                <div className="card-header-styled">
                  <div>
                    <h3 className="admin-card-title">
                      📚 تحديد المواد التي يمكنك تدريسها للفصل القادم
                    </h3>
                    <p className="card-subtitle-desc">
                      انقر لتحديد جميع المواد التي يمكنك تدريسها (الاختيار مفتوح بدون حد أقصى لعدد المواد):
                    </p>
                  </div>

                  <div className="doc-courses-toolbar">
                    <div className="doc-search-wrapper">
                      <input
                        type="text"
                        className="doc-course-search-input"
                        placeholder="🔍 ابحث باسم المادة أو رمزها..."
                        value={courseSearch}
                        disabled={isUnavailable || isSaving}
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
                      disabled={isUnavailable || isSaving}
                      onClick={() => setShowOnlySelected(!showOnlySelected)}
                    >
                      {showOnlySelected
                        ? '📋 عرض الكل'
                        : `✅ المختارة (${selectedCourseIds.length})`}
                    </button>
                  </div>
                </div>

                {filteredCollegeCourses.length === 0 ? (
                  <div className="doc-no-courses-msg">
                    {courseSearch
                      ? `🔍 لا توجد مواد مطابقة لبحثك "${courseSearch}".`
                      : 'لا توجد مواد متاحة للعرض.'}
                  </div>
                ) : (
                  <div className="courses-picker-grid">
                    {filteredCollegeCourses.map((course) => {
                      const isSelected = !isUnavailable && selectedSet.has(course.id);

                      return (
                        <div
                          key={course.id}
                          className={`doc-course-item ${isSelected ? 'selected' : ''}`}
                          onClick={() => toggleCourseSelection(course.id)}
                          title={
                            isSelected
                              ? 'انقر لإلغاء اختيار المادة'
                              : 'انقر لاختيار المادة'
                          }
                        >
                          <div className="doc-course-top">
                            <span className="doc-course-code">{course.code}</span>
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
                  disabled={isSaving || (!isUnavailable && selectedCourseIds.length === 0)}
                >
                  {isSaving
                    ? 'جاري الحفظ...'
                    : isUnavailable
                    ? `💾 اعتماد حالة (${getStatusText()}) وإبلاغ الإدارة`
                    : '💾 حفظ واعتماد البيانات والمواد التدريسية'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}