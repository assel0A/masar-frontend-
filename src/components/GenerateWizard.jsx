import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import './GenerateWizard.css';

const STEPS = [
  { id: 1, title: 'المواد المطروحة', hint: 'شو بينطرح الفصل الجاي' },
  { id: 2, title: 'قواعد التوليد', hint: 'التعبئة والنصاب والإضافي' },
  { id: 3, title: 'الموارد والتأكيد', hint: 'الأنوية والوقت وملخص' },
];

const KIND_LABELS = {
  LECTURE: 'محاضرة',
  LAB: 'مختبر',
  FIELD_TRAINING: 'تدريب ميداني',
  GRADUATION_PROJECT: 'مشروع تخرج',
};

const ROOM_LABELS = {
  CLASSROOM: 'قاعة',
  LAB: 'مختبر حاسوب',
  BOTH: 'قاعة أو مختبر',
  ONLINE: 'أونلاين',
  NO_ROOM: 'بدون قاعة',
};

// لون شارة النوع: نفس شارات الجدول (cat-type-pill)، والمشاريع والتدريب لون ثالث
const KIND_PILL = { LECTURE: 'lecture', LAB: 'lab', FIELD_TRAINING: 'gw-pill-project', GRADUATION_PROJECT: 'gw-pill-project' };

// المشاريع والتدريب ما إلهم قاعة، فما بنخلي الأدمن يغيّر مكانهم
const FIXED_ROOM_KINDS = ['FIELD_TRAINING', 'GRADUATION_PROJECT'];

const PERCENT_RULES = [
  {
    key: 'minimumSectionFillPercent',
    title: 'أقل تعبئة لفتح شعبة',
    hint: 'الشعبة بتنفتح بس إذا طلابها عبّوا هالنسبة من قاعتها، وإلا بيندمجوا بشعبة ثانية.',
  },
  {
    key: 'minimumCourseFillPercent',
    title: 'أقل تعبئة لطرح مادة',
    hint: 'المادة ما بتنطرح إذا طلابها أقل من هالنسبة من أصغر قاعة إلها. الأونلاين والمشاريع بتضل.',
  },
];

const SWITCH_RULES = [
  { key: 'extraOnlyAfterBaseFull', title: 'النصاب أول', hint: 'ما حدا بياخذ إضافي قبل ما كل الدكاترة يكمّلوا نصابهم.' },
  { key: 'extraSharedEvenly', title: 'توزيع الإضافي بالتساوي', hint: 'الفرق بالإضافي بين أي دكتورين ما بيزيد عن شعبة (3 ساعات).' },
  { key: 'studentsMayMissCourses', title: 'مسموح طالب تفوته مادة', hint: 'إذا مادة ما زبطت بجدول مجموعة طلاب، بتنترك بدل ما تنفتح شعبة زيادة.' },
  { key: 'sectionsMayHaveNoTeacher', title: 'مسموح شعبة «غير مسندة»', hint: 'إذا ما في دكتور فاضي، بتنحط الشعبة بدون مدرس بدل ما يوقف التوليد.' },
];

const OFFERING_FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'offered', label: 'مطروحة' },
  { id: 'notOffered', label: 'مش مطروحة' },
  { id: 'noTeacher', label: 'ما إلها دكتور' },
];

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// تطبيع النص العربي للبحث (نفس اللي بصفحة الجريدة)
const normalizeArabic = (text = '') =>
  text
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');

