import React, { useRef, useState } from 'react';
import Sidebar from '../components/Sidebar';
import './SemesterManagement.css';

const CONFIRM_PHRASE = 'تأكيد الإنهاء';

const INITIAL_DOCTORS = [
  {
    id: 1,
    employeeId: 'FAC-1041',
    name: 'د. طارق الحسن',
    department: 'علوم الحاسوب',
    email: 't.hassan@ahu.edu.jo',
    isAvailable: true,
    reason: '',
  },
  {
    id: 2,
    employeeId: 'FAC-1042',
    name: 'د. مريم العدوان',
    department: 'هندسة البرمجيات',
    email: 'm.adwan@ahu.edu.jo',
    isAvailable: true,
    reason: '',
  },
  {
    id: 3,
    employeeId: 'FAC-1043',
    name: 'د. عمر المجالي',
    department: 'الأمن السيبراني',
    email: 'o.majali@ahu.edu.jo',
    isAvailable: false,
    reason: 'إجازة تفرغ علمي',
  },
  {
    id: 4,
    employeeId: 'FAC-1044',
    name: 'د. ليلى الزعبي',
    department: 'الذكاء الاصطناعي',
    email: 'l.zoubi@ahu.edu.jo',
    isAvailable: true,
    reason: '',
  },
  {
    id: 5,
    employeeId: 'FAC-1045',
    name: 'د. سامي النسور',
    department: 'أنظمة المعلومات',
    email: 's.nsour@ahu.edu.jo',
    isAvailable: true,
    reason: '',
  },
];

const getNextSemesterLabel = (label) => {
  const yearMatch = label.match(/(\d{4})\/(\d{4})/);
  if (!yearMatch) return 'الفصل الدراسي القادم';
  const startYear = Number(yearMatch[1]);
  const endYear = Number(yearMatch[2]);

  if (label.includes('الأول')) return `الفصل الدراسي الثاني ${startYear}/${endYear}`;
  if (label.includes('الثاني')) return `الفصل الدراسي الصيفي ${startYear}/${endYear}`;
  return `الفصل الدراسي الأول ${startYear + 1}/${endYear + 1}`;
};

