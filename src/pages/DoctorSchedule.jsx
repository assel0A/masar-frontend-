import React, { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import './DoctorSchedule.css';

const DAYS_LIST = [
  { key: 'sunday', label: 'الأحد' },
  { key: 'monday', label: 'الإثنين' },
  { key: 'tuesday', label: 'الثلاثاء' },
  { key: 'wednesday', label: 'الأربعاء' },
  { key: 'thursday', label: 'الخميس' },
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

const CATALOG_STORAGE_KEY = 'masar_published_course_catalog';
const DEFAULT_DOCTOR_NAME = 'د. إبراهيم الجازي';
const NEXT_SEMESTER_LABEL = 'الفصل الدراسي الثاني 2026/2027';

const DEFAULT_OFFICE_SCHEDULE = {
  sunday: {
    enabled: true,
    slots: [{ id: 'sun-1', from: '11:00', to: '13:00' }],
  },
  monday: {
    enabled: false,
    slots: [],
  },
  tuesday: {
    enabled: true,
    slots: [{ id: 'tue-1', from: '11:00', to: '13:00' }],
  },
  wednesday: {
    enabled: false,
    slots: [],
  },
  thursday: {
    enabled: false,
    slots: [],
  },
};

// تطبيع النص العربي لتفادي اختلافات الهمزات أو المسافات عند مطابقة اسم الدكتور
const normalizeArabic = (text = '') =>
  text
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');

const isCatalogCourseLab = (course) => {
  if (course?.sessionType === 'lab' || (course?.days || '').trim() === 'خ') {
    return true;
  }
  const cleanName = (course?.name || course?.courseName || '').toLowerCase();
  return cleanName.includes('مختبر') || cleanName.includes('lab');
};

const formatCatalogDaysLabel = (daysStr) => {
  const clean = (daysStr || '').trim();
  if (clean === 'خ') return 'الخميس';
  if (clean === 'ن ر' || clean === 'ن ث') return 'إثنين - أربعاء';
  if (clean === 'ح ث خ') return 'أحد - ثلاثاء - خميس';
  return clean || '—';
};

const getCurrentDoctorName = () => {
  try {
    const saved = JSON.parse(localStorage.getItem('masar_doctor_submission') || '{}');
    if (saved?.doctorProfile?.name?.trim()) {
      return saved.doctorProfile.name.trim();
    }
  } catch {
    // تجاهل خطأ القراءة
  }
  return DEFAULT_DOCTOR_NAME;
};

// TODO: عند الربط مع الباك إند، استبدل القراءة من localStorage بطلب GET /doctor/schedule
// الذي يرجّع currentSemester و nextSemester مفلترين حسب doctorId للمستخدم المسجّل
const readNextSemesterCatalog = (doctorName) => {
  try {
    const raw = localStorage.getItem(CATALOG_STORAGE_KEY);
    if (!raw) {
      return { isPublished: false, publishedAt: null, courses: [] };
    }

    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.isPublished) {
      return {
        isPublished: false,
        publishedAt: parsed?.publishedAt || null,
        courses: [],
      };
    }

    const targetName = normalizeArabic(doctorName);
    const allCourses = Array.isArray(parsed.courses) ? parsed.courses : [];
    const doctorCourses = allCourses.filter((course) => {
      const courseDoctor = course?.doctor || course?.instructor || '';
      return normalizeArabic(courseDoctor) === targetName;
    });

    return {
      isPublished: true,
      publishedAt: parsed.publishedAt || null,
      courses: doctorCourses,
    };
  } catch {
    return { isPublished: false, publishedAt: null, courses: [] };
  }
};

// تحويل الوقت النصي (HH:MM) إلى دقائق للمقارنة الدقيقة
const timeToMinutes = (timeStr) => {
  if (!timeStr || !timeStr.includes(':')) return null;
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
};

// تحويل الدقائق إلى صيغة (HH:MM)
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

// تحويل وقت المحاضرة في الجدول (مثل "12:00 - 01:30") إلى دقائق بنظام 24 ساعة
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
    // في الجدول الجامعي الساعات 1 إلى 7 بدون ص/م تعني فترة الظهيرة (PM)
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

// استخراج مفاتيح الأيام من نص أيام الشعبة (مثل "ح ث خ" أو "ن ر")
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

// جلب محاضرات الدكتور ليوم محدد مرتبة زمنياً
const getLecturesForDay = (dayKey, sections) => {
  return (sections || [])
    .filter((sec) => getSectionDayKeys(sec.days).includes(dayKey))
    .map((sec) => {
      const range = parseLectureTimeRange(sec.time);
      return range ? { ...sec, startMins: range.start, endMins: range.end } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.startMins - b.startMins);
};

// إيجاد أول فترة فراغ (ساعة واحدة) في اليوم لا تتعارض مع المحاضرات ولا مع الفترات المضافة مسبقاً
const findFirstAvailableSlot = (dayKey, existingSlots, sections) => {
  const dayLectures = getLecturesForDay(dayKey, sections);
  const busyIntervals = [
    ...dayLectures.map((l) => ({ start: l.startMins, end: l.endMins })),
    ...existingSlots
      .map((s) => ({ start: timeToMinutes(s.from), end: timeToMinutes(s.to) }))
      .filter((r) => r.start !== null && r.end !== null),
  ];

  // البحث عن فترة 60 دقيقة متاحة بين 08:00 ص و 04:00 م
  for (let start = WORK_START_MINUTES; start <= WORK_END_MINUTES - 60; start += 30) {
    const end = start + 60;
    const overlaps = busyIntervals.some((b) => start < b.end && b.start < end);
    if (!overlaps) {
      return { from: minutesToTime(start), to: minutesToTime(end) };
    }
  }

  // في حال عدم توفر ساعة كاملة، البحث عن فترة 30 دقيقة
  for (let start = WORK_START_MINUTES; start <= WORK_END_MINUTES - 30; start += 30) {
    const end = start + 30;
    const overlaps = busyIntervals.some((b) => start < b.end && b.start < end);
    if (!overlaps) {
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

// فحص صحة جميع الفترات والأيام والتحقق من عدم وجود محاضرات بنفس الوقت
const validateOfficeSchedule = (schedule, sections) => {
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

    const dayLectures = getLecturesForDay(day.key, sections);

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
          errorMessage: `⚠️ خطأ في يوم ${day.label} (${slotTitle}): وقت النهاية (${formatTime12h(slot.to)}) يجب أن يكون بعد وقت البداية (${formatTime12h(slot.from)}).`,
          invalidSlotIds,
        };
      }

      if (startMins < WORK_START_MINUTES || endMins > WORK_END_MINUTES) {
        invalidSlotIds.add(slot.id);
        return {
          isValid: false,
          errorMessage: `⚠️ خطأ في يوم ${day.label} (${slotTitle}): الساعات المكتبية يجب أن تكون ضمن أوقات الدوام الجامعي (08:00 ص - 04:00 م).`,
          invalidSlotIds,
        };
      }

      // 1. فحص التعارض مع محاضرات الدكتور في نفس اليوم
      const conflictingLecture = dayLectures.find(
        (lec) => startMins < lec.endMins && lec.startMins < endMins
      );

      if (conflictingLecture) {
        invalidSlotIds.add(slot.id);
        return {
          isValid: false,
          errorMessage: `⚠️ تعارض مع محاضرة! لديك محاضرة (${conflictingLecture.courseName} - شعبة ${conflictingLecture.sectionNum}) يوم ${day.label} من ${formatMinutes12h(conflictingLecture.startMins)} إلى ${formatMinutes12h(conflictingLecture.endMins)}.`,
          invalidSlotIds,
        };
      }

      // 2. فحص التداخل مع الفترات المكتبية الأخرى في نفس اليوم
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
            errorMessage: `⚠️ يوجد تداخل زمني بين الفترات المكتبية في يوم ${day.label}. يرجى تعديل الأوقات لتكون غير متقاطعة.`,
            invalidSlotIds,
          };
        }
      }
    }
  }

  return { isValid: true, errorMessage: '', invalidSlotIds };
};

