import { useCallback, useEffect, useMemo, useState } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';
import './SemesterManagement.css';

const BATCH_BAR_COLORS = ['#07356A', '#0b5170', '#0e6b73', '#12817e', '#16968B'];

function getApiErrorMessage(err, fallback) {
  return (
    err?.message ||
    err?.data?.message ||
    err?.response?.data?.message ||
    fallback
  );
}

function formatClosedDate(isoValue) {
  if (!isoValue) return '—';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return String(isoValue).slice(0, 10);
  return date.toLocaleDateString('ar-JO');
}

function normalizeControlCenterPayload(data) {
  const phases = Array.isArray(data?.phases)
    ? data.phases.map((p) => ({
        id: p.key,
        title: p.title,
        meta: p.detail || '',
        state: p.state || 'pending',
      }))
    : [];

  const stats = data?.stats || {};
  const students = stats.students || {};
  const instructorsStats = stats.instructors || {};
  const currentGazette = stats.currentGazette || {};
  const nextGazette = stats.nextGazette || {};
  const closeCheck = data?.closeCheck || {};
  const preview = closeCheck.preview || {};
  const placement = preview.placement || {};
  const readiness = data?.readiness || {};

  const checks = Array.isArray(closeCheck.checks)
    ? closeCheck.checks.map((c) => ({
        id: c.key,
        title: c.title,
        detail: c.detail,
        passed: Boolean(c.ok),
      }))
    : [];

  const warnings = Array.isArray(closeCheck.warnings)
    ? closeCheck.warnings.map((w, idx) => ({
        id: w.id || `${w.title}-${idx}`,
        title: w.title,
        detail: w.detail,
      }))
    : [];

  const byMajor = Array.isArray(data?.students?.byMajor)
    ? data.students.byMajor.map((m) => ({
        name: m.major,
        count: Number(m.count) || 0,
      }))
    : [];

  const byEntryYear = Array.isArray(data?.students?.byEntryYear)
    ? data.students.byEntryYear.map((y) => ({
        year: String(y.year),
        count: Number(y.count) || 0,
      }))
    : [];

  const faculty = Array.isArray(data?.instructors)
    ? data.instructors.map((inst) => ({
        id: inst.id,
        universityId: inst.universityId,
        name: inst.name,
        department: inst.major || '—',
        rank: inst.rank || '—',
        active: Boolean(inst.isActive),
        wantsOvertime: Boolean(inst.nextSemester?.acceptsExtraLoad),
        availableNext: inst.nextSemester?.isAvailable !== false, 
       coursesCount: Number(inst.nextSemester?.preferredCourses) || 0,
        currentSections: Number(inst.sections?.current) || 0,
        nextSections: Number(inst.sections?.next) || 0,
      }))
    : [];

  const archive = Array.isArray(data?.archive)
    ? data.archive.map((row) => ({
        id: row.id,
        semester: row.label,
        closedAt: formatClosedDate(row.closedAt),
        students: Number(row.students) || 0,
      }))
    : [];

  return {
    semester: {
      id: data?.semester?.id ?? '',
      name: data?.semester?.label || '',
      nextName: data?.semester?.next || '',
      readiness: {
        passed: Number(readiness.passed) || checks.filter((c) => c.passed).length,
        total: Number(readiness.total) || checks.length,
        ready: Boolean(readiness.ready),
      },
      stages: phases,
      stats: {
        studentsTotal: Number(students.total) || 0,
        studentsEnrolled: Number(students.registeredThisSemester) || 0,
        studentsGraduating: Number(students.finishedRequirements) || 0,
        instructorsTotal: Number(instructorsStats.total) || faculty.length,
        instructorsActive:
          Number(instructorsStats.active) || faculty.filter((f) => f.active).length,
        instructorsInactive:
          Number(instructorsStats.inactive) || faculty.filter((f) => !f.active).length,
        currentSections: Number(currentGazette.sections) || 0,
        roomsAndLabs: Number(currentGazette.rooms) || 0,
        nextSections: Number(nextGazette.sections) || 0,
        nextGazetteStatus: nextGazette.published ? 'منشورة للطلاب' : 'غير منشورة',
      },
      studentsByMajor: byMajor,
      studentsByBatch: byEntryYear,
      closeCheck: {
        gradesCount: Number(preview.grades) || 0,
        passedCount: Number(preview.passed) || 0,
        failedCount: Number(preview.failed) || 0,
        previewStudents: Number(preview.students) || 0,
        placementResults:
          (Number(placement.passed) || 0) + (Number(placement.failed) || 0),
        placementStudents: Number(placement.students) || 0,
        mandatoryChecks: checks,
        warnings,
      },
    },
    faculty,
    archive,
  };
}

