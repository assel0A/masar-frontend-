import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import './StudentSchedule.css';

const formatOptionBlockBadges = (option, limit) => {
  const badges = [];
  if (option.inDraft) badges.push('مضافة بالجدول');
  if (option.conflict) {
    badges.push(
      option.conflictWith ? `تتعارض مع ${option.conflictWith}` : 'تعارض زمني'
    );
  }
  if (option.exceedsLimit) {
    badges.push(
      limit !== null && limit !== undefined
        ? `تتجاوز الحد (${limit} س)`
        : 'تتجاوز حد الساعات'
    );
  }
  return badges;
};

export default function StudentSchedule() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi('/student/schedule');

  // حالات النوافذ المنبثقة للتعديل والإضافة
  const [editingCourse, setEditingCourse] = useState(null);
  const [editMode, setEditMode] = useState('byTime'); // 'byTime' -> mode=time | 'byCourse' -> mode=section
  const [showAddModal, setShowAddModal] = useState(false);
  const [addSearch, setAddSearch] = useState('');

  // حالة جلب الخيارات من /student/schedule/options
  const [optionsState, setOptionsState] = useState({
    loading: false,
    error: '',
    data: null,
  });
  const [optionsReloadKey, setOptionsReloadKey] = useState(0);

  // حالات الرسائل والعمليات (إضافة / استبدال / حذف / اعتماد)
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const [conflictError, setConflictError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // نوافذ التأكيد المخصصة
  const [approvedSummary, setApprovedSummary] = useState(null);
  const [courseToDelete, setCourseToDelete] = useState(null);

  // حالة بطاقة الساعات المكتبية (للجدول الحالي فقط)
  const [hoveredDoctor, setHoveredDoctor] = useState(null);

  // جلب خيارات الإضافة أو البدائل عند فتح إحدى النافذتين أو تبديل وضع التعديل
  useEffect(() => {
    const isOpen = showAddModal || Boolean(editingCourse);
    if (!isOpen) {
      setOptionsState({ loading: false, error: '', data: null });
      return undefined;
    }

    let cancelled = false;
    const modeParam = editMode === 'byCourse' ? 'section' : 'time';
    const url = editingCourse
      ? `/student/schedule/options?replace=${editingCourse.sectionId}&mode=${modeParam}`
      : '/student/schedule/options';

    setOptionsState({ loading: true, error: '', data: null });

    api
      .get(url)
      .then((res) => {
        if (cancelled) return;
        setOptionsState({ loading: false, error: '', data: res.data || null });
      })
      .catch((err) => {
        if (cancelled) return;
        setOptionsState({
          loading: false,
          error: err.message || 'تعذّر تحميل الشعب المتاحة.',
          data: null,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [showAddModal, editingCourse, editMode, optionsReloadKey]);

  const currentCourses = useMemo(
    () => (Array.isArray(data?.current?.courses) ? data.current.courses : []),
    [data]
  );
  const currentTotalHours = Number(data?.current?.totalHours ?? 0);
  const currentSemesterLabel = data?.currentSemester?.label || '';

  const target = data?.target || null;
  const targetSemester = target?.semester || null;
  const isTargetSummer = targetSemester?.term === 'SUMMER';
  const draftItems = useMemo(
    () => (Array.isArray(target?.draft?.items) ? target.draft.items : []),
    [target]
  );
  const draftTotalHours = Number(target?.draft?.totalHours ?? 0);
  const canConfirm = Boolean(target?.canConfirm);
  const confirmBlockedReason = target?.confirmBlockedReason || '';

  const optionItems = useMemo(
    () =>
      Array.isArray(optionsState.data?.options)
        ? optionsState.data.options
        : [],
    [optionsState.data]
  );
  const optionsLimit = optionsState.data?.limit ?? null;
  const optionsCurrentHours = optionsState.data?.currentHours ?? null;

  // تصفية قائمة الإضافة بالبحث (رمز المادة، اسمها، أو اسم المدرس)
  const filteredAddOptions = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    if (!q) return optionItems;
    return optionItems.filter(
      (opt) =>
        (opt.code || '').toLowerCase().includes(q) ||
        (opt.name || '').toLowerCase().includes(q) ||
        (opt.doctor || '').toLowerCase().includes(q)
    );
  }, [optionItems, addSearch]);

  // إظهار وإخفاء بطاقة الساعات المكتبية (للجدول الحالي فقط)
  const handleDoctorMouseEnter = (e, doctor) => {
    if (!doctor) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const showBelow = rect.top < 140;

    setHoveredDoctor({
      name: doctor.name,
      officeHours: Array.isArray(doctor.officeHours) ? doctor.officeHours : [],
      showBelow,
      top: showBelow ? rect.bottom + 10 : rect.top - 10,
      left: rect.left + rect.width / 2,
    });
  };

  const handleDoctorMouseLeave = () => {
    setHoveredDoctor(null);
  };

  // فتح نافذة إضافة مادة جديدة
  const handleOpenAddModal = () => {
    setConflictError('');
    setActionError('');
    setAddSearch('');
    setShowAddModal(true);
  };

  // فتح نافذة التعديل مع تحديد الوضع الافتراضي (حسب الوقت)
  const handleOpenEditModal = (course) => {
    setConflictError('');
    setActionError('');
    setEditMode('byTime');
    setEditingCourse(course);
  };

  // إضافة شعبة جديدة للمسودة: POST /student/schedule/draft/items
  const handleAddCourseToDraft = async (option) => {
    setConflictError('');
    setFeedbackMsg('');
    setActionLoading(true);
    try {
      const res = await api.post('/student/schedule/draft/items', {
        sectionId: option.sectionId,
      });
      setShowAddModal(false);
      setAddSearch('');
      setFeedbackMsg(`✅ ${res.data?.message || `تمت إضافة ${option.code}`}`);
      await reload();
    } catch (err) {
      setConflictError(err.message || 'تعذّر إضافة المادة للجدول.');
    } finally {
      setActionLoading(false);
    }
  };

  // استبدال شعبة بالمسودة: PATCH /student/schedule/draft/items/:sectionId
  const handleSwapCourse = async (option) => {
    if (!editingCourse) return;
    setConflictError('');
    setFeedbackMsg('');
    setActionLoading(true);
    try {
      const res = await api.patch(
        `/student/schedule/draft/items/${editingCourse.sectionId}`,
        { newSectionId: option.sectionId }
      );
      setEditingCourse(null);
      setFeedbackMsg(`✅ ${res.data?.message || 'تم تعديل الشعبة بنجاح.'}`);
      await reload();
    } catch (err) {
      setConflictError(err.message || 'تعذّر استبدال الشعبة.');
    } finally {
      setActionLoading(false);
    }
  };

  // طلب تأكيد حذف مادة من المسودة
  const handleDeleteCourse = (course) => {
    setCourseToDelete({
      sectionId: course.sectionId,
      name: course.name,
      code: course.code,
    });
  };

  // تنفيذ الحذف: DELETE /student/schedule/draft/items/:sectionId
  const confirmDeleteCourse = async () => {
    if (!courseToDelete) return;
    setActionError('');
    setFeedbackMsg('');
    setActionLoading(true);
    try {
      const res = await api.delete(
        `/student/schedule/draft/items/${courseToDelete.sectionId}`
      );
      setCourseToDelete(null);
      setFeedbackMsg(`🗑️ ${res.data?.message || 'تم حذف المادة من المسودة.'}`);
      await reload();
    } catch (err) {
      setCourseToDelete(null);
      setActionError(err.message || 'تعذّر حذف المادة من المسودة.');
    } finally {
      setActionLoading(false);
    }
  };

  // الاعتماد النهائي: POST /student/schedule/confirm
  const handleApproveFinal = async () => {
    if (!target || draftItems.length === 0 || !canConfirm) return;
    setActionError('');
    setFeedbackMsg('');
    setActionLoading(true);
    try {
      const res = await api.post('/student/schedule/confirm');
      setApprovedSummary({
        semesterLabel: targetSemester?.label || '',
        coursesCount: res.data?.courses ?? draftItems.length,
        totalHours: res.data?.totalHours ?? draftTotalHours,
        message: res.data?.message || '',
      });
      await reload();
    } catch (err) {
      setActionError(err.message || 'تعذّر اعتماد الجدول.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="student" />

      <main className="main-content-area">
        <div className="schedule-page-container">

          {loading && !data ? (
            <div className="student-card" style={{ textAlign: 'center', padding: '40px' }}>
              <p>جاري تحميل الجدول الدراسي...</p>
            </div>
          ) : error && !data ? (
            <div className="student-card" style={{ textAlign: 'center', padding: '40px' }}>
              <p style={{ color: '#b91c1c', fontWeight: 600, marginBottom: '14px' }}>
                {error}
              </p>
              <button
                type="button"
                className="banner-action-btn"
                onClick={reload}
              >
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <>
              {feedbackMsg && (
                <div
                  style={{
                    backgroundColor: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    color: '#166534',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    fontSize: '14px',
                    fontWeight: 600,
                    marginBottom: '16px',
                  }}
                >
                  {feedbackMsg}
                </div>
              )}

              {actionError && (
                <div
                  role="alert"
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    fontSize: '14px',
                    fontWeight: 600,
                    marginBottom: '16px',
                  }}
                >
                  ⚠️ {actionError}
                </div>
              )}

              {/* 1. الترويسة الرئيسية والجدول الحالي */}
              <div className="student-card current-schedule-card">
                <div className="card-header-styled">
                  <div>
                    <h2>
                      📌 الجدول الدراسي الحالي
                      {currentSemesterLabel ? ` (${currentSemesterLabel})` : ''}
                    </h2>
                    <span className="card-subtitle">
                      {targetSemester ? (
                        <>
                          الفصل المستهدف للتسجيل: <strong>{targetSemester.label}</strong>
                          {isTargetSummer ? ' (فصل صيفي)' : ''}
                        </>
                      ) : (
                        'لا يوجد فصل متاح للتسجيل أو التعديل حالياً'
                      )}
                    </span>
                  </div>

                  <div className="sched-header-meta-group">
                    <span className="hours-count-badge">
                      إجمالي الساعات: {currentTotalHours} ساعة
                    </span>
                  </div>
                </div>

                <div className="table-responsive-wrapper">
                  <table className="schedule-custom-table">
                    <thead>
                      <tr>
                        <th>رمز المادة</th>
                        <th>اسم المادة</th>
                        <th>مدرس المادة</th>
                        <th>الأيام</th>
                        <th>الوقت</th>
                        <th>القاعة</th>
                        <th>الساعات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentCourses.length > 0 ? (
                        currentCourses.map((course) => (
                          <tr key={course.sectionId}>
                            <td>
                              <span className="code-tag">{course.code}</span>
                            </td>
                            <td>
                              <strong>{course.name}</strong>
                            </td>
                            <td>
                              {course.doctor ? (
                                <span
                                  className="doctor-hover-trigger"
                                  onMouseEnter={(e) =>
                                    handleDoctorMouseEnter(e, course.doctor)
                                  }
                                  onMouseLeave={handleDoctorMouseLeave}
                                >
                                  {course.doctor.name}
                                  <span className="doctor-hours-hint">🕒</span>
                                </span>
                              ) : (
                                <span className="proposed-doctor-plain">غير محدد</span>
                              )}
                            </td>
                            <td>
                              <span className="days-pill">{course.days}</span>
                            </td>
                            <td>
                              <span className="time-tag">
                                ⏰ <bdi dir="ltr">{course.time}</bdi>
                              </span>
                            </td>
                            <td>
                              <span className="room-tag">🏛️ {course.room}</span>
                            </td>
                            <td>
                              <strong>{course.hours}</strong>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="7" className="empty-table-msg">
                            لا توجد مواد مسجلة في الفصل الحالي.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* بانر بدء / بناء جدول الفصل المستهدف */}
                {target && (
                  <div
                    className="ai-trigger-banner-bar"
                    onClick={handleOpenAddModal}
                  >
                    <div className="banner-text-info">
                      <h3>
                        {isTargetSummer
                          ? `☀️ بناء وتعديل جدول ${targetSemester.label}`
                          : `🗓️ بناء وتعديل جدول ${targetSemester.label}`}
                      </h3>
                      <p>
                        اختر موادك مباشرة من الجريدة المنشورة — يفحص النظام المتطلبات السابقة والتعارض الزمني والحد الأقصى للساعات تلقائياً
                      </p>
                    </div>
                    <button
                      type="button"
                      className="banner-action-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenAddModal();
                      }}
                    >
                      ➕ إضافة مادة من الجريدة
                    </button>
                  </div>
                )}
              </div>

              {/* 2. في حال لا يوجد هدف تسجيل متاح (ما في جريدة منشورة / تخرج / جدول معتمد) */}
              {!target ? (
                <div
                  className="student-card"
                  style={{ textAlign: 'center', padding: '32px' }}
                >
                  <h3 style={{ marginBottom: '8px' }}>
                    لا يوجد جدول مسودة متاح للتسجيل حالياً
                  </h3>
                  <p className="card-subtitle">
                    يظهر جدول الفصل القادم هنا تلقائياً عند نشر الجريدة الدراسية، وفي حال لم تكن قد أنهيت متطلبات التخرج أو اعتمدت جدولك لذلك الفصل.
                  </p>
                </div>
              ) : (
                /* 3. جدول المسودة للفصل المستهدف */
                <div className="student-card proposed-schedule-card animated-fade-in">
                  <div className="card-header-styled highlight-header">
                    <div>
                      <h3>
                        📝 جدول المسودة لـ {targetSemester.label} ({draftTotalHours} ساعة معتمدة)
                      </h3>
                      <span className="card-subtitle">
                        {draftItems.length > 0
                          ? `مسودة محفوظة تلقائياً في حسابك • ${draftItems.length} مواد`
                          : 'لم تتم إضافة مواد للمسودة بعد — أضف أول مادة من الزر لإنشاء المسودة تلقائياً'}
                      </span>
                    </div>
                    <div className="proposed-top-buttons">
                      <button
                        type="button"
                        className="btn-add-course"
                        disabled={actionLoading}
                        onClick={handleOpenAddModal}
                      >
                        ➕ إضافة مادة جديدة
                      </button>
                    </div>
                  </div>

                  <div className="table-responsive-wrapper">
                    <table className="schedule-custom-table proposed-table">
                      <thead>
                        <tr>
                          <th>رمز المادة</th>
                          <th>اسم المادة</th>
                          <th>المدرس</th>
                          <th>الأيام</th>
                          <th>الوقت</th>
                          <th>القاعة</th>
                          <th>الساعات</th>
                          <th style={{ textAlign: 'center' }}>الإجراء</th>
                        </tr>
                      </thead>
                      <tbody>
                        {draftItems.length > 0 ? (
                          draftItems.map((course) => (
                            <tr key={course.sectionId}>
                              <td>
                                <span className="code-tag teal">{course.code}</span>
                              </td>
                              <td>
                                <strong>{course.name}</strong>
                                {course.conflictWith && (
                                  <span className="draft-conflict-tag">
                                    ⚠️ تتعارض مع {course.conflictWith}
                                  </span>
                                )}
                              </td>
                              <td>
                                <span className="proposed-doctor-plain">
                                  {course.doctor?.name || 'غير محدد'}
                                </span>
                              </td>
                              <td>
                                <span className="days-pill teal-pill">{course.days}</span>
                              </td>
                              <td>
                                <span className="time-tag">
                                  ⏰ <bdi dir="ltr">{course.time}</bdi>
                                </span>
                              </td>
                              <td>
                                <span className="room-tag">🏛️ {course.room}</span>
                              </td>
                              <td>
                                <strong>{course.hours}</strong>
                              </td>
                              <td>
                                <div className="action-buttons-cell">
                                  <button
                                    type="button"
                                    className="edit-course-btn"
                                    disabled={actionLoading}
                                    onClick={() => handleOpenEditModal(course)}
                                  >
                                    ✏️ تعديل
                                  </button>
                                  <button
                                    type="button"
                                    className="delete-course-btn"
                                    disabled={actionLoading}
                                    onClick={() => handleDeleteCourse(course)}
                                  >
                                    🗑️ حذف
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan="8" className="empty-table-msg">
                              ⚠️ المسودة فارغة حالياً. اضغط على «إضافة مادة جديدة» لبدء بناء جدولك.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="proposed-actions-bar">
                    <div className="proposed-stats">
                      <span>
                        إجمالي المواد: <strong>{draftItems.length} مواد</strong>
                      </span>
                      <span>
                        إجمالي الساعات: <strong>{draftTotalHours} ساعة</strong>
                      </span>
                      {!canConfirm && confirmBlockedReason && (
                        <span
                          style={{
                            color: '#b45309',
                            fontSize: '13px',
                            fontWeight: 600,
                          }}
                        >
                          ℹ️ {confirmBlockedReason}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="approve-schedule-btn"
                      disabled={
                        actionLoading || !canConfirm || draftItems.length === 0
                      }
                      title={!canConfirm ? confirmBlockedReason : undefined}
                      onClick={handleApproveFinal}
                    >
                      {actionLoading
                        ? 'جاري الاعتماد...'
                        : `✅ اعتماد جدول ${targetSemester.label} رسمياً`}
                    </button>
                  </div>
                </div>
              )}

              {/* 4. نافذة التعديل بخيارين: (1) تعديل حسب الوقت (2) تعديل المادة (شعبة/وقت آخر) */}
              {editingCourse && (
                <div
                  className="edit-modal-overlay"
                  onClick={() => !actionLoading && setEditingCourse(null)}
                >
                  <div
                    className="edit-modal-box"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="modal-header">
                      <div>
                        <h3>
                          ✏️ تعديل مادة: ({editingCourse.name})
                        </h3>
                        <small className="modal-current-slot">
                          الموعد الحالي: {editingCourse.days} (
                          <bdi dir="ltr">{editingCourse.time}</bdi>) •{' '}
                          {editingCourse.hours} س
                        </small>
                      </div>
                      <button
                        type="button"
                        className="close-modal-btn"
                        disabled={actionLoading}
                        onClick={() => setEditingCourse(null)}
                      >
                        ✕
                      </button>
                    </div>

                    {/* خيارا التعديل */}
                    <div className="edit-mode-switcher">
                      <button
                        type="button"
                        className={`edit-mode-tab ${
                          editMode === 'byTime' ? 'active' : ''
                        }`}
                        disabled={actionLoading}
                        onClick={() => {
                          setEditMode('byTime');
                          setConflictError('');
                        }}
                      >
                        🕒 تعديل حسب الوقت
                        <span>مواد متاحة بنفس الموعد</span>
                      </button>

                      <button
                        type="button"
                        className={`edit-mode-tab ${
                          editMode === 'byCourse' ? 'active' : ''
                        }`}
                        disabled={actionLoading}
                        onClick={() => {
                          setEditMode('byCourse');
                          setConflictError('');
                        }}
                      >
                        🔄 تعديل المادة (وقت آخر)
                        <span>شعب أخرى لنفس المادة</span>
                      </button>
                    </div>

                    <p className="modal-subtext">
                      {editMode === 'byTime'
                        ? `المواد المتاحة لك بنفس موعد (${editingCourse.days} • ${editingCourse.time}):`
                        : `الشعب الأخرى لمادة (${editingCourse.name}):`}
                      {optionsLimit !== null && optionsCurrentHours !== null && (
                        <>
                          {' '}
                          — الساعات بدون المادة الحالية:{' '}
                          <strong>
                            {optionsCurrentHours} / {optionsLimit} س
                          </strong>
                        </>
                      )}
                    </p>

                    {conflictError && (
                      <div className="conflict-error-box">⚠️ {conflictError}</div>
                    )}

                    <div className="available-courses-list">
                      {optionsState.loading ? (
                        <div className="no-alternatives-box">
                          جاري تحميل البدائل المتاحة...
                        </div>
                      ) : optionsState.error ? (
                        <div className="no-alternatives-box">
                          <p style={{ marginBottom: '10px', color: '#b91c1c' }}>
                            {optionsState.error}
                          </p>
                          <button
                            type="button"
                            className="swap-action-btn"
                            onClick={() => setOptionsReloadKey((k) => k + 1)}
                          >
                            إعادة المحاولة
                          </button>
                        </div>
                      ) : optionItems.length > 0 ? (
                        optionItems.map((option) => {
                          const blockBadges = formatOptionBlockBadges(
                            option,
                            optionsLimit
                          );
                          const isBlocked = blockBadges.length > 0;

                          return (
                            <div
                              key={option.sectionId}
                              className="available-course-card"
                            >
                              <div>
                                <strong>
                                  {option.name} ({option.code}) •{' '}
                                  {option.section} • {option.hours} س
                                </strong>
                                <div className="course-meta">
                                  <span>👨‍🏫 {option.doctor}</span> |{' '}
                                  <span>
                                    📅 {option.days} (
                                    <bdi dir="ltr">{option.time}</bdi>)
                                  </span>{' '}
                                  | <span>🏛️ {option.room}</span>
                                </div>
                                {isBlocked && (
                                  <div
                                    style={{
                                      display: 'flex',
                                      gap: '6px',
                                      flexWrap: 'wrap',
                                      marginTop: '6px',
                                    }}
                                  >
                                    {blockBadges.map((label) => (
                                      <span
                                        key={label}
                                        style={{
                                          fontSize: '12px',
                                          fontWeight: 600,
                                          color: '#b91c1c',
                                          backgroundColor: '#fef2f2',
                                          border: '1px solid #fecaca',
                                          borderRadius: '6px',
                                          padding: '2px 8px',
                                        }}
                                      >
                                        {label}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                className="swap-action-btn"
                                disabled={actionLoading || isBlocked}
                                onClick={() => handleSwapCourse(option)}
                              >
                                {actionLoading
                                  ? 'جاري...'
                                  : editMode === 'byTime'
                                  ? 'استبدال المادة 🔄'
                                  : 'اختيار الشعبة ✅'}
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <div className="no-alternatives-box">
                          {editMode === 'byTime'
                            ? 'لا توجد مواد أخرى متاحة في خطتك على نفس هذا الموعد حالياً.'
                            : 'لا توجد شعب أخرى متاحة لهذه المادة حالياً.'}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 5. نافذة إضافة مادة جديدة */}
              {showAddModal && (
                <div
                  className="edit-modal-overlay"
                  onClick={() => !actionLoading && setShowAddModal(false)}
                >
                  <div
                    className="edit-modal-box"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="modal-header">
                      <h3>
                        ➕ إضافة مادة جديدة لـ {targetSemester?.label || 'الفصل القادم'}
                      </h3>
                      <button
                        type="button"
                        className="close-modal-btn"
                        disabled={actionLoading}
                        onClick={() => setShowAddModal(false)}
                      >
                        ✕
                      </button>
                    </div>

                    <p className="modal-subtext">
                      الشعب المتاحة لك من الجريدة المنشورة
                      {optionsLimit !== null && optionsCurrentHours !== null ? (
                        <>
                          {' '}
                          — ساعاتك الحالية:{' '}
                          <strong>
                            {optionsCurrentHours} / {optionsLimit} ساعة
                          </strong>
                        </>
                      ) : (
                        ':'
                      )}
                    </p>

                    <input
                      type="text"
                      value={addSearch}
                      onChange={(e) => setAddSearch(e.target.value)}
                      placeholder="🔍 ابحث برمز المادة، اسمها، أو اسم المدرس..."
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        marginBottom: '12px',
                        fontSize: '14px',
                        boxSizing: 'border-box',
                      }}
                    />

                    {conflictError && (
                      <div className="conflict-error-box">⚠️ {conflictError}</div>
                    )}

                    <div className="available-courses-list">
                      {optionsState.loading ? (
                        <div className="no-alternatives-box">
                          جاري تحميل الشعب المتاحة...
                        </div>
                      ) : optionsState.error ? (
                        <div className="no-alternatives-box">
                          <p style={{ marginBottom: '10px', color: '#b91c1c' }}>
                            {optionsState.error}
                          </p>
                          <button
                            type="button"
                            className="swap-action-btn add-btn"
                            onClick={() => setOptionsReloadKey((k) => k + 1)}
                          >
                            إعادة المحاولة
                          </button>
                        </div>
                      ) : filteredAddOptions.length > 0 ? (
                        filteredAddOptions.map((option) => {
                          const blockBadges = formatOptionBlockBadges(
                            option,
                            optionsLimit
                          );
                          const isBlocked = blockBadges.length > 0;

                          return (
                            <div
                              key={option.sectionId}
                              className="available-course-card"
                            >
                              <div>
                                <strong>
                                  {option.name} ({option.code}) •{' '}
                                  {option.section} • {option.hours} س
                                </strong>
                                <div className="course-meta">
                                  <span>👨‍🏫 {option.doctor}</span> |{' '}
                                  <span>
                                    📅 {option.days} (
                                    <bdi dir="ltr">{option.time}</bdi>)
                                  </span>{' '}
                                  | <span>🏛️ {option.room}</span>
                                </div>
                                {isBlocked && (
                                  <div
                                    style={{
                                      display: 'flex',
                                      gap: '6px',
                                      flexWrap: 'wrap',
                                      marginTop: '6px',
                                    }}
                                  >
                                    {blockBadges.map((label) => (
                                      <span
                                        key={label}
                                        style={{
                                          fontSize: '12px',
                                          fontWeight: 600,
                                          color: '#b91c1c',
                                          backgroundColor: '#fef2f2',
                                          border: '1px solid #fecaca',
                                          borderRadius: '6px',
                                          padding: '2px 8px',
                                        }}
                                      >
                                        {label}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                className="swap-action-btn add-btn"
                                disabled={actionLoading || isBlocked}
                                onClick={() => handleAddCourseToDraft(option)}
                              >
                                {actionLoading ? 'جاري...' : 'إضافة المادة ➕'}
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <div className="no-alternatives-box">
                          {optionItems.length === 0
                            ? 'لا توجد شعب متاحة للتسجيل حالياً ضمن خطتك الدراسية.'
                            : 'لا توجد شعب مطابقة لنص البحث.'}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 6. نافذة تأكيد حذف مادة */}
              {courseToDelete && (
                <div
                  className="sched-modal-overlay"
                  onClick={() => !actionLoading && setCourseToDelete(null)}
                >
                  <div
                    className="sched-custom-modal is-danger"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="sched-modal-icon-ring danger">
                      <span>🗑️</span>
                    </div>

                    <h3 className="sched-modal-title">
                      حذف مادة من جدول المسودة
                    </h3>
                    <p className="sched-modal-desc">
                      هل أنت متأكد من إزالة مادة{' '}
                      <strong>
                        ({courseToDelete.name} - {courseToDelete.code})
                      </strong>{' '}
                      من مسودة جدولك؟
                    </p>

                    <div className="sched-modal-actions">
                      <button
                        type="button"
                        className="sched-btn-danger"
                        disabled={actionLoading}
                        onClick={confirmDeleteCourse}
                      >
                        {actionLoading ? 'جاري الحذف...' : 'نعم، احذف المادة'}
                      </button>
                      <button
                        type="button"
                        className="sched-btn-secondary"
                        disabled={actionLoading}
                        onClick={() => setCourseToDelete(null)}
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 7. نافذة تأكيد اعتماد الجدول */}
              {approvedSummary && (
                <div
                  className="sched-modal-overlay"
                  onClick={() => setApprovedSummary(null)}
                >
                  <div
                    className="sched-custom-modal is-success"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="sched-modal-icon-ring success">
                      <span>✓</span>
                    </div>

                    <h3 className="sched-modal-title">
                      {approvedSummary.message ||
                        `تم اعتماد جدول ${approvedSummary.semesterLabel} بنجاح!`}
                    </h3>
                    <p className="sched-modal-desc">
                      تم تثبيت <strong>{approvedSummary.coursesCount} مواد</strong>{' '}
                      بإجمالي{' '}
                      <strong>{approvedSummary.totalHours} ساعة معتمدة</strong>{' '}
                      رسمياً في حسابك.
                    </p>

                    <div className="sched-modal-actions">
                      <button
                        type="button"
                        className="sched-btn-primary"
                        onClick={() => {
                          setApprovedSummary(null);
                          navigate('/student/dashboard');
                        }}
                      >
                        📅 الانتقال للوحة الطالب
                      </button>
                      <button
                        type="button"
                        className="sched-btn-secondary"
                        onClick={() => setApprovedSummary(null)}
                      >
                        حسناً، البقاء هنا
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 8. بطاقة الساعات المكتبية (تظهر للجدول الحالي فقط) */}
              {hoveredDoctor && (
                <div
                  className={`doctor-office-tooltip ${
                    hoveredDoctor.showBelow ? 'is-below' : 'is-above'
                  }`}
                  style={{
                    top: `${hoveredDoctor.top}px`,
                    left: `${hoveredDoctor.left}px`,
                  }}
                >
                  <div className="doc-tooltip-header">
                    <span className="doc-tooltip-avatar">👨‍🏫</span>
                    <div>
                      <strong>{hoveredDoctor.name}</strong>
                    </div>
                  </div>

                  <div className="doc-tooltip-body">
                    <span className="doc-tooltip-label">🕒 الساعات المكتبية:</span>
                    {hoveredDoctor.officeHours.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {hoveredDoctor.officeHours.map((oh, idx) => (
                          <span
                            key={`${oh.day}-${oh.time}-${idx}`}
                            className="doc-tooltip-value"
                          >
                            {oh.day}: <bdi dir="ltr">{oh.time}</bdi>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="doc-tooltip-value">
                        لا توجد ساعات مكتبية محددة لهذا الفصل
                      </span>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

        </div>
      </main>
    </div>
  );
}