export default function SemesterManagement() {
  const [currentSemester, setCurrentSemester] = useState('الفصل الدراسي الأول 2026/2027');
  const [nextSemester, setNextSemester] = useState('الفصل الدراسي الثاني 2026/2027');

  const [checklist, setChecklist] = useState([
    {
      id: 'catalog',
      title: 'اعتماد الجريدة الدراسية وتوزيع الشعب',
      desc: 'التأكد من تثبيت جميع الشعب المطروحة وأسماء المدرّسين والقاعات.',
      ready: true,
    },
    {
      id: 'exams',
      title: 'إنهاء جدولة الامتحانات النهائية',
      desc: 'التحقق من خلو جدول الامتحانات من أي تعارضات زمنية للطلبة.',
      ready: true,
    },
    {
      id: 'schedules',
      title: 'جاهزية الجداول الدراسية للاعتماد',
      desc: 'إغلاق فترة السحب والإضافة ومراجعة العبء الدراسي للطلبة.',
      ready: true,
    },
    {
      id: 'grades',
      title: 'اكتمال رصد ومراجعة العلامات النهائية',
      desc: 'التأكد من إدخال جميع علامات المساقات قبل ترحيلها للخطط الشجرية والمعدلات.',
      ready: false,
    },
  ]);

  const [archive, setArchive] = useState([
    {
      id: 1,
      name: 'الفصل الدراسي الصيفي 2025/2026',
      closedAt: '2026-09-10',
      recordsCount: '1,180',
      status: 'مؤرشف ومعتمد',
    },
    {
      id: 2,
      name: 'الفصل الدراسي الثاني 2025/2026',
      closedAt: '2026-06-25',
      recordsCount: '1,240',
      status: 'مؤرشف ومعتمد',
    },
  ]);

  // حالات مودال إنهاء الفصل
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // حالات إدارة توفر وتعطيل حسابات الدكاترة
  // TODO: عند الربط مع الباك إند، اجلب القائمة من GET /admin/doctors
  const [doctors, setDoctors] = useState(INITIAL_DOCTORS);
  const [selectedDoctorId, setSelectedDoctorId] = useState(INITIAL_DOCTORS[0].id);
  const [draftAvailable, setDraftAvailable] = useState(INITIAL_DOCTORS[0].isAvailable);
  const [draftReason, setDraftReason] = useState(INITIAL_DOCTORS[0].reason || '');
  const [isSavingDoctor, setIsSavingDoctor] = useState(false);
  const [doctorStatusMessage, setDoctorStatusMessage] = useState('');
  const doctorControlRef = useRef(null);

  const allChecksReady = checklist.every((item) => item.ready);
  const readyCount = checklist.filter((item) => item.ready).length;
  const canConfirmModal =
    confirmChecked && confirmText.trim() === CONFIRM_PHRASE && !isProcessing;

  const selectedDoctor = doctors.find((doc) => doc.id === selectedDoctorId) || null;
  const availableCount = doctors.filter((doc) => doc.isAvailable).length;
  const unavailableCount = doctors.length - availableCount;

  const isDoctorDirty = selectedDoctor
    ? draftAvailable !== selectedDoctor.isAvailable ||
      (!draftAvailable && draftReason.trim() !== (selectedDoctor.reason || '').trim())
    : false;

  const toggleCheck = (id) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, ready: !item.ready } : item
      )
    );
  };

  const openModal = () => {
    if (!allChecksReady) return;
    setConfirmChecked(false);
    setConfirmText('');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isProcessing) return;
    setIsModalOpen(false);
  };

  const handleCloseSemester = () => {
    if (!canConfirmModal) return;
    setIsProcessing(true);
    setSuccessMessage('');

    // TODO: عند الربط مع الباك إند، استبدل setTimeout بطلب:
    // POST /admin/semester/close?dryRun=true  (للمعاينة)
    // POST /admin/semester/close?dryRun=false (للتنفيذ الفعلي)
    setTimeout(() => {
      const closedName = currentSemester;
      const newCurrent = nextSemester;
      const newNext = getNextSemesterLabel(newCurrent);
      const today = new Date().toISOString().split('T')[0];

      setArchive((prev) => [
        {
          id: Date.now(),
          name: closedName,
          closedAt: today,
          recordsCount: '1,265',
          status: 'مؤرشف ومعتمد',
        },
        ...prev,
      ]);

      setCurrentSemester(newCurrent);
      setNextSemester(newNext);
      setChecklist((prev) => prev.map((item) => ({ ...item, ready: false })));
      setIsProcessing(false);
      setIsModalOpen(false);
      setSuccessMessage(
        `تم إنهاء وأرشفة "${closedName}" بنجاح، وتفعيل "${newCurrent}" مع ترحيل البيانات وتجهيز النظام.`
      );
    }, 1200);
  };

  const selectDoctorById = (id, scrollToPanel = false) => {
    const numericId = Number(id);
    const target = doctors.find((doc) => doc.id === numericId);
    if (!target) return;

    setSelectedDoctorId(numericId);
    setDraftAvailable(target.isAvailable);
    setDraftReason(target.reason || '');
    setDoctorStatusMessage('');

    if (scrollToPanel && doctorControlRef.current) {
      doctorControlRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSaveDoctorStatus = () => {
    if (!selectedDoctor || !isDoctorDirty || isSavingDoctor) return;
    setIsSavingDoctor(true);
    setDoctorStatusMessage('');

    const finalReason = draftAvailable ? '' : draftReason.trim();

    // TODO: عند الربط مع الباك إند، استبدل setTimeout بطلب:
    // PATCH /admin/doctors/:id/status  { isAvailable: draftAvailable, reason: finalReason }
    setTimeout(() => {
      setDoctors((prev) =>
        prev.map((doc) =>
          doc.id === selectedDoctor.id
            ? { ...doc, isAvailable: draftAvailable, reason: finalReason }
            : doc
        )
      );
      setIsSavingDoctor(false);
      setDoctorStatusMessage(
        draftAvailable
          ? `تم تحديث حالة ${selectedDoctor.name} إلى «متاح» وتفعيل حسابه بنجاح.`
          : `تم تحديث حالة ${selectedDoctor.name} إلى «غير متاح» وتعطيل حسابه بنجاح.`
      );
    }, 500);
  };

  return (
    <div className="semester-layout">
      <Sidebar userRole="admin" />

      <main className="main-content-area semester-page">
        <header className="semester-header">
          <div>
            <span className="semester-tag">لوحة التحكم الكاملة — إدارة الكلية</span>
            <h1>إدارة الفصل والتحكم بالنظام</h1>
            <p>
              إغلاق الفصل الدراسي وترحيل العلامات واعتماد الجداول، بالإضافة إلى التحكم بحالة وتفعيل حسابات أعضاء هيئة التدريس.
            </p>
          </div>
          <div className="semester-readiness-pill">
            <span>جاهزية الإغلاق:</span>
            <strong>
              {readyCount} / {checklist.length}
            </strong>
          </div>
        </header>

        {successMessage && (
          <div className="semester-alert-success" role="status">
            <span>✅</span>
            <p>{successMessage}</p>
            <button
              type="button"
              className="alert-close-btn"
              onClick={() => setSuccessMessage('')}
              aria-label="إغلاق التنبيه"
            >
              ×
            </button>
          </div>
        )}

        {/* بطاقة الفصل الحالي والقادم */}
        <section className="semester-overview-grid">
          <div className="semester-status-card current">
            <div className="status-card-top">
              <span className="status-label">الفصل الدراسي الحالي</span>
              <span className="status-badge active">فعّال</span>
            </div>
            <h2>{currentSemester}</h2>
            <p>النظام يستقبل حالياً الجداول والتنبيهات والرغبات المرتبطة بهذا الفصل.</p>
          </div>

          <div className="semester-arrow-box" aria-hidden="true">
            ⬅
          </div>

          <div className="semester-status-card next">
            <div className="status-card-top">
              <span className="status-label">الفصل القادم بعد الترحيل</span>
              <span className="status-badge upcoming">قيد التجهيز</span>
            </div>
            <h2>{nextSemester}</h2>
            <p>سيتم تفعيله تلقائياً فور تأكيد إنهاء وأرشفة الفصل الحالي.</p>
          </div>
        </section>

        {/* قائمة التحقق + ملخص أثر العملية */}
        <section className="semester-middle-grid">
          <div className="semester-card">
            <div className="card-header-row">
              <h3>قائمة التحقق قبل الإنهاء</h3>
              <span className={allChecksReady ? 'mini-badge ok' : 'mini-badge warn'}>
                {allChecksReady ? 'جاهز للإنهاء' : 'متطلبات قيد الإنجاز'}
              </span>
            </div>
            <p className="card-subtext">
              يجب اكتمال جميع بنود التحقق التالية قبل تفعيل زر إنهاء الفصل الدراسي.
            </p>

            <div className="checklist-list">
              {checklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`checklist-item ${item.ready ? 'is-ready' : 'is-pending'}`}
                  onClick={() => toggleCheck(item.id)}
                >
                  <span className="check-icon">{item.ready ? '✅' : '⚠️'}</span>
                  <div className="check-text">
                    <strong>{item.title}</strong>
                    <span>{item.desc}</span>
                  </div>
                  <span className="check-state-label">
                    {item.ready ? 'مكتمل' : 'قيد التحقق'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="semester-card">
            <div className="card-header-row">
              <h3>ملخص أثر العملية (ماذا سيحدث؟)</h3>
            </div>
            <p className="card-subtext">
              عند تأكيد إنهاء الفصل، سيُنفّذ النظام الإجراءات التالية بشكل تلقائي:
            </p>

            <ul className="impact-list">
              <li>
                <span className="impact-dot"></span>
                ترحيل المواد المجتازة وإعادة حساب المعدلات التراكمية وتحديث الخطة الشجرية لكل طالب.
              </li>
              <li>
                <span className="impact-dot"></span>
                اعتماد وتثبيت الجداول الدراسية الحالية وأرشفتها ضمن سجل الفصل المغلق.
              </li>
              <li>
                <span className="impact-dot"></span>
                تحديث قائمة لوحة الشرف وفق نتائج الفصل المنتهي.
              </li>
              <li>
                <span className="impact-dot"></span>
                تصفير البيانات المؤقتة (التنبيهات الفصلية ورغبات أعضاء هيئة التدريس) استعداداً للفصل الجديد.
              </li>
            </ul>
          </div>
        </section>

        {/* منطقة الإجراء الخطير */}
        <section className="danger-zone-card">
          <div className="danger-zone-info">
            <h3>⚠️ إنهاء وأرشفة الفصل الدراسي</h3>
            <p>
              إجراء حساس لا يمكن التراجع عنه بسهولة. لن يتفعّل الزر إلا بعد اكتمال كافة بنود التحقق أعلاه، وسيُطلب منك تأكيد صريح قبل التنفيذ.
            </p>
          </div>
          <button
            type="button"
            className="btn-danger-close"
            disabled={!allChecksReady || isProcessing}
            onClick={openModal}
          >
            إنهاء الفصل وترحيل البيانات
          </button>
        </section>

        {/* قسم التحكم بحسابات أعضاء هيئة التدريس */}
        <section className="semester-card doctor-control-section" ref={doctorControlRef}>
          <div className="card-header-row">
            <div>
              <h3>التحكم بحسابات أعضاء هيئة التدريس</h3>
              <p className="card-subtext" style={{ marginBottom: 0 }}>
                اختر الدكتور من القائمة لتحديد حالة التوافر وتفعيل حسابه أو تعطيله مؤقتاً.
              </p>
            </div>
            <div className="doctor-summary-badges">
              <span className="doc-stat-badge total">الكل: {doctors.length}</span>
              <span className="doc-stat-badge available">متاح: {availableCount}</span>
              <span className="doc-stat-badge unavailable">غير متاح: {unavailableCount}</span>
            </div>
          </div>

          {doctorStatusMessage && (
            <div className="doctor-inline-alert" role="status">
              <span>{draftAvailable ? '✅' : '⛔'}</span>
              <p>{doctorStatusMessage}</p>
              <button
                type="button"
                className="alert-close-btn"
                onClick={() => setDoctorStatusMessage('')}
                aria-label="إغلاق الرسالة"
              >
                ×
              </button>
            </div>
          )}

          <div className="doctor-control-grid">
            <div className="doctor-picker-panel">
              <div className="doctor-field-group">
                <label htmlFor="doctor-select">اختر عضو هيئة التدريس</label>
                <select
                  id="doctor-select"
                  className="doctor-select-input"
                  value={selectedDoctorId}
                  onChange={(e) => selectDoctorById(e.target.value)}
                  disabled={isSavingDoctor}
                >
                  {doctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name} — {doc.department} ({doc.isAvailable ? 'متاح' : 'غير متاح'})
                    </option>
                  ))}
                </select>
              </div>

              {selectedDoctor && (
                <>
                  <div className="doctor-field-group">
                    <span className="availability-switch-label">حالة الحساب والتوافر</span>
                    <div className="availability-segmented" role="group" aria-label="حالة توافر الدكتور">
                      <button
                        type="button"
                        className={`seg-btn seg-available ${draftAvailable ? 'active' : ''}`}
                        onClick={() => {
                          setDraftAvailable(true);
                          setDoctorStatusMessage('');
                        }}
                        disabled={isSavingDoctor}
                      >
                        ✅ متاح (تفعيل الحساب)
                      </button>
                      <button
                        type="button"
                        className={`seg-btn seg-unavailable ${!draftAvailable ? 'active' : ''}`}
                        onClick={() => {
                          setDraftAvailable(false);
                          setDoctorStatusMessage('');
                        }}
                        disabled={isSavingDoctor}
                      >
                        ⛔ غير متاح (تعطيل الحساب)
                      </button>
                    </div>
                  </div>

                  {!draftAvailable && (
                    <div className="doctor-field-group">
                      <label htmlFor="doctor-disable-reason">سبب التعطيل / عدم التوافر (اختياري)</label>
                      <input
                        id="doctor-disable-reason"
                        type="text"
                        className="doctor-reason-input"
                        value={draftReason}
                        onChange={(e) => setDraftReason(e.target.value)}
                        placeholder="مثال: إجازة تفرغ علمي، غير متاح لهذا الفصل..."
                        disabled={isSavingDoctor}
                      />
                    </div>
                  )}

                  {!draftAvailable && (
                    <div className="doctor-warning-note">
                      عند الحفظ بحالة «غير متاح»، سيتم تعطيل حساب الدكتور ولن يتمكن من تسجيل الدخول أو استلام شعب جديدة حتى يُعاد تفعيله.
                    </div>
                  )}

                  <div className="doctor-save-row">
                    <button
                      type="button"
                      className="btn-save-doctor"
                      disabled={!isDoctorDirty || isSavingDoctor}
                      onClick={handleSaveDoctorStatus}
                    >
                      {isSavingDoctor ? 'جاري حفظ الحالة...' : 'حفظ وتحديث حالة الحساب'}
                    </button>
                  </div>
                </>
              )}
            </div>

            {selectedDoctor && (
              <div
                className={`doctor-preview-card ${
                  draftAvailable ? 'is-available' : 'is-unavailable'
                }`}
              >
                <div className="doctor-preview-top">
                  <span className="status-label">بطاقة العضو المحدّد</span>
                  <span
                    className={`doctor-status-pill ${
                      selectedDoctor.isAvailable ? 'available' : 'unavailable'
                    }`}
                  >
                    {selectedDoctor.isAvailable ? 'حساب مفعّل' : 'حساب معطّل'}
                  </span>
                </div>
                <h4 className="doctor-preview-name">{selectedDoctor.name}</h4>
                <div className="doctor-preview-meta">
                  <p>
                    <strong>الرقم الوظيفي:</strong> {selectedDoctor.employeeId}
                  </p>
                  <p>
                    <strong>القسم:</strong> {selectedDoctor.department}
                  </p>
                  <p>
                    <strong>البريد الجامعي:</strong> {selectedDoctor.email}
                  </p>
                  {selectedDoctor.reason && (
                    <p>
                      <strong>سبب التعطيل الحالي:</strong> {selectedDoctor.reason}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="archive-table-wrapper doctor-table-wrapper">
            <table className="archive-table">
              <thead>
                <tr>
                  <th>الدكتور</th>
                  <th>الرقم الوظيفي</th>
                  <th>القسم</th>
                  <th>حالة الحساب</th>
                  <th>ملاحظة / السبب</th>
                  <th>تحكم</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr
                    key={doc.id}
                    className={doc.id === selectedDoctorId ? 'doctor-row-selected' : ''}
                  >
                    <td className="col-strong">{doc.name}</td>
                    <td>{doc.employeeId}</td>
                    <td>{doc.department}</td>
                    <td>
                      <span
                        className={`doctor-status-pill ${
                          doc.isAvailable ? 'available' : 'unavailable'
                        }`}
                      >
                        {doc.isAvailable ? 'متاح' : 'غير متاح'}
                      </span>
                    </td>
                    <td className="doctor-reason-cell">{doc.reason || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn-select-doctor"
                        onClick={() => selectDoctorById(doc.id, true)}
                      >
                        تحديد
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* أرشيف الفصول السابقة */}
        <section className="semester-card archive-section">
          <div className="card-header-row">
            <h3>أرشيف الفصول الدراسية السابقة</h3>
          </div>
          <div className="archive-table-wrapper">
            <table className="archive-table">
              <thead>
                <tr>
                  <th>الفصل الدراسي</th>
                  <th>تاريخ الإغلاق</th>
                  <th>عدد السجلات المرحّلة</th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody>
                {archive.map((row) => (
                  <tr key={row.id}>
                    <td className="col-strong">{row.name}</td>
                    <td>{row.closedAt}</td>
                    <td>{row.recordsCount}</td>
                    <td>
                      <span className="archive-badge">{row.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* نافذة التأكيد (Modal) */}
        {isModalOpen && (
          <div
            className="semester-modal-overlay"
            onClick={closeModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="close-semester-modal-title"
          >
            <div
              className="semester-modal-box"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header-danger">
                <h3 id="close-semester-modal-title">تأكيد إنهاء الفصل الدراسي</h3>
                <p>
                  أنت على وشك إغلاق <strong>{currentSemester}</strong> والانتقال إلى{' '}
                  <strong>{nextSemester}</strong>.
                </p>
              </div>

              <div className="modal-body">
                <label className="modal-checkbox-row">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                    disabled={isProcessing}
                  />
                  <span>
                    أقرّ بمراجعة الجداول والعلامات وأنني أتحمّل مسؤولية تنفيذ الترحيل والأرشفة.
                  </span>
                </label>

                <div className="modal-input-group">
                  <label htmlFor="confirm-phrase-input">
                    للمتابعة، اكتب العبارة التالية: <strong>{CONFIRM_PHRASE}</strong>
                  </label>
                  <input
                    id="confirm-phrase-input"
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder={CONFIRM_PHRASE}
                    disabled={isProcessing}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={closeModal}
                  disabled={isProcessing}
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  className="btn-modal-confirm"
                  disabled={!canConfirmModal}
                  onClick={handleCloseSemester}
                >
                  {isProcessing ? 'جاري الترحيل والأرشفة...' : 'تأكيد الإنهاء الآن'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}