export default function DoctorSchedule() {
  const [selectedSection, setSelectedSection] = useState(null);
  const [isOfficeModalOpen, setIsOfficeModalOpen] = useState(false);
  const [officeError, setOfficeError] = useState('');

  const [doctorName, setDoctorName] = useState(getCurrentDoctorName);
  const [nextSemesterCatalog, setNextSemesterCatalog] = useState(() =>
    readNextSemesterCatalog(getCurrentDoctorName())
  );

  // بيانات الجدول التدريسي المعتمد للدكتور في الفصل الحالي
  const currentSections = [
    {
      sectionId: 'SEC-101',
      courseCode: '0612214',
      courseName: 'البرمجة الشيئية (1)',
      sectionNum: 1,
      hours: 3,
      days: 'ح ث خ',
      time: '09:00 - 10:00',
      room: 'قاعة IT-203',
      enrolledCount: 38,
      capacity: 40,
      students: [
        { id: '12022050101', name: 'أصيل أحمد الهباهبة', major: 'علم الحاسوب' },
        { id: '12022050114', name: 'زينة محمود التميمي', major: 'علم الحاسوب' },
        { id: '12023050209', name: 'سارة خالد المجالي', major: 'هندسة البرمجيات' },
        { id: '12023050312', name: 'عمر سامي الخطيب', major: 'الأمن السيبراني' },
      ],
    },
    {
      sectionId: 'SEC-102',
      courseCode: '0612214',
      courseName: 'البرمجة الشيئية (1)',
      sectionNum: 2,
      hours: 3,
      days: 'ح ث خ',
      time: '10:00 - 11:00',
      room: 'قاعة IT-205',
      enrolledCount: 35,
      capacity: 40,
      students: [
        { id: '12024050405', name: 'رنيم طارق الكركي', major: 'الذكاء الاصطناعي' },
        { id: '12023050299', name: 'بشار وليد النعيمات', major: 'هندسة البرمجيات' },
      ],
    },
    {
      sectionId: 'SEC-201',
      courseCode: '0613341',
      courseName: 'برمجة الإنترنت',
      sectionNum: 1,
      hours: 3,
      days: 'ن ر',
      time: '10:00 - 11:30',
      room: 'مختبر IT-104',
      enrolledCount: 28,
      capacity: 30,
      students: [
        { id: '12022050101', name: 'أصيل أحمد الهباهبة', major: 'علم الحاسوب' },
        { id: '12022050188', name: 'حمزة إبراهيم الجازي', major: 'علم الحاسوب' },
      ],
    },
    {
      sectionId: 'SEC-301',
      courseCode: '0612222',
      courseName: 'تراكيب البيانات',
      sectionNum: 1,
      hours: 3,
      days: 'ن ر',
      time: '12:00 - 01:30',
      room: 'قاعة IT-301',
      enrolledCount: 32,
      capacity: 40,
      students: [
        { id: '12023050312', name: 'عمر سامي الخطيب', major: 'الأمن السيبراني' },
        { id: '12024050405', name: 'رنيم طارق الكركي', major: 'الذكاء الاصطناعي' },
      ],
    },
  ];

  const [officeSchedule, setOfficeSchedule] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('masar_doctor_submission') || '{}');
      return saved.officeSchedule || DEFAULT_OFFICE_SCHEDULE;
    } catch {
      return DEFAULT_OFFICE_SCHEDULE;
    }
  });

  const [officeHours, setOfficeHours] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('masar_doctor_submission') || '{}');
      return saved.officeHours || 'الأحد والثلاثاء (11:00 ص - 01:00 م)';
    } catch {
      return 'الأحد والثلاثاء (11:00 ص - 01:00 م)';
    }
  });

  // جلب الساعات المكتبية + جريدة الفصل القادم ومزامنتها إذا نُشرت من تبويب الأدمن
  useEffect(() => {
    const syncStoredData = () => {
      const currentName = getCurrentDoctorName();
      setDoctorName(currentName);
      setNextSemesterCatalog(readNextSemesterCatalog(currentName));

      try {
        const saved = localStorage.getItem('masar_doctor_submission');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.officeHours) {
            setOfficeHours(parsed.officeHours);
          }
          if (parsed.officeSchedule) {
            setOfficeSchedule(parsed.officeSchedule);
          }
        }
      } catch {
        // تجاهل أي خطأ في قراءة التخزين المحلي
      }
    };

    syncStoredData();

    const handleStorageChange = (event) => {
      if (
        event.key === CATALOG_STORAGE_KEY ||
        event.key === 'masar_doctor_submission' ||
        event.key === null
      ) {
        syncStoredData();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // فحص فوري لإبراز أي فترة مخالفة أو متعارضة مع المحاضرات أثناء التعديل (للفصل الحالي فقط)
  const validationState = validateOfficeSchedule(officeSchedule, currentSections);

  // تفعيل أو تعطيل اليوم في الساعات المكتبية
  const handleToggleDay = (dayKey) => {
    setOfficeError('');
    setOfficeSchedule((prev) => {
      const currentDay = prev[dayKey];
      const nextEnabled = !currentDay.enabled;
      let nextSlots = currentDay.slots;

      if (nextEnabled && currentDay.slots.length === 0) {
        const freeSlot = findFirstAvailableSlot(dayKey, [], currentSections) || {
          from: '13:30',
          to: '14:30',
        };
        nextSlots = [{ id: `${dayKey}-${Date.now()}`, ...freeSlot }];
      }

      return {
        ...prev,
        [dayKey]: {
          enabled: nextEnabled,
          slots: nextSlots,
        },
      };
    });
  };

  // إضافة فترة زمنية جديدة في أول وقت فراغ لا يتعارض مع المحاضرات
  const handleAddSlot = (dayKey) => {
    setOfficeError('');
    const currentDay = officeSchedule[dayKey];
    if (!currentDay || !currentDay.enabled) return;

    const freeSlot = findFirstAvailableSlot(dayKey, currentDay.slots, currentSections);
    if (!freeSlot) {
      setOfficeError(
        `⚠️ لا توجد أوقات فراغ متبقية يوم ${DAYS_LIST.find((d) => d.key === dayKey)?.label} خارج أوقات المحاضرات والفترات المضافة.`
      );
      return;
    }

    setOfficeSchedule((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        slots: [
          ...prev[dayKey].slots,
          {
            id: `${dayKey}-${Date.now()}`,
            ...freeSlot,
          },
        ],
      },
    }));
  };

  // تعديل وقت البداية أو النهاية مع ضبط تلقائي إذا تخطى وقت البداية وقت النهاية
  const handleTimeChange = (dayKey, slotId, field, value) => {
    setOfficeError('');
    setOfficeSchedule((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        slots: prev[dayKey].slots.map((slot) => {
          if (slot.id !== slotId) return slot;

          const updatedSlot = { ...slot, [field]: value };
          const startMins = timeToMinutes(updatedSlot.from);
          const endMins = timeToMinutes(updatedSlot.to);

          if (
            field === 'from' &&
            startMins !== null &&
            endMins !== null &&
            startMins >= endMins &&
            startMins < WORK_END_MINUTES
          ) {
            updatedSlot.to = minutesToTime(Math.min(startMins + 60, WORK_END_MINUTES));
          }

          return updatedSlot;
        }),
      },
    }));
  };

  // حذف فترة زمنية من اليوم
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

  // حفظ الساعات المكتبية بعد التأكد من عدم وجود أخطاء أو تعارض مع المحاضرات
  const handleSaveOfficeHours = () => {
    const check = validateOfficeSchedule(officeSchedule, currentSections);
    if (!check.isValid) {
      setOfficeError(check.errorMessage);
      return;
    }

    const summaryText = buildOfficeHoursSummary(officeSchedule);
    setOfficeHours(summaryText);
    setOfficeError('');

    try {
      const prevSub = JSON.parse(localStorage.getItem('masar_doctor_submission') || '{}');
      localStorage.setItem(
        'masar_doctor_submission',
        JSON.stringify({
          ...prevSub,
          doctorProfile: {
            name: doctorName,
            ...(prevSub.doctorProfile || {}),
          },
          officeHours: summaryText,
          officeSchedule,
        })
      );
    } catch {
      // تجاهل أي خطأ في الكتابة للتخزين المحلي
    }

    setIsOfficeModalOpen(false);
  };

  // إحصائيات سريعة للفصل الحالي
  const totalTeachingHours = currentSections.reduce((sum, s) => sum + s.hours, 0);
  const totalStudentsCount = currentSections.reduce((sum, s) => sum + s.enrolledCount, 0);

  // إحصائيات جدول الفصل القادم (من الجريدة المنشورة)
  const nextCourses = nextSemesterCatalog.courses;
  const nextLabsCount = nextCourses.filter(isCatalogCourseLab).length;
  const nextLecturesCount = nextCourses.length - nextLabsCount;

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="doctor" />

      <main className="main-content-area">
        <div className="doctor-schedule-page">

          {/* الترويسة */}
          <div className="admin-header-row">
            <div>
              <h1 className="admin-page-title">📅 الجدول التدريسي للفصل الحالي</h1>
              <p className="admin-page-subtitle">
                {doctorName} • قسم علم الحاسوب • الفصل الدراسي الأول 2026/2027
              </p>
            </div>

            <button className="btn-print-schedule" onClick={() => window.print()}>
              🖨️ طباعة الجدول
            </button>
          </div>

          {/* شريط الإحصائيات السريعة */}
          <div className="doc-schedule-stats-grid">
            <div className="doc-stat-box">
              <span className="stat-emoji">⏱️</span>
              <div>
                <small>العبء التدريسي الحالي</small>
                <strong>{totalTeachingHours} ساعة معتمدة</strong>
              </div>
            </div>

            <div className="doc-stat-box">
              <span className="stat-emoji">📚</span>
              <div>
                <small>عدد الشعب المسندة</small>
                <strong>{currentSections.length} شعب دراسية</strong>
              </div>
            </div>

            <div className="doc-stat-box">
              <span className="stat-emoji">🎓</span>
              <div>
                <small>إجمالي الطلبة المسجلين</small>
                <strong>{totalStudentsCount} طالب وطالبة</strong>
              </div>
            </div>

            <div
              className="doc-stat-box office-hours-card is-clickable"
              onClick={() => {
                setOfficeError('');
                setIsOfficeModalOpen(true);
              }}
              role="button"
              tabIndex={0}
              title="انقر لتعديل الساعات المكتبية"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOfficeError('');
                  setIsOfficeModalOpen(true);
                }
              }}
            >
              <span className="stat-emoji">🚪</span>
              <div>
                <small>الساعات المكتبية المعلنة ✏️</small>
                <strong>{officeHours}</strong>
              </div>
            </div>
          </div>

          {/* جدول الشعب التدريسية المعتمد للفصل الحالي */}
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
                  {currentSections.map((sec) => (
                    <tr key={sec.sectionId}>
                      <td className="code-mono">{sec.courseCode}</td>
                      <td><strong>{sec.courseName}</strong></td>
                      <td>شعبة {sec.sectionNum}</td>
                      <td>{sec.hours}</td>
                      <td><span className="days-pill">{sec.days}</span></td>
                      <td dir="ltr">{sec.time}</td>
                      <td>{sec.room}</td>
                      <td>
                        <span className="enrolled-badge">
                          {sec.enrolledCount} / {sec.capacity}
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn-view-roster"
                          onClick={() => setSelectedSection(sec)}
                        >
                          👥 عرض الكشف
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* قسم جدول الفصل القادم (مربوط بحالة نشر الجريدة الدراسية) */}
          <section className="admin-card next-semester-card">
            <div className="next-sem-header">
              <div>
                <div className="next-sem-title-row">
                  <h2>🗓️ جدولك للفصل القادم</h2>
                  <span
                    className={`next-sem-status-badge ${
                      nextSemesterCatalog.isPublished ? 'published' : 'pending'
                    }`}
                  >
                    {nextSemesterCatalog.isPublished
                      ? '🟢 من الجريدة المنشورة'
                      : '🟡 بانتظار نشر الجريدة'}
                  </span>
                </div>
                <p className="next-sem-subtitle">
                  {NEXT_SEMESTER_LABEL}
                  {nextSemesterCatalog.isPublished && nextSemesterCatalog.publishedAt
                    ? ` • آخر نشر: ${nextSemesterCatalog.publishedAt}`
                    : ' • تظهر المواد هنا تلقائياً فور اعتماد ونشر الجريدة من إدارة الكلية'}
                </p>
              </div>

              {nextSemesterCatalog.isPublished && nextCourses.length > 0 && (
                <div className="next-sem-summary-pills">
                  <span className="next-summary-pill total">
                    الإجمالي: {nextCourses.length}
                  </span>
                  <span className="next-summary-pill lecture">
                    محاضرات: {nextLecturesCount}
                  </span>
                  <span className="next-summary-pill lab">
                    مختبر: {nextLabsCount}
                  </span>
                </div>
              )}
            </div>

            {!nextSemesterCatalog.isPublished ? (
              <div className="next-sem-empty-box is-waiting">
                <span className="next-sem-empty-icon">⏳</span>
                <div>
                  <strong>لم يتم نشر جريدة الفصل القادم بعد</strong>
                  <p>
                    بمجرد أن تعتمد إدارة الكلية الجريدة الدراسية وتنشرها، ستظهر جميع المواد
                    والمختبرات المسندة لك هنا بشكل تلقائي.
                  </p>
                </div>
              </div>
            ) : nextCourses.length === 0 ? (
              <div className="next-sem-empty-box">
                <span className="next-sem-empty-icon">📭</span>
                <div>
                  <strong>لا توجد مواد مسندة لك في الجريدة المنشورة حالياً</strong>
                  <p>
                    تم نشر جريدة الفصل القادم، ولكن لم تُدرج أي محاضرات أو مختبرات باسم ({doctorName})
                    حتى الآن.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="table-responsive-wrapper">
                  <table className="doc-sections-table next-sem-table">
                    <thead>
                      <tr>
                        <th>اسم المادة</th>
                        <th>النوع</th>
                        <th>الأيام</th>
                        <th>الوقت</th>
                        <th>القاعة / المختبر</th>
                      </tr>
                    </thead>
                    <tbody>
                      {nextCourses.map((course, idx) => {
                        const labFlag = isCatalogCourseLab(course);
                        const courseName = course.name || course.courseName || '—';
                        return (
                          <tr key={course.id ?? `${courseName}-${idx}`}>
                            <td><strong>{courseName}</strong></td>
                            <td>
                              <span
                                className={`next-type-pill ${labFlag ? 'lab' : 'lecture'}`}
                              >
                                {labFlag ? 'مختبر' : 'محاضرة'}
                              </span>
                            </td>
                            <td>
                              <span className="days-pill">
                                {formatCatalogDaysLabel(course.days)}
                              </span>
                            </td>
                            <td>
                              <span className="next-time-tag" dir="ltr">
                                {course.time || '—'}
                              </span>
                            </td>
                            <td>
                              <span className="next-room-tag">
                                {course.room || '—'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <p className="next-sem-note">
                  ملاحظة: هذه المواعيد مخصّصة للفصل القادم فقط، ولا تؤثر على ساعاتك المكتبية
                  أو جدولك التدريسي للفصل الحالي.
                </p>
              </>
            )}
          </section>

          {/* نافذة منبثقة لعرض تفاصيل الشعبة وكشف الطلبة */}
          {selectedSection && (
            <div className="tree-modal-overlay" onClick={() => setSelectedSection(null)}>
              <div className="tree-modal-box" onClick={(e) => e.stopPropagation()}>
                <div className="tree-modal-header">
                  <div>
                    <span className="modal-course-code">
                      {selectedSection.courseCode} • شعبة {selectedSection.sectionNum}
                    </span>
                    <h3>{selectedSection.courseName}</h3>
                  </div>
                  <button className="modal-close-x" onClick={() => setSelectedSection(null)}>✕</button>
                </div>

                <div className="section-info-strip">
                  <span>📅 {selectedSection.days} ({selectedSection.time})</span>
                  <span>📍 {selectedSection.room}</span>
                </div>

                <h4 className="roster-title">
                  كشف الطلبة المسجلين ({selectedSection.enrolledCount} طالب):
                </h4>

                <div className="roster-list-box">
                  {selectedSection.students.map((st, idx) => (
                    <div key={st.id} className="roster-student-row">
                      <span>{idx + 1}. <strong>{st.name}</strong></span>
                      <small>{st.id} • {st.major}</small>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* نافذة إدارة وتعديل الساعات المكتبية */}
          {isOfficeModalOpen && (
            <div className="oh-modal-overlay" onClick={() => setIsOfficeModalOpen(false)}>
              <div className="oh-modal-container" onClick={(e) => e.stopPropagation()}>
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

                {/* رسالة التنبيه عند وجود خطأ في الوقت أو تعارض مع المحاضرات */}
                {(officeError || (!validationState.isValid && validationState.errorMessage)) && (
                  <div className="oh-validation-error-banner">
                    {officeError || validationState.errorMessage}
                  </div>
                )}

                <div className="oh-days-list">
                  {DAYS_LIST.map((day) => {
                    const dayData = officeSchedule[day.key] || { enabled: false, slots: [] };
                    const isEnabled = dayData.enabled;
                    const dayLectures = getLecturesForDay(day.key, currentSections);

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
                            />
                            <span className="oh-slider"></span>
                          </label>

                          <div className="oh-day-name-box">
                            <strong>{day.label}</strong>
                            <span className={`oh-status-pill ${isEnabled ? 'available' : 'unavailable'}`}>
                              {isEnabled ? 'متاح' : 'غير متاح'}
                            </span>
                            {dayLectures.length > 0 && (
                              <span className="oh-day-lectures-hint">
                                📚 محاضرات:{' '}
                                {dayLectures
                                  .map(
                                    (l) =>
                                      `${formatMinutes12h(l.startMins)} - ${formatMinutes12h(l.endMins)}`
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
                              <span>لا توجد فترات مضافة لهذا اليوم، اضغط على (+ إضافة فترة زمنية).</span>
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
                                        />
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      className="oh-delete-slot-btn"
                                      onClick={() => handleDeleteSlot(day.key, slot.id)}
                                      title="حذف هذه الفترة"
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
                            disabled={!isEnabled}
                            onClick={() => handleAddSlot(day.key)}
                          >
                            + إضافة فترة زمنية
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="oh-modal-footer">
                  <button
                    type="button"
                    className="oh-save-btn"
                    disabled={!validationState.isValid}
                    onClick={handleSaveOfficeHours}
                  >
                    💾 حفظ الساعات المكتبية
                  </button>
                  <button
                    type="button"
                    className="oh-cancel-btn"
                    onClick={() => setIsOfficeModalOpen(false)}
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