// زر تشغيل وإطفاء
function Switch({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`gw-switch ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="gw-switch-knob" />
    </button>
  );
}

// نافذة تجهيز إنشاء الجريدة بالـ AI: 3 خطوات قبل ما يبلّش
// - الخطوة 1: كل تغيير بينحفظ فوراً (PATCH /admin/course-offerings/:courseId)
// - الخطوة 2: بتنحفظ لما يكبس "التالي" (PATCH /admin/college-rules)
// - الخطوة 3: بتنحفظ مع "ابدأ" (PATCH /admin/ai-limits/college)، وبعدها POST /admin/gazette/generate
export default function GenerateWizard({ open, initialStep = 1, semesterLabel, onClose, onStarted }) {
  const [step, setStep] = useState(initialStep);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [stepError, setStepError] = useState('');
  const [busy, setBusy] = useState(false);

  // الخطوة 1
  const [offerings, setOfferings] = useState([]);
  const [pendingIds, setPendingIds] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  // الخطوة 2
  const [rules, setRules] = useState(null);
  const [savedRules, setSavedRules] = useState(null);

  // الخطوة 3
  const [limits, setLimits] = useState(null);
  const [savedLimits, setSavedLimits] = useState(null);
  const [machine, setMachine] = useState(null);
  const [precheck, setPrecheck] = useState(null);
  const [startIssues, setStartIssues] = useState([]);

  // جلب كل بيانات النافذة مرة وحدة لما تنفتح
  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [offRes, rulesRes, limitsRes, latestRes] = await Promise.all([
        api.get('/admin/course-offerings'),
        api.get('/admin/college-rules'),
        api.get('/admin/ai-limits/college'),
        api.get('/admin/gazette/generate/latest'),
      ]);
      setOfferings(Array.isArray(offRes.data?.courses) ? offRes.data.courses : []);
      setRules(rulesRes.data?.rules ?? null);
      setSavedRules(rulesRes.data?.rules ?? null);
      setLimits(limitsRes.data?.limits ?? null);
      setSavedLimits(limitsRes.data?.limits ?? null);
      setMachine(limitsRes.data?.machine ?? null);
      setPrecheck(latestRes.data?.precheck ?? null);
    } catch (err) {
      setLoadError(err.message || 'تعذّر تحميل إعدادات التوليد.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setStep(initialStep);
    setStepError('');
    setStartIssues([]);
    setSearch('');
    setFilter('all');
    loadAll();
  }, [open, initialStep, loadAll]);

  // ---------- الخطوة 1: المواد ----------
  const offeredCount = offerings.filter((c) => c.offered).length;
  const noTeacherOffered = offerings.filter((c) => c.offered && c.qualifiedInstructors === 0);

  const visibleOfferings = useMemo(() => {
    const q = normalizeArabic(search);
    return offerings.filter((c) => {
      if (filter === 'offered' && !c.offered) return false;
      if (filter === 'notOffered' && c.offered) return false;
      if (filter === 'noTeacher' && c.qualifiedInstructors !== 0) return false;
      return !q || normalizeArabic(`${c.code} ${c.name}`).includes(q);
    });
  }, [offerings, search, filter]);

  // تحديث مادة: بنغيّرها فوراً بالشاشة، وإذا الطلب فشل بنرجّعها زي ما كانت
  const updateOffering = async (course, changes) => {
    setStepError('');
    setOfferings((list) => list.map((c) => (c.courseId === course.courseId ? { ...c, ...changes } : c)));
    setPendingIds((ids) => [...ids, course.courseId]);
    try {
      const res = await api.patch(`/admin/course-offerings/${course.courseId}`, changes);
      if (res.data?.course) {
        setOfferings((list) => list.map((c) => (c.courseId === course.courseId ? res.data.course : c)));
      }
    } catch (err) {
      setOfferings((list) => list.map((c) => (c.courseId === course.courseId ? course : c)));
      setStepError(err.message || `تعذّر تحديث ${course.code}.`);
    } finally {
      setPendingIds((ids) => ids.filter((id) => id !== course.courseId));
    }
  };

  // ---------- الخطوة 2: القواعد ----------
  const rulesError = useMemo(() => {
    if (!rules) return '';
    const bad = PERCENT_RULES.find((r) => {
      const v = rules[r.key];
      return !Number.isInteger(v) || v < 0 || v > 99;
    });
    return bad ? `«${bad.title}» لازم تكون رقم صحيح من 0 لـ 99` : '';
  }, [rules]);

  const saveRules = async () => {
    if (rulesError) {
      setStepError(rulesError);
      return false;
    }
    if (sameJson(rules, savedRules)) return true;
    const res = await api.patch('/admin/college-rules', rules);
    setRules(res.data?.rules ?? rules);
    setSavedRules(res.data?.rules ?? rules);
    return true;
  };

  // ---------- الخطوة 3: الموارد ----------
  const limitsError = useMemo(() => {
    if (!limits || !machine) return '';
    if (!Number.isInteger(limits.cores) || limits.cores < 1 || limits.cores > machine.cores) {
      return `الأنوية لازم تكون من 1 لـ ${machine.cores}`;
    }
    if (!Number.isInteger(limits.timeLimitMinutes) || limits.timeLimitMinutes < 1 || limits.timeLimitMinutes > 1440) {
      return 'الوقت لازم يكون من 1 لـ 1440 دقيقة';
    }
    return '';
  }, [limits, machine]);

  const saveLimits = async () => {
    if (limitsError) {
      setStepError(limitsError);
      return false;
    }
    if (sameJson(limits, savedLimits)) return true;
    // على Windows الرام تلقائي، فما بنبعثها
    const body = { cores: limits.cores, timeLimitMinutes: limits.timeLimitMinutes };
    if (machine?.ramConfigurable) body.ramMb = limits.ramMb;
    const res = await api.patch('/admin/ai-limits/college', body);
    setLimits(res.data?.limits ?? limits);
    setSavedLimits(res.data?.limits ?? limits);
    return true;
  };

  // نتيجة الفحص بتتغيّر حسب المواد اللي طرحها، فبنعيد جلبها لما يوصل الخطوة 3
  const refreshPrecheck = async () => {
    try {
      const res = await api.get('/admin/gazette/generate/latest');
      setPrecheck(res.data?.precheck ?? null);
    } catch {
      /* بنضل على النتيجة القديمة */
    }
  };

  // ---------- التنقل ----------
  const goNext = async () => {
    setStepError('');
    if (step === 1) {
      setStep(2);
      return;
    }
    if (step === 2) {
      setBusy(true);
      try {
        if (await saveRules()) {
          await refreshPrecheck();
          setStep(3);
        }
      } catch (err) {
        setStepError(err.message || 'تعذّر حفظ قواعد التوليد.');
      } finally {
        setBusy(false);
      }
    }
  };

  const goBack = () => {
    setStepError('');
    setStartIssues([]);
    setStep((s) => Math.max(1, s - 1));
  };

  const goToStep = async (target) => {
    if (target === step || busy) return;
    if (target < step) {
      goBack();
      setStep(target);
      return;
    }
    // للأمام: لازم نحفظ القواعد إذا طالع من الخطوة 2
    if (step === 2 || target === 3) {
      setBusy(true);
      try {
        if (!(await saveRules())) return;
        await refreshPrecheck();
      } catch (err) {
        setStepError(err.message || 'تعذّر حفظ قواعد التوليد.');
        return;
      } finally {
        setBusy(false);
      }
    }
    setStep(target);
  };

  const handleStart = async () => {
    setStepError('');
    setStartIssues([]);
    setBusy(true);
    try {
      if (!(await saveLimits())) return;
      const res = await api.post('/admin/gazette/generate');
      onStarted?.(res.data);
      onClose();
    } catch (err) {
      setStepError(err.message || 'تعذّر بدء إنشاء الجريدة.');
      if (Array.isArray(err.data?.issues)) setStartIssues(err.data.issues);
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  if (!open) return null;

  const issues = startIssues.length > 0 ? startIssues : precheck?.issues || [];
  const canStart = !busy && !loading && !limitsError && issues.length === 0 && pendingIds.length === 0;

  return (
    <div className="cat-modal-overlay" onClick={handleClose}>
      <div
        className="cat-modal-box gw-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gw-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* الرأس */}
        <div className="cat-modal-header">
          <div>
            <h3 id="gw-title">🤖 تجهيز إنشاء الجريدة بالـ AI</h3>
            <p>
              {semesterLabel ? `جريدة ${semesterLabel}` : 'جريدة الفصل القادم'} — راجع التفضيلات خطوة خطوة وبعدين ابدأ
            </p>
          </div>
          <button type="button" className="cat-modal-close" onClick={handleClose} disabled={busy} aria-label="إغلاق">
            ✕
          </button>
        </div>

        {/* شريط الخطوات */}
        <div className="gw-steps" role="list">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="listitem"
              className={`cat-pattern-card gw-step ${step === s.id ? 'active' : ''} ${step > s.id ? 'done' : ''}`}
              onClick={() => goToStep(s.id)}
              disabled={loading || !!loadError || busy}
              aria-current={step === s.id ? 'step' : undefined}
            >
              <strong>
                <span className="gw-step-num">{step > s.id ? '✓' : s.id}</span> {s.title}
              </strong>
              <span>{s.hint}</span>
            </button>
          ))}
        </div>

        {stepError && <div className="cat-modal-error">⚠️ {stepError}</div>}

        <div className="cat-modal-form gw-body">
          {loading ? (
            <div className="cat-await-course-box gw-center">جاري تحميل إعدادات التوليد... ⏳</div>
          ) : loadError ? (
            <div className="cat-modal-error gw-row">
              <span>⚠️ {loadError}</span>
              <button type="button" className="cat-reset-search-link" onClick={loadAll}>
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <>
              {/* ---------- الخطوة 1 ---------- */}
              {step === 1 && (
                <section aria-label="المواد المطروحة">
                  <div className="gw-section-head">
                    <div>
                      <h4 className="gw-section-title">📚 المواد المطروحة</h4>
                      <span className="card-subtitle">
                        مواد الكلية بس. التغيير بينحفظ فوراً.
                      </span>
                    </div>
                    <span className="cat-search-count">
                      مطروحة {offeredCount} من {offerings.length}
                    </span>
                  </div>

                  {noTeacherOffered.length > 0 && (
                    <div className="cat-status-banner draft">
                      ⚠️ {noTeacherOffered.length} مادة مطروحة ما إلها ولا دكتور حاططها بـ «المواد اللي بقدر أدرّسها»،
                      والتوليد ما رح يبلّش. يا بتلغي طرحها، يا الدكتور بيضيفها بصفحة ملفه.
                    </div>
                  )}

                  <div className="cat-table-search-row">
                    <div className="cat-table-search-box">
                      <span className="cat-table-search-icon" aria-hidden="true">
                        🔍
                      </span>
                      <input
                        type="text"
                        className="cat-table-search-input"
                        placeholder="ابحث برمز المادة أو اسمها..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        aria-label="بحث عن مادة"
                      />
                      {search && (
                        <button
                          type="button"
                          className="cat-table-search-clear"
                          onClick={() => setSearch('')}
                          aria-label="مسح البحث"
                        >
                          ×
                        </button>
                      )}
                    </div>
                    <div className="gw-filters" role="group" aria-label="فلترة المواد">
                      {OFFERING_FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`cat-session-btn ${filter === f.id ? 'active' : ''}`}
                          onClick={() => setFilter(f.id)}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="table-responsive gw-table-scroll">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>اسم المادة</th>
                          <th>النوع</th>
                          <th>وين بتنعطى</th>
                          <th>دكاترة بيقدروا يدرّسوها</th>
                          <th>مطروحة</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleOfferings.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="cat-empty-row">
                              لا توجد مواد مطابقة.
                            </td>
                          </tr>
                        ) : (
                          visibleOfferings.map((c) => {
                            const pending = pendingIds.includes(c.courseId);
                            const fixedRoom = FIXED_ROOM_KINDS.includes(c.kind);
                            return (
                              <tr key={c.courseId} className={c.offered ? '' : 'gw-row-off'}>
                                <td>
                                  <strong>{c.name}</strong>
                                  <div className="gw-code">{c.code}</div>
                                </td>
                                <td>
                                  <span className={`cat-type-pill ${KIND_PILL[c.kind] || 'lecture'}`}>
                                    {KIND_LABELS[c.kind] || c.kind}
                                  </span>
                                </td>
                                <td>
                                  {fixedRoom ? (
                                    <span className="room-tag">{ROOM_LABELS[c.roomType] || 'بدون قاعة'}</span>
                                  ) : (
                                    <select
                                      className="cat-select gw-select-sm"
                                      value={c.roomType}
                                      disabled={pending}
                                      aria-label={`مكان ${c.name}`}
                                      onChange={(e) => updateOffering(c, { roomType: e.target.value })}
                                    >
                                      {['CLASSROOM', 'LAB', 'BOTH', 'ONLINE'].map((r) => (
                                        <option key={r} value={r}>
                                          {ROOM_LABELS[r]}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                </td>
                                <td>
                                  {c.qualifiedInstructors === 0 ? (
                                    <span className={`cat-ss-badge ${c.offered ? 'unavailable' : 'gw-badge-muted'}`}>
                                      ولا دكتور{c.offered ? ' — بيوقف التوليد' : ''}
                                    </span>
                                  ) : (
                                    `${c.qualifiedInstructors} ${c.qualifiedInstructors === 1 ? 'دكتور' : 'دكاترة'}`
                                  )}
                                </td>
                                <td>
                                  <Switch
                                    checked={c.offered}
                                    disabled={pending}
                                    label={`طرح ${c.name}`}
                                    onChange={(value) => updateOffering(c, { offered: value })}
                                  />
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* ---------- الخطوة 2 ---------- */}
              {step === 2 && rules && (
                <section aria-label="قواعد التوليد">
                  <div className="gw-section-head">
                    <div>
                      <h4 className="gw-section-title">⚖️ قواعد التوليد</h4>
                      <span className="card-subtitle">بتنحفظ لما تكبس «التالي».</span>
                    </div>
                  </div>

                  <div className="cat-form-grid">
                    {PERCENT_RULES.map((r) => (
                      <div key={r.key} className="cat-form-group gw-field">
                        <label htmlFor={`gw-${r.key}`}>{r.title}</label>
                        <span className="gw-hint">{r.hint}</span>
                        <div className="gw-input-row">
                          <input
                            id={`gw-${r.key}`}
                            type="number"
                            min="0"
                            max="99"
                            className="gw-input-num"
                            value={Number.isNaN(rules[r.key]) ? '' : rules[r.key]}
                            onChange={(e) =>
                              setRules((prev) => ({ ...prev, [r.key]: e.target.value === '' ? NaN : Number(e.target.value) }))
                            }
                          />
                          <span>%</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="gw-switch-list">
                    {SWITCH_RULES.map((r) => (
                      <div key={r.key} className="gw-switch-row">
                        <div>
                          <strong>{r.title}</strong>
                          <span className="gw-hint">{r.hint}</span>
                        </div>
                        <Switch
                          checked={Boolean(rules[r.key])}
                          label={r.title}
                          onChange={(value) => setRules((prev) => ({ ...prev, [r.key]: value }))}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* ---------- الخطوة 3 ---------- */}
              {step === 3 && limits && machine && (
                <section aria-label="الموارد والتأكيد">
                  <div className="gw-section-head">
                    <div>
                      <h4 className="gw-section-title">🖥️ موارد التشغيل</h4>
                      <span className="card-subtitle">بتنحفظ مع «ابدأ».</span>
                    </div>
                    <span className="cat-duration-badge">
                      جهاز السيرفر: {machine.cores} نواة · {Math.round(machine.ramMb / 1024)} GB رام ·{' '}
                      {machine.os === 'win32' ? 'Windows' : machine.os === 'linux' ? 'Linux' : machine.os}
                    </span>
                  </div>

                  <div className="cat-form-grid gw-grid-3">
                    <div className="cat-form-group gw-field">
                      <label htmlFor="gw-cores">الأنوية</label>
                      <div className="gw-input-row">
                        <input
                          id="gw-cores"
                          type="number"
                          min="1"
                          max={machine.cores}
                          className="gw-input-num"
                          value={Number.isNaN(limits.cores) ? '' : limits.cores}
                          onChange={(e) =>
                            setLimits((prev) => ({ ...prev, cores: e.target.value === '' ? NaN : Number(e.target.value) }))
                          }
                        />
                        <span className="gw-hint">من 1 لـ {machine.cores}</span>
                      </div>
                      <span className="gw-hint">أكثر = أسرع، بس السيرفر بيبطأ وهو شغّال.</span>
                    </div>

                    <div className="cat-form-group gw-field">
                      <label htmlFor="gw-ram">الرام</label>
                      {machine.ramConfigurable ? (
                        <div className="gw-input-row">
                          <input
                            id="gw-ram"
                            type="number"
                            min="512"
                            max={machine.ramMb}
                            step="512"
                            className="gw-input-num"
                            value={Number.isNaN(limits.ramMb) ? '' : limits.ramMb}
                            onChange={(e) =>
                              setLimits((prev) => ({ ...prev, ramMb: e.target.value === '' ? NaN : Number(e.target.value) }))
                            }
                          />
                          <span className="gw-hint">MB</span>
                        </div>
                      ) : (
                        <input id="gw-ram" type="text" value={`${Math.round(limits.ramMb / 1024)} GB (تلقائي)`} disabled />
                      )}
                      {!machine.ramConfigurable && (
                        <span className="gw-hint gw-hint-warn">
                          تحديد الرام بيشتغل على Linux بس، فعلى Windows بنعطيه أعلى قيمة تلقائياً.
                        </span>
                      )}
                    </div>

                    <div className="cat-form-group gw-field">
                      <label htmlFor="gw-time">أقصى وقت</label>
                      <div className="gw-input-row">
                        <input
                          id="gw-time"
                          type="number"
                          min="1"
                          max="1440"
                          className="gw-input-num"
                          value={Number.isNaN(limits.timeLimitMinutes) ? '' : limits.timeLimitMinutes}
                          onChange={(e) =>
                            setLimits((prev) => ({
                              ...prev,
                              timeLimitMinutes: e.target.value === '' ? NaN : Number(e.target.value),
                            }))
                          }
                        />
                        <span className="gw-hint">دقيقة</span>
                      </div>
                      <span className="gw-hint">وقت أطول = جريدة أحسن.</span>
                    </div>
                  </div>

                  {limitsError && <div className="cat-modal-error gw-space">⚠️ {limitsError}</div>}

                  {/* الملخص */}
                  <div className="gw-summary">
                    <h4 className="gw-section-title">📋 ملخص قبل البدء</h4>
                    <ul className="gw-summary-list">
                      <li>
                        <span>المواد المطروحة</span>
                        <strong>
                          {offeredCount} من {offerings.length}
                        </strong>
                      </li>
                      <li>
                        <span>الدكاترة الفعّالين والمتاحين</span>
                        <strong>{precheck?.activeInstructors ?? '—'}</strong>
                      </li>
                      {rules && (
                        <li>
                          <span>أقل تعبئة لفتح شعبة / لطرح مادة</span>
                          <strong>
                            {rules.minimumSectionFillPercent}% / {rules.minimumCourseFillPercent}%
                          </strong>
                        </li>
                      )}
                      <li>
                        <span>الموارد</span>
                        <strong>
                          {Number.isNaN(limits.cores) ? '—' : limits.cores} أنوية · حد أقصى{' '}
                          {Number.isNaN(limits.timeLimitMinutes) ? '—' : limits.timeLimitMinutes} دقيقة
                        </strong>
                      </li>
                    </ul>

                    {issues.length > 0 ? (
                      <div className="cat-modal-error">
                        ما بنقدر نبلّش لسا:
                        <ul className="gw-issues">
                          {issues.map((issue) => (
                            <li key={issue}>{issue}</li>
                          ))}
                        </ul>
                        <button type="button" className="cat-reset-search-link" onClick={() => goToStep(1)}>
                          ← رجوع للمواد المطروحة
                        </button>
                      </div>
                    ) : (
                      <div className="cat-status-banner published">✅ الفحص قبل البدء تمام. كل مادة مطروحة إلها دكتور.</div>
                    )}

                    <span className="card-subtitle">
                      الشعب الحالية لمواد الكلية رح تنمسح وتنحط مكانها شعب الـ AI كمسودة. شعب الكليات الثانية بتضل.
                    </span>
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* الأزرار */}
        <div className="cat-modal-footer gw-footer">
          <button type="button" className="btn-cat-cancel" onClick={handleClose} disabled={busy}>
            إلغاء
          </button>
          <div className="cat-publish-actions">
            {step > 1 && (
              <button type="button" className="btn-cat-cancel" onClick={goBack} disabled={busy}>
                → رجوع
              </button>
            )}
            {step < 3 ? (
              <button
                type="button"
                className="btn-add-catalog-course"
                onClick={goNext}
                disabled={busy || loading || !!loadError || pendingIds.length > 0}
              >
                {busy ? 'جاري الحفظ... ⏳' : 'التالي ←'}
              </button>
            ) : (
              <button type="button" className="btn-run-ai" onClick={handleStart} disabled={!canStart}>
                {busy ? 'جاري البدء... ⏳' : '🤖 تأكيد وابدأ الإنشاء'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
