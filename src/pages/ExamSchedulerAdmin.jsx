import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api from '../api/client';
import Sidebar from '../components/Sidebar';
import './ExamSchedulerAdmin.css';

const SCHEMA_VERSION = 1;

// حدود اليوم الامتحاني المسموحة (8:30 ص - 4:00 م)
const DAY_MIN_TIME = '08:30';
const DAY_MAX_TIME = '16:00';
const TIME_STEP_MINUTES = 30;

const WEEKDAY_OPTIONS = [
  { value: 1, label: 'الأحد' },
  { value: 2, label: 'الإثنين' },
  { value: 3, label: 'الثلاثاء' },
  { value: 4, label: 'الأربعاء' },
  { value: 5, label: 'الخميس' },
  { value: 6, label: 'الجمعة' },
  { value: 7, label: 'السبت' },
];

const EXAM_META = {
  MIDTERM: {
    pageTitle: '⚙️ جدولة الامتحانات النصفية الذكية',
    shortLabel: 'النصفي',
    profileKey: 'midterm',
  },
  FINAL: {
    pageTitle: '⚙️ جدولة الامتحانات النهائية الذكية',
    shortLabel: 'النهائي',
    profileKey: 'final',
  },
};

const STATUS_META = {
  NOT_CREATED: { label: 'لم يُنشأ بعد', className: 'is-empty' },
  DRAFT: { label: 'مسودة غير منشورة', className: 'is-draft' },
  PUBLISHED: { label: 'منشور للطلاب', className: 'is-published' },
};

const getErrorMessage = (err, fallback) =>
  err?.response?.data?.message ||
  err?.response?.data?.error ||
  err?.message ||
  fallback;

// تبدأ الحقول المطلوبة فاضية حتى لا يتفعل زر التوليد قبل تعبئة التفضيلات
const createEmptySettings = (nextType) => ({
  start_date: '',
  end_date: '',
  duration_minutes: '',
  day_start: '',
  day_end: '',
  break_minutes: '',
  weekdays_off: [6, 7],
  dates_off: [],
  max_exams_per_day: '',
  rooms_busy_with_lectures: nextType === 'MIDTERM',
});

const parseDateLocal = (dateStr) => {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
};

