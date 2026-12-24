import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';
import './DoctorSchedule.css';

const DAYS_LIST = [
  { dayOfWeek: 0, key: 'sunday', label: 'الأحد' },
  { dayOfWeek: 1, key: 'monday', label: 'الإثنين' },
  { dayOfWeek: 2, key: 'tuesday', label: 'الثلاثاء' },
  { dayOfWeek: 3, key: 'wednesday', label: 'الأربعاء' },
  { dayOfWeek: 4, key: 'thursday', label: 'الخميس' },
];

const SLOT_ORDINAL_NAMES = [
  'الفترة الأولى',
  'الفترة الثانية',
  'الفترة الثالثة',
  'الفترة الرابعة',
  'الفترة الخامسة',
];

const DAY_CHAR_TO_KEY = {
  'ح': 'sunday',
  'ن': 'monday',
  'ث': 'tuesday',
  'ر': 'wednesday',
  'خ': 'thursday',
};

const WORK_START_MINUTES = 8 * 60;  // 08:00 ص
const WORK_END_MINUTES = 16 * 60;   // 04:00 م

function getApiErrorMessage(err, fallback) {
  return (
    err?.message ||
    err?.data?.message ||
    err?.response?.data?.message ||
    fallback
  );
}

function createEmptyOfficeSchedule() {
  return {
    sunday: { enabled: false, slots: [] },
    monday: { enabled: false, slots: [] },
    tuesday: { enabled: false, slots: [] },
    wednesday: { enabled: false, slots: [] },
    thursday: { enabled: false, slots: [] },
  };
}

const timeToMinutes = (timeStr) => {
  if (!timeStr || !timeStr.includes(':')) return null;
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
};