export default function SemesterManagement() {
  const [semester, setSemester] = useState(null);
  const [faculty, setFaculty] = useState([]);
  const [archive, setArchive] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [accountFilter, setAccountFilter] = useState('all'); // all | active | disabled

  const [feedback, setFeedback] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [isRechecking, setIsRechecking] = useState(false);
  const [togglingDoctorId, setTogglingDoctorId] = useState(null);

  // نافذة تأكيد إنهاء الفصل
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [confirmAck, setConfirmAck] = useState(false);
  const [confirmSemesterText, setConfirmSemesterText] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [closeError, setCloseError] = useState('');
  const [isClosingSemester, setIsClosingSemester] = useState(false);
  const [isSemesterClosed, setIsSemesterClosed] = useState(false);

  const loadControlCenter = useCallback(async ({ showFeedback = false } = {}) => {
    setIsLoading(true);
    setLoadError('');
    if (showFeedback) {
      setFeedback('');
      setErrorBanner('');
    }

    try {
      const { data } = await api.get('/admin/control-center');
      const normalized = normalizeControlCenterPayload(data);
      setSemester(normalized.semester);
      setFaculty(normalized.faculty);
      setArchive(normalized.archive);
      if (showFeedback) {
        setFeedback('تمت إعادة الفحص وتحديث بيانات مركز التحكم بنجاح.');
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, 'تعذّر تحميل بيانات مركز التحكم.');
      if (!semester) {
        setLoadError(msg);
      } else {
        setErrorBanner(msg);
      }
    } finally {
      setIsLoading(false);
    }
  }, [semester]);

  useEffect(() => {
    loadControlCenter({ showFeedback: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isCloseModalOpen && !isClosingSemester) {
        setIsCloseModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCloseModalOpen, isClosingSemester]);

  const facultyCounts = useMemo(() => {
    const total = faculty.length;
    const active = faculty.filter((doc) => doc.active).length;
    const disabled = total - active;
    return { total, active, disabled };
  }, [faculty]);

  const filteredFaculty = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faculty.filter((doc) => {
      const matchesFilter =
        accountFilter === 'all' ||
        (accountFilter === 'active' && doc.active) ||
        (accountFilter === 'disabled' && !doc.active);

      const matchesSearch =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        String(doc.universityId || doc.id).toLowerCase().includes(q) ||
        doc.department.toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [faculty, searchQuery, accountFilter]);

  const maxMajorCount = useMemo(
    () => Math.max(1, ...(semester?.studentsByMajor || []).map((m) => m.count)),
    [semester]
  );

  const maxBatchCount = useMemo(
    () => Math.max(1, ...(semester?.studentsByBatch || []).map((b) => b.count)),
    [semester]
  );

  const mandatoryChecks = semester?.closeCheck?.mandatoryChecks || [];
  const passedChecksCount =
    semester?.readiness?.passed ?? mandatoryChecks.filter((c) => c.passed).length;
  const totalChecksCount = semester?.readiness?.total ?? mandatoryChecks.length;
  const allChecksPassed =
    Boolean(semester?.readiness?.ready) &&
    totalChecksCount > 0 &&
    passedChecksCount === totalChecksCount;

  const canConfirmClose =
    Boolean(semester) &&
    confirmAck &&
    confirmSemesterText.trim() === semester.name &&
    adminPassword.length > 0 &&
    !isClosingSemester;

  // تفعيل أو تعطيل حساب الدكتور عبر PATCH /admin/instructors/:id/status
  const handleToggleDoctorStatus = async (doc) => {
    if (togglingDoctorId === doc.id) return;
    const nextActive = !doc.active;
    setTogglingDoctorId(doc.id);
    setErrorBanner('');

    try {
      const { data } = await api.patch(`/admin/instructors/${doc.id}/status`, {
        isActive: nextActive,
      });

      const confirmedActive =
        typeof data?.isActive === 'boolean' ? data.isActive : nextActive;

      setFaculty((prev) =>
        prev.map((item) =>
          item.id === doc.id ? { ...item, active: confirmedActive } : item
        )
      );

      setFeedback(
        data?.message ||
          `تم ${confirmedActive ? 'تفعيل' : 'تعطيل'} حساب ${doc.name} بنجاح.`
      );
      // نعيد جلب الصفحة عشان تتحدث التنبيهات والجاهزية (مثل: دكتور معطّل إله شعب بالجريدة الجاية)
      await loadControlCenter({ showFeedback: false });
    } catch (err) {
      setErrorBanner(
        getApiErrorMessage(err, 'تعذر تحديث حالة حساب الدكتور.')
      );
    } finally {
      setTogglingDoctorId(null);
    }
  };

  // إعادة فحص مركز التحكم وشروط الإغلاق
  const handleRecheck = async () => {
    if (isRechecking || isSemesterClosed) return;
    setIsRechecking(true);
    try {
      await loadControlCenter({ showFeedback: true });
    } finally {
      setIsRechecking(false);
    }
  };

  const openCloseModal = () => {
    setConfirmAck(false);
    setConfirmSemesterText('');
    setAdminPassword('');
    setCloseError('');
    setIsCloseModalOpen(true);
  };

  const dismissCloseModal = () => {
    if (isClosingSemester) return;
    setIsCloseModalOpen(false);
    setCloseError('');
  };

  // تنفيذ إنهاء الفصل الفعلي عبر POST /admin/semester/close
  const handleConfirmCloseSemester = async (e) => {
    e.preventDefault();
    if (!canConfirmClose) {
      setCloseError('يرجى الموافقة على الإقرار وكتابة اسم الفصل وكلمة مرور الأدمن.');
      return;
    }

    setCloseError('');
    setIsClosingSemester(true);

    try {
      const { data } = await api.post('/admin/semester/close', {
        password: adminPassword,
      });

      setIsSemesterClosed(true);
      setIsCloseModalOpen(false);
      setFeedback(
        `تم إنهاء وأرشفة الفصل ${data?.closedSemester || semester.name} وترحيل البيانات بنجاح.`
      );
      await loadControlCenter({ showFeedback: false });
      // الصفحة هسا بتعرض الفصل الجديد، فبنرجّع الحالة لطبيعتها
      setIsSemesterClosed(false);
    } catch (err) {
      const report = err?.data;
      if (report && Array.isArray(report.checks) && semester) {
        const placementResults =
          (Number(report.placement?.passed) || 0) +
          (Number(report.placement?.failed) || 0);
        setSemester((prev) => ({
          ...prev,
          readiness: {
            passed: report.checks.filter((c) => c.ok).length,
            total: report.checks.length,
            ready: Boolean(report.ready),
          },
          closeCheck: {
            ...prev.closeCheck,
            gradesCount: Number(report.grades) || prev.closeCheck.gradesCount,
            passedCount: Number(report.passed) || prev.closeCheck.passedCount,
            failedCount: Number(report.failed) || prev.closeCheck.failedCount,
            placementResults,
            placementStudents:
              Number(report.placement?.students) || prev.closeCheck.placementStudents,
            mandatoryChecks: report.checks.map((c) => ({
              id: c.key,
              title: c.title,
              detail: c.detail,
              passed: Boolean(c.ok),
            })),
          },
        }));
      }
      setCloseError(getApiErrorMessage(err, 'تعذر إنهاء الفصل، حاول مرة أخرى.'));
    } finally {
      setIsClosingSemester(false);
    }
  };

  return (
    <div className="dashboard-layout" dir="rtl">
      <Sidebar userRole="admin" />

      <main className="main-content-area" dir="rtl">
        <div className="control-center-container" dir="rtl">
          {isLoading && !semester ? (
            <section className="cc-card" aria-busy="true">
              <p className="cc-section-desc">جاري تحميل مركز التحكم بالنظام...</p>
            </section>
          ) : loadError && !semester ? (
            <section className="cc-card" role="alert" style={{ textAlign: 'center', padding: '32px 20px' }}>
              <p className="cc-modal-error" style={{ display: 'inline-block', marginBottom: '14px' }}>
                {loadError}
              </p>
              <div>
                <button
                  type="button"
                  className="cc-btn-recheck"
                  onClick={() => loadControlCenter({ showFeedback: false })}
                >
                  إعادة المحاولة
                </button>
              </div>
            </section>
          ) : (
            semester && (
              <>
                {/* الترويسة الرئيسية */}
                <header className="cc-hero-header">
                  <div className="cc-hero-info">
                    <span className="cc-eyebrow-badge">لوحة التحكم الكاملة — إدارة الكلية</span>
                    <h1 className="cc-page-title">مركز التحكم بالنظام</h1>
                    <p className="cc-page-subtitle">
                      حالة الفصل والطلاب والجداول والامتحانات والحسابات بمكان واحد، وإنهاء الفصل لما يكون كل إشي جاهز
                    </p>
                  </div>

                  <div className="cc-hero-chips">
                    <div className="cc-hero-chip">
                      <span className="cc-chip-label">الفصل الحالي</span>
                      <strong className="cc-chip-value">{semester.name}</strong>
                    </div>
                    <div className={`cc-hero-chip ${allChecksPassed ? 'is-ready' : 'is-warning'}`}>
                      <span className="cc-chip-label">جاهزية الإغلاق</span>
                      <strong className="cc-chip-value">
                        {passedChecksCount} / {totalChecksCount} شروط
                      </strong>
                    </div>
                  </div>
                </header>

                {feedback && (
                  <div className="cc-feedback-banner" role="status">
                    <span>{feedback}</span>
                    <button
                      type="button"
                      className="cc-banner-close"
                      onClick={() => setFeedback('')}
                      aria-label="إغلاق الإشعار"
                    >
                      ×
                    </button>
                  </div>
                )}

                {errorBanner && (
                  <div className="cc-modal-error" role="alert">
                    {errorBanner}
                  </div>
                )}

                {/* مراحل الفصل */}
                <section className="cc-card cc-stages-card" aria-label="مراحل الفصل">
                  <div className="cc-section-header">
                    <h2>مراحل الفصل {semester.name}</h2>
                    <span className={`cc-stage-status-pill ${isSemesterClosed ? 'is-done' : ''}`}>
                      {isSemesterClosed
                        ? 'الحالة: تم إنهاء وأرشفة الفصل'
                        : allChecksPassed
                        ? 'المرحلة الحالية: جاهز للإنهاء'
                        : 'المرحلة الحالية: قيد الاستكمال'}
                    </span>
                  </div>

                  <div className="cc-stages-grid">
                    {semester.stages.map((stage, index) => (
                      <div key={stage.id} className={`cc-stage-item is-${stage.state}`}>
                        <div className="cc-stage-top">
                          <span className="cc-stage-dot">
                            {stage.state === 'done' ? '✓' : stage.state === 'warning' ? '!' : index + 1}
                          </span>
                          <span className="cc-stage-bar" aria-hidden="true" />
                        </div>
                        <strong className="cc-stage-title">{stage.title}</strong>
                        <span className="cc-stage-meta">{stage.meta}</span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* بطاقات المؤشرات الرئيسية */}
                <section className="cc-kpi-grid" aria-label="المؤشرات الرئيسية">
                  <div className="cc-kpi-card">
                    <span className="cc-kpi-label">الطلاب</span>
                    <strong className="cc-kpi-value">{semester.stats.studentsTotal}</strong>
                    <span className="cc-kpi-sub">
                      {semester.stats.studentsEnrolled} مسجّلين هالفصل · {semester.stats.studentsGraduating} أنهوا متطلبات التخرج
                    </span>
                  </div>

                  <div className="cc-kpi-card">
                    <span className="cc-kpi-label">أعضاء هيئة التدريس</span>
                    <strong className="cc-kpi-value">{facultyCounts.total}</strong>
                    <span className="cc-kpi-sub">
                      {facultyCounts.active} حساب فعّال · {facultyCounts.disabled} معطّل
                    </span>
                  </div>

                  <div className="cc-kpi-card">
                    <span className="cc-kpi-label">شعب الفصل الحالي</span>
                    <strong className="cc-kpi-value">{semester.stats.currentSections}</strong>
                    <span className="cc-kpi-sub">
                      {semester.stats.roomsAndLabs} قاعة ومختبر
                    </span>
                  </div>

                  <div className="cc-kpi-card">
                    <span className="cc-kpi-label">جريدة الفصل القادم</span>
                    <strong className="cc-kpi-value">{semester.stats.nextSections}</strong>
                    <span className="cc-kpi-sub">{semester.stats.nextGazetteStatus}</span>
                  </div>
                </section>

                {/* تحليلات الطلاب */}
                <section className="cc-card" aria-label="توزيع الطلاب">
                  <div className="cc-section-header">
                    <h2>الطلاب</h2>
                    <span className="cc-subtle-link">كل الطلاب · {semester.stats.studentsTotal}</span>
                  </div>

                  <div className="cc-charts-grid">
                    <div className="cc-chart-box">
                      <h3 className="cc-chart-title">حسب التخصص</h3>
                      <div className="cc-major-list">
                        {semester.studentsByMajor.map((major) => {
                          const widthPct = Math.round((major.count / maxMajorCount) * 100);
                          return (
                            <div key={major.name} className="cc-major-row">
                              <span className="cc-major-name">{major.name}</span>
                              <div className="cc-major-track">
                                <div className="cc-major-fill" style={{ width: `${widthPct}%` }} />
                              </div>
                              <span className="cc-major-count">{major.count}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="cc-chart-box">
                      <h3 className="cc-chart-title">حسب الدفعة</h3>
                      <div className="cc-batch-chart">
                        {semester.studentsByBatch.map((batch, idx) => {
                          const heightPct = Math.max(
                            12,
                            Math.round((batch.count / maxBatchCount) * 100)
                          );
                          const color = BATCH_BAR_COLORS[idx % BATCH_BAR_COLORS.length];
                          return (
                            <div key={batch.year} className="cc-batch-col">
                              <span className="cc-batch-count">{batch.count}</span>
                              <div className="cc-batch-track">
                                <div
                                  className="cc-batch-bar"
                                  style={{ height: `${heightPct}%`, backgroundColor: color }}
                                />
                              </div>
                              <span className="cc-batch-year">{batch.year}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>

                {/* إدارة أعضاء هيئة التدريس */}
                <section className="cc-card" aria-label="أعضاء هيئة التدريس">
                  <div className="cc-section-header cc-faculty-header">
                    <div>
                      <h2>أعضاء هيئة التدريس</h2>
                      <p className="cc-section-desc">
                        تقدر تعطّل أو تفعّل حساب أي دكتور مباشرة من عمود الإجراء
                      </p>
                    </div>

                    <div className="cc-faculty-controls">
                      <div className="cc-search-box">
                        <span aria-hidden="true">🔍</span>
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="ابحث بالاسم أو الرقم..."
                          aria-label="البحث عن عضو هيئة تدريس"
                        />
                      </div>

                      <div className="cc-filter-pills" role="tablist" aria-label="تصفية حالة الحساب">
                        <button
                          type="button"
                          className={`cc-filter-pill ${accountFilter === 'all' ? 'is-active' : ''}`}
                          onClick={() => setAccountFilter('all')}
                        >
                          الكل ({facultyCounts.total})
                        </button>
                        <button
                          type="button"
                          className={`cc-filter-pill ${accountFilter === 'active' ? 'is-active' : ''}`}
                          onClick={() => setAccountFilter('active')}
                        >
                          فعّال ({facultyCounts.active})
                        </button>
                        <button
                          type="button"
                          className={`cc-filter-pill ${accountFilter === 'disabled' ? 'is-active' : ''}`}
                          onClick={() => setAccountFilter('disabled')}
                        >
                          معطّل ({facultyCounts.disabled})
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="cc-table-wrap is-scrollable">
                    <table className="cc-table">
                      <thead>
                        <tr>
                          <th>الدكتور</th>
                          <th>الرقم</th>
                          <th>القسم</th>
                          <th>الرتبة</th>
                          <th>الحساب</th>
                          <th>الإضافي (الفصل القادم)</th>
                          <th>المواد المفضلة</th>
                          <th>شعب الحالي / القادم</th>
                          <th>الإجراء</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredFaculty.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="cc-empty-cell">
                              لا يوجد أعضاء هيئة تدريس مطابقون للبحث أو التصفية الحالية.
                            </td>
                          </tr>
                        ) : (
                          filteredFaculty.map((doc) => (
                            <tr key={doc.id} className={!doc.active ? 'is-disabled-row' : ''}>
                              <td>
                                <strong className="cc-doc-name">{doc.name}</strong>
                              </td>
                              <td className="cc-num">{doc.universityId || doc.id}</td>
                              <td>{doc.department}</td>
                              <td>{doc.rank}</td>
                              <td>
                                <span className={`cc-badge ${doc.active ? 'is-active' : 'is-disabled'}`}>
                                  {doc.active ? 'فعّال' : 'معطّل'}
                                </span>
                              </td>
                              <td>
                                {!doc.availableNext ? (
                                  <span className="cc-badge is-unavailable">غير متاح للفصل القادم</span>
                                ) : doc.wantsOvertime ? (
                                  <span className="cc-badge is-overtime">يقبل عبء إضافي</span>
                                ) : (
                                  <span className="cc-badge is-neutral">لا يقبل إضافي</span>
                                )}
                              </td>
                              <td className="cc-num">{doc.coursesCount} مواد</td>
                              <td className="cc-num">
                                <bdi dir="ltr">
                                  {doc.currentSections} / {doc.nextSections}
                                </bdi>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className={`cc-btn-status-toggle ${doc.active ? 'is-disable' : 'is-enable'}`}
                                  disabled={togglingDoctorId === doc.id}
                                  aria-label={
                                    doc.active
                                      ? `تعطيل حساب ${doc.name}`
                                      : `تفعيل حساب ${doc.name}`
                                  }
                                  onClick={() => handleToggleDoctorStatus(doc)}
                                >
                                  {togglingDoctorId === doc.id
                                    ? '...'
                                    : doc.active
                                    ? 'تعطيل'
                                    : 'تفعيل'}
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* قسم إنهاء وأرشفة الفصل */}
                <section className="cc-card cc-close-card" aria-label="إنهاء الفصل">
                  <div className="cc-section-header">
                    <div>
                      <h2>إنهاء الفصل {semester.name}</h2>
                      <p className="cc-section-desc">
                        الفحص بيتحقق إنه كل إشي جاهز قبل أي خطوة، وبعد الإنهاء بتتأرشف البيانات تلقائياً وبتتفعّل جريدة الفصل القادم
                      </p>
                    </div>
                    <button
                      type="button"
                      className="cc-btn-recheck"
                      onClick={handleRecheck}
                      disabled={isRechecking || isSemesterClosed}
                    >
                      {isRechecking ? 'جاري الفحص...' : 'إعادة الفحص'}
                    </button>
                  </div>

                  <div className="cc-close-layout">
                    <div className="cc-checks-col">
                      <h3 className="cc-mini-heading">شروط إجبارية</h3>
                      <div className="cc-check-list">
                        {mandatoryChecks.map((check) => (
                          <div
                            key={check.id}
                            className={`cc-check-item ${check.passed ? 'is-passed' : 'is-failed'}`}
                          >
                            <span className="cc-check-icon" aria-hidden="true">
                              {check.passed ? '✓' : '✕'}
                            </span>
                            <div>
                              <strong>{check.title}</strong>
                              <p>{check.detail}</p>
                            </div>
                          </div>
                        ))}
                      </div>

                      {semester.closeCheck.warnings.length > 0 && (
                        <>
                          <h3 className="cc-mini-heading cc-warning-heading">
                            ملاحظات ما بتمنع الإنهاء
                          </h3>
                          <div className="cc-warning-list">
                            {semester.closeCheck.warnings.map((warn) => (
                              <div key={warn.id} className="cc-warning-item">
                                <span aria-hidden="true">⚠️</span>
                                <div>
                                  <strong>{warn.title}</strong>
                                  <p>{warn.detail}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    <aside className="cc-preview-box">
                      <h3 className="cc-mini-heading">شو رح يصير بالضبط</h3>
                      <div className="cc-preview-stats">
                        <div className="cc-preview-stat">
                          <strong>{semester.closeCheck.gradesCount}</strong>
                          <span>علامة</span>
                        </div>
                        <div className="cc-preview-stat is-success">
                          <strong>{semester.closeCheck.passedCount}</strong>
                          <span>ناجح</span>
                        </div>
                        <div className="cc-preview-stat is-danger">
                          <strong>{semester.closeCheck.failedCount}</strong>
                          <span>راسب</span>
                        </div>
                      </div>

                      <ul className="cc-impact-list">
                        <li>
                          ترحيل {semester.closeCheck.previewStudents || semester.stats.studentsEnrolled} طالب وتحديث معدلهم وحالتهم وترتيبهم بالدفعة.
                        </li>
                        <li>
                          تثبيت نتائج امتحانات المستوى ({semester.closeCheck.placementStudents} طالب · {semester.closeCheck.placementResults} نتيجة).
                        </li>
                        <li>
                          الفصل {semester.nextName} بيصير الفصل الحالي والطلاب بيقدروا يعتمدوا جداولهم.
                        </li>
                        <li>
                          أرشفة لوحة الشرف وسجلات الفصل {semester.name} للقراءة فقط.
                        </li>
                      </ul>
                    </aside>
                  </div>

                  <div className="cc-danger-bar">
                    <div>
                      <strong>إنهاء وأرشفة الفصل</strong>
                      <span>
                        {isSemesterClosed
                          ? `تم إنهاء وأرشفة الفصل ${semester.name} بنجاح.`
                          : 'إجراء ما بيرجع، رح يطلب منك تأكيد جديد وكلمة مرور الأدمن.'}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="cc-btn-danger"
                      onClick={openCloseModal}
                      disabled={!allChecksPassed || isSemesterClosed}
                    >
                      {isSemesterClosed ? 'تم الإنهاء والأرشفة ✓' : 'إنهاء الفصل وترحيل البيانات'}
                    </button>
                  </div>
                </section>

                {/* أرشيف الفصول السابقة */}
                <section className="cc-card" aria-label="أرشيف الفصول السابقة">
                  <div className="cc-section-header">
                    <h2>أرشيف الفصول السابقة</h2>
                  </div>

                  <div className="cc-table-wrap">
                    <table className="cc-table cc-archive-table">
                      <thead>
                        <tr>
                          <th>الفصل</th>
                          <th>تاريخ الإغلاق</th>
                          <th>الطلاب</th>
                        </tr>
                      </thead>
                      <tbody>
                        {archive.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="cc-empty-cell">
                              لا توجد فصول سابقة مؤرشفة.
                            </td>
                          </tr>
                        ) : (
                          archive.map((row) => (
                            <tr key={row.id}>
                              <td>
                                <strong className="cc-doc-name">{row.semester}</strong>
                              </td>
                              <td className="cc-num">{row.closedAt}</td>
                              <td className="cc-num">{row.students}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )
          )}
        </div>

        {/* نافذة تأكيد إنهاء الفصل */}
        {isCloseModalOpen && semester && (
          <div className="cc-modal-backdrop" role="presentation" onClick={dismissCloseModal}>
            <div
              className="cc-modal cc-close-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="close-modal-title"
              dir="rtl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cc-close-modal-header">
                <h3 id="close-modal-title">تأكيد إنهاء الفصل</h3>
                <p>
                  رح يسكّر <strong>الفصل {semester.name}</strong> ويصير{' '}
                  <strong>الفصل {semester.nextName}</strong> هو الحالي. هاد ما بيرجع.
                </p>
              </div>

              <form onSubmit={handleConfirmCloseSemester} className="cc-close-modal-form">
                <div className="cc-close-modal-body">
                  <div className="cc-modal-stats">
                    <div className="cc-modal-stat">
                      <strong>{semester.closeCheck.previewStudents || semester.stats.studentsEnrolled}</strong>
                      <span>طالب</span>
                    </div>
                    <div className="cc-modal-stat">
                      <strong>{semester.closeCheck.gradesCount}</strong>
                      <span>علامة</span>
                    </div>
                    <div className="cc-modal-stat is-danger">
                      <strong>{semester.closeCheck.failedCount}</strong>
                      <span>رسوب</span>
                    </div>
                    <div className="cc-modal-stat">
                      <strong>{semester.closeCheck.placementResults}</strong>
                      <span>امتحان مستوى</span>
                    </div>
                  </div>

                  <p className="cc-modal-note">
                    الأرقام من فحص أُجري الآن. لو تغيّر ملف العلامات بعد فتح النافذة، الإنهاء بيرفض وبيطلب منك تعيد الفحص.
                  </p>

                  <label className="cc-ack-row" htmlFor="confirm-ack-checkbox">
                    <input
                      id="confirm-ack-checkbox"
                      type="checkbox"
                      checked={confirmAck}
                      onChange={(e) => setConfirmAck(e.target.checked)}
                    />
                    <span>أقرّ بمراجعة الجريدة والعلامات، وإنّي بتحمّل مسؤولية الترحيل والأرشفة.</span>
                  </label>

                  <div className="cc-form-field">
                    <label htmlFor="confirm-semester-input">
                      للمتابعة اكتب اسم الفصل:{' '}
                      <span className="cc-target-name">{semester.name}</span>
                    </label>
                    <input
                      id="confirm-semester-input"
                      type="text"
                      value={confirmSemesterText}
                      onChange={(e) => setConfirmSemesterText(e.target.value)}
                      placeholder={semester.name}
                      autoComplete="off"
                    />
                  </div>

                  <div className="cc-form-field">
                    <label htmlFor="confirm-admin-password">كلمة مرور الأدمن</label>
                    <input
                      id="confirm-admin-password"
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                    />
                  </div>

                  {closeError && (
                    <div className="cc-modal-error" role="alert">
                      {closeError}
                    </div>
                  )}
                </div>

                <div className="cc-modal-footer cc-close-modal-footer">
                  <button
                    type="button"
                    className="cc-btn-cancel"
                    onClick={dismissCloseModal}
                    disabled={isClosingSemester}
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="cc-btn-confirm-close"
                    disabled={!canConfirmClose}
                  >
                    {isClosingSemester ? 'جاري الإنهاء...' : 'تأكيد الإنهاء الآن'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}