const toDateStrLocal = (dt) => {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const parseTimeToMinutes = (hhmm) => {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
};

const formatMinutesToHHMM = (mins) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const formatTime12Ar = (hhmm) => {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm || '';
  const h24 = Math.floor(mins / 60);
  const m = String(mins % 60).padStart(2, '0');
  const suffix = h24 >= 12 ? 'م' : 'ص';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m} ${suffix}`;
};

const formatTimeRange12Ar = (range) => {
  if (!range || !range.includes('-')) return range || '';
  const [start, end] = range.split('-').map((s) => s.trim());
  if (parseTimeToMinutes(start) === null || parseTimeToMinutes(end) === null) {
    return range;
  }
  return `${formatTime12Ar(start)} - ${formatTime12Ar(end)}`;
};

const DAY_MIN_MINUTES = parseTimeToMinutes(DAY_MIN_TIME);
const DAY_MAX_MINUTES = parseTimeToMinutes(DAY_MAX_TIME);

const TIME_OPTIONS = (() => {
  const options = [];
  for (let m = DAY_MIN_MINUTES; m <= DAY_MAX_MINUTES; m += TIME_STEP_MINUTES) {
    const value = formatMinutesToHHMM(m);
    options.push({
      value,
      minutes: m,
      label: formatTime12Ar(value),
    });
  }
  return options;
})();

const START_TIME_OPTIONS = TIME_OPTIONS.filter((opt) => opt.minutes < DAY_MAX_MINUTES);
const END_TIME_OPTIONS = TIME_OPTIONS.filter((opt) => opt.minutes > DAY_MIN_MINUTES);

const isBlank = (val) => val === '' || val === null || val === undefined;

const getMissingFields = (settings) => {
  const missing = [];
  if (!settings.start_date) missing.push('تاريخ البداية');
  if (!settings.end_date) missing.push('تاريخ النهاية');
  if (isBlank(settings.duration_minutes)) missing.push('مدة الامتحان');
  if (isBlank(settings.break_minutes)) missing.push('الاستراحة');
  if (!settings.day_start) missing.push('بداية اليوم');
  if (!settings.day_end) missing.push('نهاية اليوم');
  if (isBlank(settings.max_exams_per_day)) missing.push('الحد الأعلى باليوم');
  return missing;
};

const computeDailySlots = (settings) => {
  if (
    isBlank(settings.duration_minutes) ||
    isBlank(settings.break_minutes) ||
    !settings.day_start ||
    !settings.day_end
  ) {
    return { slots: [], leftoverMinutes: 0 };
  }

  const startMin = parseTimeToMinutes(settings.day_start);
  const endMin = parseTimeToMinutes(settings.day_end);
  const duration = Number(settings.duration_minutes);
  const breakMin = Number(settings.break_minutes);

  if (
    startMin === null ||
    endMin === null ||
    startMin < DAY_MIN_MINUTES ||
    endMin > DAY_MAX_MINUTES ||
    endMin <= startMin ||
    !Number.isFinite(duration) ||
    duration < 1 ||
    !Number.isFinite(breakMin) ||
    breakMin < 0
  ) {
    return { slots: [], leftoverMinutes: 0 };
  }

  const slots = [];
  let cursor = startMin;
  while (cursor + duration <= endMin && slots.length < 100) {
    slots.push({
      start: formatMinutesToHHMM(cursor),
      end: formatMinutesToHHMM(cursor + duration),
    });
    cursor += duration + breakMin;
  }

  const lastEnd =
    slots.length > 0 ? parseTimeToMinutes(slots[slots.length - 1].end) : startMin;

  return {
    slots,
    leftoverMinutes: Math.max(0, endMin - lastEnd),
  };
};

const countAvailableDays = (settings) => {
  const start = parseDateLocal(settings.start_date);
  const end = parseDateLocal(settings.end_date);
  if (!start || !end || end < start) return { count: 0, rangeTooLarge: false };

  const diffDays = Math.round((end.getTime() - start.getTime()) / 86400000);
  if (diffDays > 366) return { count: 0, rangeTooLarge: true };

  const offWeekdays = new Set(settings.weekdays_off);
  const offDates = new Set(settings.dates_off);

  let count = 0;
  const cursor = new Date(start.getTime());
  while (cursor <= end) {
    // 1 = الأحد ... 6 = الجمعة، 7 = السبت
    const weekdayNum = cursor.getDay() + 1;
    if (!offWeekdays.has(weekdayNum) && !offDates.has(toDateStrLocal(cursor))) {
      count += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return { count, rangeTooLarge: false };
};

const validateSettings = (settings, slotInfo, dayInfo, missingFields) => {
  if (missingFields.length > 0) {
    return `يرجى تعبئة: ${missingFields.join('، ')}.`;
  }

  const start = parseDateLocal(settings.start_date);
  const end = parseDateLocal(settings.end_date);
  if (!start || !end) return 'يرجى تحديد تاريخ بداية ونهاية فترة الامتحانات.';
  if (end < start) return 'تاريخ النهاية لا يمكن أن يكون قبل تاريخ البداية.';
  if (dayInfo.rangeTooLarge) return 'فترة الامتحانات المختارة طويلة جداً (تتجاوز سنة).';

  const duration = Number(settings.duration_minutes);
  if (!Number.isInteger(duration) || duration < 15) {
    return 'مدة الامتحان يجب أن تكون رقماً صحيحاً (15 دقيقة على الأقل).';
  }

  const breakMin = Number(settings.break_minutes);
  if (!Number.isInteger(breakMin) || breakMin < 0) {
    return 'مدة الاستراحة يجب أن تكون صفراً أو رقماً موجباً صحيحاً.';
  }

  const dayStart = parseTimeToMinutes(settings.day_start);
  const dayEnd = parseTimeToMinutes(settings.day_end);
  if (dayStart === null || dayEnd === null) {
    return 'يرجى تحديد وقت بداية ونهاية اليوم الامتحاني.';
  }
  if (dayStart < DAY_MIN_MINUTES) {
    return `بداية اليوم الامتحاني لا يمكن أن تكون أبكر من ${formatTime12Ar(DAY_MIN_TIME)}.`;
  }
  if (dayEnd > DAY_MAX_MINUTES) {
    return `نهاية اليوم الامتحاني لا يمكن أن تكون بعد ${formatTime12Ar(DAY_MAX_TIME)}.`;
  }
  if (dayEnd <= dayStart) {
    return 'وقت نهاية اليوم الامتحاني يجب أن يكون بعد وقت البداية.';
  }

  if (slotInfo.slots.length === 0) {
    return 'الوقت اليومي المحدد لا يكفي لعقد امتحان واحد بالمدة المختارة.';
  }

  const maxPerDay = Number(settings.max_exams_per_day);
  if (!Number.isInteger(maxPerDay) || maxPerDay < 1) {
    return 'الحد الأعلى للامتحانات باليوم يجب أن يكون 1 على الأقل.';
  }

  if (settings.weekdays_off.length >= 7) {
    return 'لا يمكن تعطيل جميع أيام الأسبوع السبعة.';
  }

  if (dayInfo.count === 0) {
    return 'لا يوجد أي يوم امتحاني متاح بعد استثناء العطل الأسبوعية والرسمية.';
  }

  return '';
};

export default function ExamSchedulerAdmin() {
  const [examData, setExamData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [settings, setSettings] = useState(() => createEmptySettings('MIDTERM'));
  const [newOffDate, setNewOffDate] = useState('');
  const [prefError, setPrefError] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const [isScheduling, setIsScheduling] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const prevNextTypeRef = useRef(undefined);

  const fetchExams = useCallback(async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
      setLoadError('');
    }
    try {
      const response = await api.get('/admin/exams');
      setExamData(response.data);
    } catch (err) {
      const message = getErrorMessage(err, 'تعذر تحميل بيانات جدول الامتحانات.');
      if (silent) {
        setActionError(message);
      } else {
        setLoadError(message);
      }
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  // إعادة ضبط التفضيلات تلقائياً فقط عند تغيّر نوع الامتحان القادم (أول تحميل أو بعد الانتقال من النصفي للنهائي)
  useEffect(() => {
    if (!examData) return;
    if (prevNextTypeRef.current !== examData.nextType) {
      prevNextTypeRef.current = examData.nextType;
      if (examData.nextType) {
        setSettings(createEmptySettings(examData.nextType));
        setNewOffDate('');
        setPrefError('');
      }
    }
  }, [examData]);

  const currentType = examData?.type ?? null;
  const currentTypeLabel = examData?.typeLabel ?? null;
  const nextType = examData?.nextType ?? null;
  const nextTypeLabel = examData?.nextTypeLabel ?? null;
  const currentStatus = examData?.status ?? 'NOT_CREATED';
  const semesterLabel = examData?.semester?.label ?? '';
  const exams = examData?.exams ?? [];

  const nextMeta = nextType ? EXAM_META[nextType] : null;
  const statusMeta = STATUS_META[currentStatus] || STATUS_META.NOT_CREATED;
  const pageTitle = nextMeta ? nextMeta.pageTitle : '⚙️ إدارة جداول الامتحانات';

  const missingFields = useMemo(() => getMissingFields(settings), [settings]);
  const slotInfo = useMemo(() => computeDailySlots(settings), [settings]);
  const dayInfo = useMemo(() => countAvailableDays(settings), [settings]);
  const validationError = useMemo(
    () => validateSettings(settings, slotInfo, dayInfo, missingFields),
    [settings, slotInfo, dayInfo, missingFields]
  );
  const isReadyToGenerate = Boolean(nextMeta) && !validationError;

  const hasSlotInputsFilled =
    !isBlank(settings.duration_minutes) &&
    !isBlank(settings.break_minutes) &&
    Boolean(settings.day_start) &&
    Boolean(settings.day_end);

  const currentStartMin = parseTimeToMinutes(settings.day_start);
  const currentEndMin = parseTimeToMinutes(settings.day_end);

  const updateSettings = (updater) => {
    setPrefError('');
    setSettings((prev) =>
      typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
    );
  };

  const handleStartDateChange = (value) => {
    if (!value) {
      updateSettings({ start_date: '' });
      return;
    }
    const nextStart = parseDateLocal(value);
    const currentEnd = parseDateLocal(settings.end_date);
    if (nextStart && currentEnd && nextStart > currentEnd) {
      setPrefError('تاريخ بداية الامتحانات لا يمكن أن يكون بعد تاريخ النهاية.');
      return;
    }
    updateSettings({ start_date: value });
  };

  const handleEndDateChange = (value) => {
    if (!value) {
      updateSettings({ end_date: '' });
      return;
    }
    const nextEnd = parseDateLocal(value);
    const currentStart = parseDateLocal(settings.start_date);
    if (nextEnd && currentStart && nextEnd < currentStart) {
      setPrefError('تاريخ نهاية الامتحانات لا يمكن أن يكون قبل تاريخ البداية.');
      return;
    }
    updateSettings({ end_date: value });
  };

  const handleDayStartChange = (value) => {
    const startMin = parseTimeToMinutes(value);
    if (startMin === null || startMin < DAY_MIN_MINUTES || startMin >= DAY_MAX_MINUTES) {
      setPrefError(
        `بداية اليوم الامتحاني يجب أن تكون بين ${formatTime12Ar(DAY_MIN_TIME)} و3:30 م.`
      );
      return;
    }
    if (currentEndMin !== null && startMin >= currentEndMin) {
      setPrefError('وقت بداية اليوم الامتحاني يجب أن يكون قبل وقت النهاية.');
      return;
    }
    updateSettings({ day_start: value });
  };

  const handleDayEndChange = (value) => {
    const endMin = parseTimeToMinutes(value);
    if (endMin === null || endMin <= DAY_MIN_MINUTES || endMin > DAY_MAX_MINUTES) {
      setPrefError(
        `نهاية اليوم الامتحاني يجب أن تكون بين 9:00 ص و${formatTime12Ar(DAY_MAX_TIME)}.`
      );
      return;
    }
    if (currentStartMin !== null && endMin <= currentStartMin) {
      setPrefError('وقت نهاية اليوم الامتحاني يجب أن يكون بعد وقت البداية.');
      return;
    }
    updateSettings({ day_end: value });
  };

  const handleNumberChange = (field, rawValue) => {
    if (rawValue === '') {
      updateSettings({ [field]: '' });
      return;
    }
    const parsed = parseInt(rawValue, 10);
    if (!Number.isNaN(parsed)) {
      updateSettings({ [field]: parsed });
    }
  };

  const handleToggleWeekday = (dayValue) => {
    updateSettings((prev) => {
      const exists = prev.weekdays_off.includes(dayValue);
      const next = exists
        ? prev.weekdays_off.filter((d) => d !== dayValue)
        : [...prev.weekdays_off, dayValue].sort((a, b) => a - b);
      return { ...prev, weekdays_off: next };
    });
  };

  const handleAddOffDate = () => {
    if (!newOffDate) return;
    if (settings.dates_off.includes(newOffDate)) {
      setPrefError(`التاريخ ${newOffDate} مضاف مسبقاً إلى قائمة العطل.`);
      return;
    }
    updateSettings((prev) => ({
      ...prev,
      dates_off: [...prev.dates_off, newOffDate].sort(),
    }));
    setNewOffDate('');
  };

  const handleRemoveOffDate = (dateToRemove) => {
    updateSettings((prev) => ({
      ...prev,
      dates_off: prev.dates_off.filter((d) => d !== dateToRemove),
    }));
  };

  const isOffDateOutOfRange = (dateStr) => {
    const d = parseDateLocal(dateStr);
    const s = parseDateLocal(settings.start_date);
    const e = parseDateLocal(settings.end_date);
    if (!d || !s || !e) return false;
    return d < s || d > e;
  };

  const handleRunExamAi = async () => {
    if (isScheduling || !isReadyToGenerate || !nextMeta) {
      setPrefError(validationError || 'يرجى تعبئة جميع التفضيلات المطلوبة أولاً.');
      setFeedbackMsg('');
      return;
    }

    const payload = {
      schema_version: SCHEMA_VERSION,
      profiles: {
        [nextMeta.profileKey]: {
          start_date: settings.start_date,
          end_date: settings.end_date,
          duration_minutes: Number(settings.duration_minutes),
          day_start: settings.day_start,
          day_end: settings.day_end,
          break_minutes: Number(settings.break_minutes),
          weekdays_off: [...new Set(settings.weekdays_off)].sort((a, b) => a - b),
          dates_off: [...new Set(settings.dates_off)].sort(),
          max_exams_per_day: Number(settings.max_exams_per_day),
          rooms_busy_with_lectures: Boolean(settings.rooms_busy_with_lectures),
        },
      },
    };

    setPrefError('');
    setActionError('');
    setFeedbackMsg('');
    setIsScheduling(true);

    try {
      const response = await api.post('/admin/exams/generate', payload);
      setFeedbackMsg(
        response.data?.message || `🎯 تم توليد جدول ${nextTypeLabel} بنجاح.`
      );
      await fetchExams(true);
    } catch (err) {
      const status = err?.response?.status ?? err?.status;
      if (status === 404) {
        console.log('Exam Scheduler Payload (ready for POST /admin/exams/generate):', payload);
        setActionError(
          'مسار التوليد (POST /admin/exams/generate) غير مضاف في routes/admin.js بعد — تم حفظ الطلب بالـ console للمطابقة.'
        );
      } else {
        setActionError(getErrorMessage(err, 'تعذر توليد جدول الامتحانات.'));
      }
    } finally {
      setIsScheduling(false);
    }
  };

  const handlePublishToggle = async (action) => {
    if (isUpdatingStatus || !currentType) return;
    setActionError('');
    setFeedbackMsg('');
    setIsUpdatingStatus(true);

    const path =
      action === 'publish' ? '/admin/exams/publish' : '/admin/exams/unpublish';

    try {
      const response = await api.patch(path);
      setFeedbackMsg(response.data?.message || 'تم تحديث حالة جدول الامتحانات.');
      await fetchExams(true);
    } catch (err) {
      setActionError(getErrorMessage(err, 'تعذر تحديث حالة النشر.'));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="admin" />

      <main className="main-content-area">
        <div className="exam-admin-container">

          <div className="admin-header-row">
            <div>
              <h1 className="admin-page-title">{pageTitle}</h1>
              <p className="admin-page-subtitle">
                {semesterLabel
                  ? `${semesterLabel} — اضبط إعدادات الدورة القادمة ثم وزّع مواعيد وقاعات الامتحانات دون تضارب`
                  : 'اضبط إعدادات الدورة القادمة ثم وزّع مواعيد وقاعات الامتحانات لتجنب التضارب الزمني للطلاب'}
              </p>
            </div>
          </div>

          {feedbackMsg && (
            <div className="exam-pref-feedback" role="status">
              {feedbackMsg}
            </div>
          )}

          {actionError && (
            <div className="exam-pref-error" role="alert">
              ⚠️ {actionError}
            </div>
          )}

          {isLoading ? (
            <div className="admin-card exam-state-box">
              جاري تحميل بيانات جدول الامتحانات... ⏳
            </div>
          ) : loadError ? (
            <div className="admin-card exam-state-box is-error">
              <p>⚠️ {loadError}</p>
              <button
                type="button"
                className="exam-pref-btn-add"
                onClick={() => fetchExams()}
              >
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <>
              {/* كارت التفضيلات — يظهر فقط إذا بقي نوع امتحان غير مولّد لهذا الفصل */}
              {nextMeta ? (
                <section
                  className="admin-card exam-prefs-card"
                  aria-label="إعدادات توليد جدول الامتحانات"
                >
                  <div className="card-header-styled exam-prefs-header">
                    <div>
                      <h3>🛠️ إعدادات توليد الجدول القادم</h3>
                      <span className="card-subtitle">
                        {currentType === null ? (
                          <>
                            لا يوجد جدول امتحانات منشأ لهذا الفصل بعد — يتم الآن إعداد:{' '}
                            <strong>{nextTypeLabel}</strong> تلقائياً
                          </>
                        ) : (
                          <>
                            آخر جدول حالي: <strong>{currentTypeLabel}</strong> (
                            {statusMeta.label}) — يتم الآن إعداد:{' '}
                            <strong>{nextTypeLabel}</strong> تلقائياً
                          </>
                        )}
                      </span>
                    </div>

                    <span className="exam-pref-auto-badge">{nextTypeLabel}</span>
                  </div>

                  {prefError && (
                    <div className="exam-pref-error" role="alert">
                      ⚠️ {prefError}
                    </div>
                  )}

                  <div className="exam-pref-body">
                    {/* 1. الفترة والتوقيت */}
                    <div className="exam-pref-section">
                      <h4 className="exam-pref-section-title">
                        <span className="exam-pref-step">1</span>
                        الفترة والتوقيت
                      </h4>

                      <div className="exam-pref-grid">
                        <div className="exam-pref-field">
                          <label htmlFor="pref-start-date">تاريخ بداية الامتحانات</label>
                          <input
                            id="pref-start-date"
                            type="date"
                            dir="ltr"
                            max={settings.end_date || undefined}
                            value={settings.start_date}
                            onChange={(e) => handleStartDateChange(e.target.value)}
                          />
                        </div>

                        <div className="exam-pref-field">
                          <label htmlFor="pref-end-date">تاريخ نهاية الامتحانات</label>
                          <input
                            id="pref-end-date"
                            type="date"
                            dir="ltr"
                            min={settings.start_date || undefined}
                            value={settings.end_date}
                            onChange={(e) => handleEndDateChange(e.target.value)}
                          />
                        </div>

                        <div className="exam-pref-field">
                          <label htmlFor="pref-duration">مدة الامتحان (دقيقة)</label>
                          <input
                            id="pref-duration"
                            type="number"
                            min="15"
                            step="5"
                            placeholder={nextType === 'MIDTERM' ? 'مثال: 60' : 'مثال: 90'}
                            value={settings.duration_minutes}
                            onChange={(e) =>
                              handleNumberChange('duration_minutes', e.target.value)
                            }
                          />
                        </div>

                        <div className="exam-pref-field">
                          <label htmlFor="pref-break">
                            الاستراحة بين الامتحانات (دقيقة)
                          </label>
                          <input
                            id="pref-break"
                            type="number"
                            min="0"
                            step="5"
                            placeholder="مثال: 0"
                            value={settings.break_minutes}
                            onChange={(e) =>
                              handleNumberChange('break_minutes', e.target.value)
                            }
                          />
                        </div>

                        <div className="exam-pref-field">
                          <label htmlFor="pref-day-start">
                            بداية اليوم الامتحاني
                            <span className="exam-pref-label-hint"> (من 8:30 ص)</span>
                          </label>
                          <select
                            id="pref-day-start"
                            className={!settings.day_start ? 'is-empty' : ''}
                            value={settings.day_start}
                            onChange={(e) => handleDayStartChange(e.target.value)}
                          >
                            <option value="" disabled>
                              -- اختر وقت البداية --
                            </option>
                            {START_TIME_OPTIONS.map((opt) => (
                              <option
                                key={opt.value}
                                value={opt.value}
                                disabled={
                                  currentEndMin !== null && opt.minutes >= currentEndMin
                                }
                              >
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="exam-pref-field">
                          <label htmlFor="pref-day-end">
                            نهاية اليوم الامتحاني
                            <span className="exam-pref-label-hint"> (حتى 4:00 م)</span>
                          </label>
                          <select
                            id="pref-day-end"
                            className={!settings.day_end ? 'is-empty' : ''}
                            value={settings.day_end}
                            onChange={(e) => handleDayEndChange(e.target.value)}
                          >
                            <option value="" disabled>
                              -- اختر وقت النهاية --
                            </option>
                            {END_TIME_OPTIONS.map((opt) => (
                              <option
                                key={opt.value}
                                value={opt.value}
                                disabled={
                                  currentStartMin !== null &&
                                  opt.minutes <= currentStartMin
                                }
                              >
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="exam-pref-field">
                          <label htmlFor="pref-max-per-day">
                            الحد الأعلى للامتحانات باليوم
                          </label>
                          <input
                            id="pref-max-per-day"
                            type="number"
                            min="1"
                            max="10"
                            placeholder="مثال: 2"
                            value={settings.max_exams_per_day}
                            onChange={(e) =>
                              handleNumberChange('max_exams_per_day', e.target.value)
                            }
                          />
                        </div>
                      </div>

                      <div className="exam-pref-slots-preview">
                        <span className="exam-pref-slots-label">
                          الفترات اليومية ({slotInfo.slots.length}):
                        </span>
                        {!hasSlotInputsFilled ? (
                          <small className="exam-pref-pending-note">
                            أكمل المدة، الاستراحة، وبداية ونهاية اليوم لعرض الفترات اليومية تلقائياً.
                          </small>
                        ) : slotInfo.slots.length > 0 ? (
                          <>
                            <div className="exam-pref-slots-list">
                              {slotInfo.slots.map((s) => (
                                <span
                                  key={`${s.start}-${s.end}`}
                                  className="exam-pref-slot-pill"
                                >
                                  {formatTime12Ar(s.start)} - {formatTime12Ar(s.end)}
                                </span>
                              ))}
                            </div>
                            {slotInfo.leftoverMinutes > 0 && (
                              <small className="exam-pref-leftover-note">
                                يتبقى {slotInfo.leftoverMinutes} دقيقة آخر اليوم لا تكفي لامتحان إضافي.
                              </small>
                            )}
                          </>
                        ) : (
                          <small className="exam-pref-leftover-note">
                            الوقت المحدد لا يكفي لعقد امتحان واحد بالمدة المختارة.
                          </small>
                        )}
                      </div>
                    </div>

                    {/* 2. القاعات وأيام العطل */}
                    <div className="exam-pref-section">
                      <h4 className="exam-pref-section-title">
                        <span className="exam-pref-step">2</span>
                        القاعات وأيام العطل
                      </h4>

                      <label className="exam-pref-toggle-row" htmlFor="pref-rooms-busy">
                        <div className="exam-pref-toggle-text">
                          <strong>اعتبار القاعات مشغولة بالمحاضرات العادية</strong>
                          <span>
                            {settings.rooms_busy_with_lectures
                              ? 'مفعّل: المحاضرات مستمرة، وسيُحجز فقط من القاعات الفاضية.'
                              : 'غير مفعّل: جميع القاعات متاحة للامتحانات.'}
                          </span>
                        </div>
                        <span className="exam-pref-switch">
                          <input
                            id="pref-rooms-busy"
                            type="checkbox"
                            checked={settings.rooms_busy_with_lectures}
                            onChange={(e) =>
                              updateSettings({
                                rooms_busy_with_lectures: e.target.checked,
                              })
                            }
                          />
                          <span className="exam-pref-slider" />
                        </span>
                      </label>

                      <div className="exam-pref-subrow">
                        <span className="exam-pref-sublabel">
                          أيام العطلة الأسبوعية المستثناة:
                        </span>
                        <div className="exam-pref-weekdays">
                          {WEEKDAY_OPTIONS.map((day) => {
                            const isOff = settings.weekdays_off.includes(day.value);
                            return (
                              <button
                                key={day.value}
                                type="button"
                                aria-pressed={isOff}
                                className={`exam-pref-day-pill ${isOff ? 'is-off' : ''}`}
                                onClick={() => handleToggleWeekday(day.value)}
                              >
                                {day.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="exam-pref-subrow">
                        <span className="exam-pref-sublabel">
                          تواريخ عطل رسمية / استثناءات إضافية (اختياري):
                        </span>
                        <div className="exam-pref-inline-input">
                          <input
                            type="date"
                            dir="ltr"
                            min={settings.start_date || undefined}
                            max={settings.end_date || undefined}
                            value={newOffDate}
                            onChange={(e) => setNewOffDate(e.target.value)}
                            aria-label="إضافة تاريخ عطلة رسمية"
                          />
                          <button
                            type="button"
                            className="exam-pref-btn-add"
                            onClick={handleAddOffDate}
                            disabled={!newOffDate}
                          >
                            + إضافة عطلة
                          </button>
                        </div>

                        {settings.dates_off.length > 0 && (
                          <div className="exam-pref-chips">
                            {settings.dates_off.map((dateStr) => {
                              const outOfRange = isOffDateOutOfRange(dateStr);
                              return (
                                <span
                                  key={dateStr}
                                  className={`exam-pref-chip ${
                                    outOfRange ? 'is-warning' : ''
                                  }`}
                                  title={
                                    outOfRange
                                      ? 'هذا التاريخ خارج نطاق البداية والنهاية الحالي'
                                      : undefined
                                  }
                                >
                                  <bdi dir="ltr">{dateStr}</bdi>
                                  {outOfRange ? ' (خارج الفترة)' : ''}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveOffDate(dateStr)}
                                    aria-label={`حذف العطلة ${dateStr}`}
                                  >
                                    ×
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* شريط زر التوليد أسفل التفضيلات */}
                  <div className="exam-prefs-footer">
                    <span
                      className={`exam-prefs-status ${isReadyToGenerate ? 'is-ready' : ''}`}
                    >
                      {isReadyToGenerate
                        ? `✅ جاهز للتوليد: ${dayInfo.count} أيام فعلية × ${slotInfo.slots.length} فترات يومياً`
                        : missingFields.length > 0
                        ? `أكمل التفضيلات لتفعيل الزر (المتبقي: ${missingFields.join('، ')})`
                        : `⚠️ ${validationError}`}
                    </span>

                    <button
                      type="button"
                      className="btn-run-ai"
                      onClick={handleRunExamAi}
                      disabled={isScheduling || !isReadyToGenerate}
                      title={
                        !isReadyToGenerate
                          ? validationError || 'أكمل جميع التفضيلات المطلوبة أولاً'
                          : undefined
                      }
                    >
                      {isScheduling
                        ? 'جاري بناء الجدول... ⏳'
                        : '📝 جدولة الامتحانات بالـ AI'}
                    </button>
                  </div>
                </section>
              ) : (
                <div className="admin-card exam-done-card">
                  <div>
                    <h3>✅ اكتملت جداول الامتحانات لهذا الفصل</h3>
                    <p>
                      تم إنشاء جدولي امتحانات منتصف الفصل والنهائية لـ{' '}
                      <strong>{semesterLabel}</strong>. يمكنك متابعة نشر أو إلغاء نشر
                      جدول {currentTypeLabel} من الأسفل.
                    </p>
                  </div>
                </div>
              )}

              {/* كارت الجدول الحالي من الباك إند */}
              <div className="admin-card">
                <div className="card-header-styled">
                  <div>
                    <h3>
                      📅{' '}
                      {currentTypeLabel
                        ? `جدول ${currentTypeLabel} (${semesterLabel})`
                        : `جدول الامتحانات (${semesterLabel})`}
                    </h3>
                    <span className="card-subtitle">
                      مفحوص وموزع أوتوماتيكياً لمنع تضارب الجداول
                    </span>
                  </div>

                  <div className="exam-action-group">
                    <span className={`exam-status-pill ${statusMeta.className}`}>
                      {statusMeta.label}
                    </span>

                    {currentType && currentStatus === 'DRAFT' && (
                      <button
                        type="button"
                        className="btn-approve-exams"
                        disabled={isUpdatingStatus}
                        onClick={() => handlePublishToggle('publish')}
                      >
                        {isUpdatingStatus
                          ? 'جاري الاعتماد...'
                          : '✅ اعتماد ونشر البرنامج'}
                      </button>
                    )}

                    {currentType && currentStatus === 'PUBLISHED' && (
                      <button
                        type="button"
                        className="btn-unpublish-exams"
                        disabled={isUpdatingStatus}
                        onClick={() => handlePublishToggle('unpublish')}
                      >
                        {isUpdatingStatus ? 'جاري التحديث...' : '↩️ إلغاء النشر'}
                      </button>
                    )}
                  </div>
                </div>

                {currentStatus === 'NOT_CREATED' || exams.length === 0 ? (
                  <div className="exam-state-box">
                    لا يوجد جدول امتحانات منشأ لهذا الفصل بعد. عبّئ التفضيلات بالأعلى
                    ثم اضغط على زر التوليد.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>رمز المادة</th>
                          <th>اسم المادة</th>
                          <th>تاريخ الامتحان</th>
                          <th>اليوم</th>
                          <th>الفترة الزمنية</th>
                          <th>القاعات المخصصة</th>
                          <th>عدد الطلاب</th>
                        </tr>
                      </thead>
                      <tbody>
                        {exams.map((exam) => (
                          <tr key={`${exam.code}-${exam.date}-${exam.time}`}>
                            <td>
                              <span className="code-tag">{exam.code}</span>
                            </td>
                            <td>
                              <strong>{exam.name}</strong>
                            </td>
                            <td>
                              <span className="date-badge">📅 {exam.date}</span>
                            </td>
                            <td>{exam.day}</td>
                            <td>
                              <span className="time-tag">
                                ⏰ {formatTimeRange12Ar(exam.time)}
                              </span>
                            </td>
                            <td>
                              <span className="room-tag">
                                🏛️ {exam.rooms || 'غير محددة'}
                              </span>
                            </td>
                            <td>
                              <span className="students-badge">
                                👥 {exam.students}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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