const minutesToTime = (totalMinutes) => {
  const clamped = Math.max(WORK_START_MINUTES, Math.min(WORK_END_MINUTES, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const formatTime12h = (time24) => {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  let hours = parseInt(hStr, 10);
  const suffix = hours >= 12 ? 'م' : 'ص';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${mStr} ${suffix}`;
};

const formatMinutes12h = (mins) => formatTime12h(minutesToTime(mins));

const parseLectureEndpointToMinutes = (timePart) => {
  if (!timePart) return null;
  const cleaned = timePart.trim().toUpperCase();
  const isPM = cleaned.includes('PM') || cleaned.includes('م');
  const isAM = cleaned.includes('AM') || cleaned.includes('ص');
  const numericOnly = cleaned.replace(/[^\d:]/g, '');
  const [hStr, mStr] = numericOnly.split(':');
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr || '0', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;

  if (isPM && h < 12) h += 12;
  else if (isAM && h === 12) h = 0;
  else if (!isPM && !isAM && h >= 1 && h <= 7) {
    h += 12;
  }

  return h * 60 + m;
};

const parseLectureTimeRange = (rangeStr) => {
  if (!rangeStr || !rangeStr.includes('-')) return null;
  const [startPart, endPart] = rangeStr.split('-');
  const start = parseLectureEndpointToMinutes(startPart);
  const end = parseLectureEndpointToMinutes(endPart);
  if (start === null || end === null) return null;
  return { start, end };
};

const getSectionDayKeys = (daysStr) => {
  if (!daysStr) return [];
  const keys = new Set();

  if (daysStr.includes('الأحد') || daysStr.includes('الاحد')) keys.add('sunday');
  if (daysStr.includes('الإثنين') || daysStr.includes('الاثنين')) keys.add('monday');
  if (daysStr.includes('الثلاثاء')) keys.add('tuesday');
  if (daysStr.includes('الأربعاء') || daysStr.includes('الاربعاء')) keys.add('wednesday');
  if (daysStr.includes('الخميس')) keys.add('thursday');

  daysStr.split(/[\s\-،,/]+/).forEach((tok) => {
    if (DAY_CHAR_TO_KEY[tok]) {
      keys.add(DAY_CHAR_TO_KEY[tok]);
    }
  });

  return Array.from(keys);
};

const getLecturesForDay = (dayKey, sections, backendLecturesByDay = null) => {
  if (backendLecturesByDay && Array.isArray(backendLecturesByDay[dayKey])) {
    return backendLecturesByDay[dayKey]
      .map((lec) => {
        const range = parseLectureTimeRange(lec.time);
        return range
          ? {
              courseName: lec.label || 'محاضرة',
              sectionNum: '',
              startMins: range.start,
              endMins: range.end,
            }
          : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.startMins - b.startMins);
  }

  return (sections || [])
    .filter((sec) => getSectionDayKeys(sec.days).includes(dayKey))
    .map((sec) => {
      const range = parseLectureTimeRange(sec.time);
      return range ? { ...sec, startMins: range.start, endMins: range.end } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.startMins - b.startMins);
};

const findFirstAvailableSlot = (dayKey, existingSlots, sections, backendLecturesByDay = null) => {
  const dayLectures = getLecturesForDay(dayKey, sections, backendLecturesByDay);
  const busyIntervals = [
    ...dayLectures.map((l) => ({ start: l.startMins, end: l.endMins })),
    ...existingSlots
      .map((s) => ({ start: timeToMinutes(s.from), end: timeToMinutes(s.to) }))
      .filter((r) => r.start !== null && r.end !== null),
  ];

  for (let start = WORK_START_MINUTES; start <= WORK_END_MINUTES - 60; start += 30) {
    const end = start + 60;
    if (!busyIntervals.some((b) => start < b.end && b.start < end)) {
      return { from: minutesToTime(start), to: minutesToTime(end) };
    }
  }

  for (let start = WORK_START_MINUTES; start <= WORK_END_MINUTES - 30; start += 30) {
    const end = start + 30;
    if (!busyIntervals.some((b) => start < b.end && b.start < end)) {
      return { from: minutesToTime(start), to: minutesToTime(end) };
    }
  }

  return null;
};

const buildOfficeHoursSummary = (schedule) => {
  const activeDays = DAYS_LIST.filter(
    (d) => schedule[d.key]?.enabled && schedule[d.key]?.slots?.length > 0
  );

  if (activeDays.length === 0) {
    return 'لا توجد ساعات مكتبية محددة حالياً';
  }

  return activeDays
    .map((day) => {
      const sortedSlots = [...schedule[day.key].slots].sort(
        (a, b) => (timeToMinutes(a.from) || 0) - (timeToMinutes(b.from) || 0)
      );
      const slotsText = sortedSlots
        .map((s) => `${formatTime12h(s.from)} - ${formatTime12h(s.to)}`)
        .join(' ، ');
      return `${day.label} (${slotsText})`;
    })
    .join(' | ');
};

const formatOfficeHoursFromApi = (list) => {
  if (!Array.isArray(list) || list.length === 0) {
    return 'لا توجد ساعات مكتبية محددة حالياً';
  }
  const grouped = new Map();
  for (const item of list) {
    const day = item.day || '';
    const arr = grouped.get(day) || [];
    arr.push(item.time);
    grouped.set(day, arr);
  }
  return Array.from(grouped.entries())
    .map(([day, times]) => `${day} (${times.join(' ، ')})`)
    .join(' | ');
};

const validateOfficeSchedule = (schedule, sections, backendLecturesByDay = null) => {
  const invalidSlotIds = new Set();

  for (const day of DAYS_LIST) {
    const dayData = schedule[day.key];
    if (!dayData || !dayData.enabled) continue;

    if (!dayData.slots || dayData.slots.length === 0) {
      return {
        isValid: false,
        errorMessage: `⚠️ يوم ${day.label} مفعّل ولكن لا يحتوي على أي فترة زمنية. أضف فترة أو أوقف تفعيل اليوم.`,
        invalidSlotIds,
      };
    }

    const dayLectures = getLecturesForDay(day.key, sections, backendLecturesByDay);

    for (let i = 0; i < dayData.slots.length; i++) {
      const slot = dayData.slots[i];
      const slotTitle = SLOT_ORDINAL_NAMES[i] || `الفترة ${i + 1}`;
      const startMins = timeToMinutes(slot.from);
      const endMins = timeToMinutes(slot.to);

      if (startMins === null || endMins === null) {
        invalidSlotIds.add(slot.id);
        return {
          isValid: false,
          errorMessage: `⚠️ يرجى تحديد وقت البداية والنهاية بشكل كامل في يوم ${day.label} (${slotTitle}).`,
          invalidSlotIds,
        };
      }

      if (endMins <= startMins) {
        invalidSlotIds.add(slot.id);
        return {
          isValid: false,
          errorMessage: `⚠️ خطأ في يوم ${day.label} (${slotTitle}): وقت النهاية يجب أن يكون بعد وقت البداية.`,
          invalidSlotIds,
        };
      }

      if (startMins < WORK_START_MINUTES || endMins > WORK_END_MINUTES) {
        invalidSlotIds.add(slot.id);
        return {
          isValid: false,
          errorMessage: `⚠️ الساعات المكتبية يجب أن تكون ضمن أوقات الدوام الجامعي (08:00 ص - 04:00 م).`,
          invalidSlotIds,
        };
      }

      const conflictingLecture = dayLectures.find(
        (lec) => startMins < lec.endMins && lec.startMins < endMins
      );
      if (conflictingLecture) {
        invalidSlotIds.add(slot.id);
        return {
          isValid: false,
          errorMessage: `⚠️ تعارض مع محاضرة (${conflictingLecture.courseName}) يوم ${day.label}.`,
          invalidSlotIds,
        };
      }

      for (let j = i + 1; j < dayData.slots.length; j++) {
        const other = dayData.slots[j];
        const otherStart = timeToMinutes(other.from);
        const otherEnd = timeToMinutes(other.to);
        if (
          otherStart !== null &&
          otherEnd !== null &&
          startMins < otherEnd &&
          otherStart < endMins
        ) {
          invalidSlotIds.add(slot.id);
          invalidSlotIds.add(other.id);
          return {
            isValid: false,
            errorMessage: `⚠️ يوجد تداخل زمني بين الفترات المكتبية في يوم ${day.label}.`,
            invalidSlotIds,
          };
        }
      }
    }
  }

  return { isValid: true, errorMessage: '', invalidSlotIds };
};

function mapOfficeHoursApiToSchedule(daysPayload) {
  const nextSchedule = createEmptyOfficeSchedule();
  const lecturesByDay = {
    sunday: [],
    monday: [],
    tuesday: [],
    wednesday: [],
    thursday: [],
  };

  if (!Array.isArray(daysPayload)) {
    return { schedule: nextSchedule, lecturesByDay };
  }

  for (const d of daysPayload) {
    const dayMeta = DAYS_LIST.find((item) => item.dayOfWeek === d.dayOfWeek);
    if (!dayMeta) continue;

    const periods = Array.isArray(d.periods) ? d.periods : [];
    nextSchedule[dayMeta.key] = {
      enabled: Boolean(d.available) && periods.length > 0,
      slots: periods.map((p, idx) => ({
        id: `${dayMeta.key}-${idx}-${p.start}-${p.end}`,
        from: p.start,
        to: p.end,
      })),
    };
    lecturesByDay[dayMeta.key] = Array.isArray(d.lectures) ? d.lectures : [];
  }

  return { schedule: nextSchedule, lecturesByDay };
}

function scheduleToPeriodsPayload(schedule) {
  const periods = [];
  for (const day of DAYS_LIST) {
    const dayData = schedule[day.key];
    if (!dayData?.enabled) continue;
    for (const slot of dayData.slots || []) {
      if (slot.from && slot.to) {
        periods.push({
          dayOfWeek: day.dayOfWeek,
          start: slot.from,
          end: slot.to,
        });
      }
    }
  }
  return periods;
}

export default function DoctorSchedule() {
  const [doctorInfo, setDoctorInfo] = useState(null);
  const [currentSemester, setCurrentSemester] = useState(null);
  const [currentStats, setCurrentStats] = useState({
    teachingHours: 0,
    sectionsCount: 0,
    studentsCount: 0,
  });
  const [currentSections, setCurrentSections] = useState([]);
  const [nextSemesterData, setNextSemesterData] = useState(null);

  const [officeHoursSummary, setOfficeHoursSummary] = useState(
    'لا توجد ساعات مكتبية محددة حالياً'
  );
  const [officeSchedule, setOfficeSchedule] = useState(createEmptyOfficeSchedule);
  const [backendLecturesByDay, setBackendLecturesByDay] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // نافذة كشف الطلبة
  const [selectedSection, setSelectedSection] = useState(null);
  const [rosterData, setRosterData] = useState(null);
  const [isRosterLoading, setIsRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState('');

  // نافذة الساعات المكتبية
  const [isOfficeModalOpen, setIsOfficeModalOpen] = useState(false);
  const [isOfficeLoading, setIsOfficeLoading] = useState(false);
  const [isSavingOffice, setIsSavingOffice] = useState(false);
  const [officeError, setOfficeError] = useState('');

  const fetchSchedule = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const { data } = await api.get('/instructor/schedule');
      setDoctorInfo(data?.instructor || null);
      setCurrentSemester(data?.current?.semester || null);
      setCurrentStats(
        data?.current?.stats || { teachingHours: 0, sectionsCount: 0, studentsCount: 0 }
      );
      setCurrentSections(
        Array.isArray(data?.current?.sections) ? data.current.sections : []
      );
      setNextSemesterData(data?.next || null);
      setOfficeHoursSummary(formatOfficeHoursFromApi(data?.officeHours));
    } catch (err) {
      setLoadError(getApiErrorMessage(err, 'تعذّر تحميل الجدول التدريسي.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const handleOpenRoster = async (sec) => {
    setSelectedSection(sec);
    setRosterData(null);
    setRosterError('');
    setIsRosterLoading(true);

    try {
      const { data } = await api.get(`/instructor/sections/${sec.sectionId}/students`);
      setRosterData(data);
    } catch (err) {
      setRosterError(getApiErrorMessage(err, 'تعذّر تحميل كشف الطلبة.'));
    } finally {
      setIsRosterLoading(false);
    }
  };

  const handleOpenOfficeModal = async () => {
    setOfficeError('');
    setIsOfficeModalOpen(true);
    setIsOfficeLoading(true);

    try {
      const { data } = await api.get('/instructor/office-hours');
      const mapped = mapOfficeHoursApiToSchedule(data?.days);
      setOfficeSchedule(mapped.schedule);
      setBackendLecturesByDay(mapped.lecturesByDay);
    } catch (err) {
      setOfficeError(getApiErrorMessage(err, 'تعذّر تحميل الساعات المكتبية.'));
    } finally {
      setIsOfficeLoading(false);
    }
  };

  const validationState = useMemo(
    () => validateOfficeSchedule(officeSchedule, currentSections, backendLecturesByDay),
    [officeSchedule, currentSections, backendLecturesByDay]
  );

  const handleToggleDay = (dayKey) => {
    setOfficeError('');
    setOfficeSchedule((prev) => {
      const currentDay = prev[dayKey] || { enabled: false, slots: [] };
      const nextEnabled = !currentDay.enabled;
      let nextSlots = currentDay.slots;

      if (nextEnabled && currentDay.slots.length === 0) {
        const freeSlot =
          findFirstAvailableSlot(dayKey, [], currentSections, backendLecturesByDay) || {
            from: '13:30',
            to: '14:30',
          };
        nextSlots = [{ id: `${dayKey}-${Date.now()}`, ...freeSlot }];
      }

      return {
        ...prev,
        [dayKey]: { enabled: nextEnabled, slots: nextSlots },
      };
    });
  };

  const handleAddSlot = (dayKey) => {
    setOfficeError('');
    const currentDay = officeSchedule[dayKey];
    if (!currentDay?.enabled) return;

    const freeSlot = findFirstAvailableSlot(
      dayKey,
      currentDay.slots,
      currentSections,
      backendLecturesByDay
    );
    if (!freeSlot) {
      const label = DAYS_LIST.find((d) => d.key === dayKey)?.label || '';
      setOfficeError(
        `⚠️ لا توجد أوقات فراغ متبقية يوم ${label} خارج أوقات المحاضرات والفترات المضافة.`
      );
      return;
    }

    setOfficeSchedule((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        slots: [...prev[dayKey].slots, { id: `${dayKey}-${Date.now()}`, ...freeSlot }],
      },
    }));
  };

  const handleTimeChange = (dayKey, slotId, field, value) => {
    setOfficeError('');
    setOfficeSchedule((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        slots: prev[dayKey].slots.map((slot) => {
          if (slot.id !== slotId) return slot;
          const updated = { ...slot, [field]: value };
          const startMins = timeToMinutes(updated.from);
          const endMins = timeToMinutes(updated.to);
          if (
            field === 'from' &&
            startMins !== null &&
            endMins !== null &&
            startMins >= endMins &&
            startMins < WORK_END_MINUTES
          ) {
            updated.to = minutesToTime(Math.min(startMins + 60, WORK_END_MINUTES));
          }
          return updated;
        }),
      },
    }));
  };

  const handleDeleteSlot = (dayKey, slotId) => {
    setOfficeError('');
    setOfficeSchedule((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        slots: prev[dayKey].slots.filter((s) => s.id !== slotId),
      },
    }));
  };

  const handleSaveOfficeHours = async () => {
    if (isSavingOffice) return;
    const check = validateOfficeSchedule(officeSchedule, currentSections, backendLecturesByDay);
    if (!check.isValid) {
      setOfficeError(check.errorMessage);
      return;
    }

    setIsSavingOffice(true);
    setOfficeError('');
    try {
      const periods = scheduleToPeriodsPayload(officeSchedule);
      const { data } = await api.put('/instructor/office-hours', { periods });
      setOfficeHoursSummary(buildOfficeHoursSummary(officeSchedule));
      setFeedbackMsg(data?.message || 'تم حفظ الساعات المكتبية بنجاح.');
      setIsOfficeModalOpen(false);
      await fetchSchedule();
    } catch (err) {
      setOfficeError(getApiErrorMessage(err, 'تعذّر حفظ الساعات المكتبية.'));
    } finally {
      setIsSavingOffice(false);
    }
  };

  const nextCourses = Array.isArray(nextSemesterData?.sections)
    ? nextSemesterData.sections
    : [];

  return (
    <div className="dashboard-layout" dir="rtl">
      <Sidebar userRole="doctor" />

      <main className="main-content-area" dir="rtl">
        <div className="doctor-schedule-page">
          {/* الترويسة */}
          <div className="admin-header-row">
            <div>
              <h1 className="admin-page-title">📅 الجدول التدريسي للفصل الحالي</h1>
              <p className="admin-page-subtitle">
                {doctorInfo?.name || 'عضو هيئة التدريس'}
                {doctorInfo?.department ? ` • ${doctorInfo.department}` : ''}
                {currentSemester?.label ? ` • ${currentSemester.label}` : ''}
              </p>
            </div>

            <button
              type="button"
              className="btn-print-schedule"
              onClick={() => window.print()}
              disabled={isLoading}
            >
              🖨️ طباعة الجدول
            </button>
          </div>

          {feedbackMsg && (
            <div className="doctor-save-banner" role="status">
              ✅ {feedbackMsg}
            </div>
          )}

          {isLoading ? (
            <div className="admin-card" aria-busy="true">
              <p>جاري تحميل الجدول التدريسي...</p>
            </div>
          ) : loadError ? (
            <div className="admin-card" role="alert" style={{ textAlign: 'center', padding: '28px 20px' }}>
              <p style={{ color: '#b91c1c', fontWeight: 700, marginBottom: '14px' }}>
                {loadError}
              </p>
              <button type="button" className="btn-print-schedule" onClick={fetchSchedule}>
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <>
              {/* شريط الإحصائيات السريعة */}
              <div className="doc-schedule-stats-grid">
                <div className="doc-stat-box">
                  <span className="stat-emoji">⏱️</span>
                  <div>
                    <small>العبء التدريسي الحالي</small>
                    <strong>{currentStats.teachingHours} ساعة معتمدة</strong>
                  </div>
                </div>

                <div className="doc-stat-box">
                  <span className="stat-emoji">📚</span>
                  <div>
                    <small>عدد الشعب المسندة</small>
                    <strong>{currentStats.sectionsCount} شعب دراسية</strong>
                  </div>
                </div>

                <div className="doc-stat-box">
                  <span className="stat-emoji">🎓</span>
                  <div>
                    <small>إجمالي الطلبة المسجلين</small>
                    <strong>{currentStats.studentsCount} طالب وطالبة</strong>
                  </div>
                </div>

                <div
                  className="doc-stat-box office-hours-card is-clickable"
                  onClick={handleOpenOfficeModal}
                  role="button"
                  tabIndex={0}
                  title="انقر لتعديل الساعات المكتبية"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenOfficeModal();
                    }
                  }}
                >
                  <span className="stat-emoji">🚪</span>
                  <div>
                    <small>الساعات المكتبية المعلنة ✏️</small>
                    <strong>{officeHoursSummary}</strong>
                  </div>
                </div>
              </div>

              {/* جدول الشعب التدريسية للفصل الحالي */}
              <div className="admin-card">
                <div className="table-responsive-wrapper">
                  <table className="doc-sections-table">
                    <thead>
                      <tr>
                        <th>رمز المادة</th>
                        <th>اسم المادة</th>
                        <th>الشعبة</th>
                        <th>الساعات</th>
                        <th>الأيام</th>
                        <th>الوقت</th>
                        <th>القاعة / المختبر</th>
                        <th>المسجلون</th>
                        <th>كشف الطلبة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentSections.length === 0 ? (
                        <tr>
                          <td colSpan={9} style={{ textAlign: 'center', padding: '20px' }}>
                            لا توجد شعب مسندة لك في الفصل الحالي.
                          </td>
                        </tr>
                      ) : (
                        currentSections.map((sec) => (
                          <tr key={sec.sectionId}>
                            <td className="code-mono">{sec.code}</td>
                            <td>
                              <strong>{sec.name}</strong>
                            </td>
                            <td>{sec.section}</td>
                            <td>{sec.hours}</td>
                            <td>
                              <span className="days-pill">{sec.days}</span>
                            </td>
                            <td dir="ltr">{sec.time}</td>
                            <td>{sec.room}</td>
                            <td>
                              <span className="enrolled-badge">
                                {sec.registered} / {sec.capacity}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-view-roster"
                                onClick={() => handleOpenRoster(sec)}
                              >
                                👥 عرض الكشف
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* جدول الفصل القادم */}
              <section className="admin-card next-semester-card">
                <div className="next-sem-header">
                  <div>
                    <div className="next-sem-title-row">
                      <h2>🗓️ جدولك للفصل القادم</h2>
                      <span
                        className={`next-sem-status-badge ${
                          nextSemesterData ? 'published' : 'pending'
                        }`}
                      >
                        {nextSemesterData ? '🟢 من الجريدة المنشورة' : '🟡 بانتظار نشر الجريدة'}
                      </span>
                    </div>
                    <p className="next-sem-subtitle">
                      {nextSemesterData?.semester?.label || 'الفصل الدراسي القادم'}
                    </p>
                  </div>

                  {nextSemesterData && nextCourses.length > 0 && (
                    <div className="next-sem-summary-pills">
                      <span className="next-summary-pill total">
                        الشعب: {nextSemesterData.stats?.sectionsCount ?? nextCourses.length}
                      </span>
                      <span className="next-summary-pill lecture">
                        الساعات: {nextSemesterData.stats?.teachingHours ?? 0}
                      </span>
                    </div>
                  )}
                </div>

                {!nextSemesterData ? (
                  <div className="next-sem-empty-box is-waiting">
                    <span className="next-sem-empty-icon">⏳</span>
                    <div>
                      <strong>لم يتم نشر جريدة الفصل القادم بعد</strong>
                      <p>
                        بمجرد أن تعتمد إدارة الكلية الجريدة الدراسية وتنشرها، ستظهر جميع المواد
                        المسندة لك هنا تلقائياً.
                      </p>
                    </div>
                  </div>
                ) : nextCourses.length === 0 ? (
                  <div className="next-sem-empty-box">
                    <span className="next-sem-empty-icon">📭</span>
                    <div>
                      <strong>لا توجد شعب مسندة لك في الجريدة المنشورة حالياً</strong>
                    </div>
                  </div>
                ) : (
                  <div className="table-responsive-wrapper">
                    <table className="doc-sections-table next-sem-table">
                      <thead>
                        <tr>
                          <th>رمز المادة</th>
                          <th>اسم المادة</th>
                          <th>الشعبة</th>
                          <th>الأيام</th>
                          <th>الوقت</th>
                          <th>القاعة / المختبر</th>
                        </tr>
                      </thead>
                      <tbody>
                        {nextCourses.map((course) => (
                          <tr key={course.sectionId}>
                            <td className="code-mono">{course.code}</td>
                            <td>
                              <strong>{course.name}</strong>
                            </td>
                            <td>{course.section}</td>
                            <td>
                              <span className="days-pill">{course.days}</span>
                            </td>
                            <td dir="ltr">{course.time}</td>
                            <td>{course.room}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {/* نافذة كشف الطلبة */}
          {selectedSection && (
            <div
              className="tree-modal-overlay"
              onClick={() => {
                setSelectedSection(null);
                setRosterData(null);
                setRosterError('');
              }}
            >
              <div className="tree-modal-box" dir="rtl" onClick={(e) => e.stopPropagation()}>
                <div className="tree-modal-header">
                  <div>
                    <span className="modal-course-code">
                      {rosterData?.section?.code || selectedSection.code} •{' '}
                      {rosterData?.section?.section || selectedSection.section}
                    </span>
                    <h3>{rosterData?.section?.name || selectedSection.name}</h3>
                  </div>
                  <button
                    type="button"
                    className="modal-close-x"
                    onClick={() => {
                      setSelectedSection(null);
                      setRosterData(null);
                      setRosterError('');
                    }}
                  >
                    ✕
                  </button>
                </div>

                <div className="section-info-strip">
                  <span>
                    📅 {rosterData?.section?.days || selectedSection.days} (
                    {rosterData?.section?.time || selectedSection.time})
                  </span>
                  <span>📍 {rosterData?.section?.room || selectedSection.room}</span>
                </div>

                {isRosterLoading ? (
                  <p style={{ padding: '14px 0' }}>جاري تحميل كشف الطلبة...</p>
                ) : rosterError ? (
                  <p style={{ color: '#b91c1c', fontWeight: 700, padding: '14px 0' }}>
                    {rosterError}
                  </p>
                ) : (
                  <>
                    <h4 className="roster-title">
                      كشف الطلبة المسجلين ({rosterData?.count ?? 0} طالب):
                    </h4>
                    <div className="roster-list-box">
                      {(rosterData?.students || []).length === 0 ? (
                        <p style={{ padding: '8px 0' }}>لا يوجد طلبة مسجلون في هذه الشعبة.</p>
                      ) : (
                        (rosterData?.students || []).map((st) => (
                          <div key={st.universityId} className="roster-student-row">
                            <span>
                              {st.number}. <strong>{st.name}</strong>
                            </span>
                            <small>
                              {st.universityId} • {st.major}
                            </small>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* نافذة إدارة الساعات المكتبية */}
          {isOfficeModalOpen && (
            <div className="oh-modal-overlay" onClick={() => setIsOfficeModalOpen(false)}>
              <div className="oh-modal-container" dir="rtl" onClick={(e) => e.stopPropagation()}>
                <div className="oh-modal-header">
                  <div className="oh-header-title-group">
                    <div className="oh-header-icon-box">📅</div>
                    <div>
                      <h2>الساعات المكتبية</h2>
                      <p>إدارة أوقات استقبال الطلاب (من 08:00 ص إلى 04:00 م)</p>
                    </div>
                  </div>

                  <div className="oh-info-banner">
                    <span className="oh-info-icon">i</span>
                    <span>
                      حدد الأيام التي تستقبل فيها الطلاب، مع مراعاة عدم التعارض مع أوقات محاضراتك.
                    </span>
                  </div>

                  <button
                    type="button"
                    className="oh-close-x"
                    onClick={() => setIsOfficeModalOpen(false)}
                    title="إغلاق"
                  >
                    ✕
                  </button>
                </div>

                {(officeError || (!validationState.isValid && validationState.errorMessage)) && (
                  <div className="oh-validation-error-banner">
                    {officeError || validationState.errorMessage}
                  </div>
                )}

                {isOfficeLoading ? (
                  <p style={{ padding: '20px', textAlign: 'center' }}>
                    جاري تحميل الساعات المكتبية...
                  </p>
                ) : (
                  <div className="oh-days-list">
                    {DAYS_LIST.map((day) => {
                      const dayData = officeSchedule[day.key] || { enabled: false, slots: [] };
                      const isEnabled = dayData.enabled;
                      const dayLectures = getLecturesForDay(
                        day.key,
                        currentSections,
                        backendLecturesByDay
                      );

                      return (
                        <div
                          key={day.key}
                          className={`oh-day-row ${isEnabled ? 'is-enabled' : 'is-disabled'}`}
                        >
                          <div className="oh-day-status-col">
                            <label className="oh-switch">
                              <input
                                type="checkbox"
                                checked={isEnabled}
                                onChange={() => handleToggleDay(day.key)}
                                disabled={isSavingOffice}
                              />
                              <span className="oh-slider"></span>
                            </label>

                            <div className="oh-day-name-box">
                              <strong>{day.label}</strong>
                              <span
                                className={`oh-status-pill ${
                                  isEnabled ? 'available' : 'unavailable'
                                }`}
                              >
                                {isEnabled ? 'متاح' : 'غير متاح'}
                              </span>
                              {dayLectures.length > 0 && (
                                <span className="oh-day-lectures-hint">
                                  📚 محاضرات:{' '}
                                  {dayLectures
                                    .map(
                                      (l) =>
                                        `${formatMinutes12h(l.startMins)} - ${formatMinutes12h(
                                          l.endMins
                                        )}`
                                    )
                                    .join(' ، ')}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="oh-day-slots-col">
                            {!isEnabled ? (
                              <div className="oh-disabled-day-msg">
                                <span>🚫</span>
                                <span>لن يتمكن الطلاب من حجز مواعيد في هذا اليوم.</span>
                              </div>
                            ) : dayData.slots.length === 0 ? (
                              <div className="oh-disabled-day-msg">
                                <span>🕒</span>
                                <span>
                                  لا توجد فترات مضافة لهذا اليوم، اضغط على (+ إضافة فترة زمنية).
                                </span>
                              </div>
                            ) : (
                              <div className="oh-slots-cards-wrap">
                                {dayData.slots.map((slot, idx) => {
                                  const isSlotInvalid = validationState.invalidSlotIds.has(slot.id);

                                  return (
                                    <div
                                      key={slot.id}
                                      className={`oh-slot-card ${isSlotInvalid ? 'is-invalid' : ''}`}
                                    >
                                      <div className="oh-slot-info">
                                        <span className="oh-slot-title">
                                          {SLOT_ORDINAL_NAMES[idx] || `الفترة ${idx + 1}`}
                                        </span>

                                        <div className="oh-slot-time-inputs">
                                          <span>من</span>
                                          <input
                                            type="time"
                                            min="08:00"
                                            max="15:30"
                                            value={slot.from}
                                            onChange={(e) =>
                                              handleTimeChange(day.key, slot.id, 'from', e.target.value)
                                            }
                                            disabled={isSavingOffice}
                                          />
                                          <span>إلى</span>
                                          <input
                                            type="time"
                                            min="08:30"
                                            max="16:00"
                                            value={slot.to}
                                            onChange={(e) =>
                                              handleTimeChange(day.key, slot.id, 'to', e.target.value)
                                            }
                                            disabled={isSavingOffice}
                                          />
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        className="oh-delete-slot-btn"
                                        onClick={() => handleDeleteSlot(day.key, slot.id)}
                                        title="حذف هذه الفترة"
                                        disabled={isSavingOffice}
                                      >
                                        🗑️
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div className="oh-day-action-col">
                            <button
                              type="button"
                              className="oh-add-slot-btn"
                              disabled={!isEnabled || isSavingOffice}
                              onClick={() => handleAddSlot(day.key)}
                            >
                              + إضافة فترة زمنية
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="oh-modal-footer">
                  <button
                    type="button"
                    className="oh-save-btn"
                    disabled={!validationState.isValid || isOfficeLoading || isSavingOffice}
                    onClick={handleSaveOfficeHours}
                  >
                    {isSavingOffice ? 'جاري الحفظ...' : '💾 حفظ الساعات المكتبية'}
                  </button>
                  <button
                    type="button"
                    className="oh-cancel-btn"
                    onClick={() => setIsOfficeModalOpen(false)}
                    disabled={isSavingOffice}
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}