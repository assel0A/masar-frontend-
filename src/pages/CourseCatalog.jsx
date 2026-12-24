import React, { useEffect, useMemo, useRef, useState } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';
import './CourseCatalogAdmin.css';

// كل مادة مرتبطة تلقائياً بنوعها: lecture (محاضرة) أو lab (مختبر)
const AVAILABLE_COURSES = [
  { name: 'برمجة الويب متقدمة', type: 'lecture' },
  { name: 'تعلم الآلة (ML)', type: 'lecture' },
  { name: 'حوسبة سحابية', type: 'lecture' },
  { name: 'مشروع التخرج 1', type: 'lecture' },
  { name: 'تراكيب البيانات والخوارزميات', type: 'lecture' },
  { name: 'قواعد البيانات', type: 'lecture' },
  { name: 'هندسة البرمجيات', type: 'lecture' },
  { name: 'شبكات الحاسوب', type: 'lecture' },
  { name: 'نظم التشغيل', type: 'lecture' },
  { name: 'أمن المعلومات والتشفير', type: 'lecture' },
  { name: 'مختبر برمجة الويب', type: 'lab' },
  { name: 'مختبر تراكيب البيانات', type: 'lab' },
  { name: 'مختبر قواعد البيانات', type: 'lab' },
];

// قائمة احتياطية للدكاترة تُستخدم حتى يجهز endpoint الباك إند (GET /admin/doctors)
const AVAILABLE_DOCTORS = [
  { id: 1, name: 'د. إبراهيم الجازي', isAvailable: true },
  { id: 2, name: 'د. خالد الطراونة', isAvailable: true },
  { id: 3, name: 'د. أحمد المجالي', isAvailable: true },
  { id: 4, name: 'د. طارق الحسن', isAvailable: true },
  { id: 5, name: 'د. مريم العدوان', isAvailable: true },
  { id: 6, name: 'د. عمر المجالي', isAvailable: false },
  { id: 7, name: 'د. ليلى الزعبي', isAvailable: true },
  { id: 8, name: 'د. سامي النسور', isAvailable: true },
];

// قائمة القاعات والمختبرات للـ Listbox
const AVAILABLE_ROOMS = [
  { name: 'قاعة 101', category: 'hall' },
  { name: 'قاعة 102', category: 'hall' },
  { name: 'قاعة 105', category: 'hall' },
  { name: 'قاعة 201', category: 'hall' },
  { name: 'قاعة 204', category: 'hall' },
  { name: 'مدرج الكلية', category: 'hall' },
  { name: 'مختبر 1', category: 'lab' },
  { name: 'مختبر 2', category: 'lab' },
  { name: 'مختبر 3', category: 'lab' },
  { name: 'مختبر الذكاء 1', category: 'lab' },
  { name: 'مختبر المشاريع', category: 'lab' },
  { name: 'مختبر الشبكات', category: 'lab' },
];

const INITIAL_CATALOG_COURSES = [
  {
    id: 1,
    name: 'برمجة الويب متقدمة',
    sessionType: 'lecture',
    doctorId: 1,
    doctor: 'د. إبراهيم الجازي',
    days: 'ح ث خ',
    time: '09:30 - 10:30',
    room: 'مختبر 3',
  },
  {
    id: 2,
    name: 'تعلم الآلة (ML)',
    sessionType: 'lecture',
    doctorId: 2,
    doctor: 'د. خالد الطراونة',
    days: 'ح ث خ',
    time: '10:30 - 11:30',
    room: 'مختبر الذكاء 1',
  },
  {
    id: 3,
    name: 'حوسبة سحابية',
    sessionType: 'lecture',
    doctorId: 3,
    doctor: 'د. أحمد المجالي',
    days: 'ن ر',
    time: '11:30 - 01:00',
    room: 'قاعة 105',
  },
  {
    id: 4,
    name: 'مشروع التخرج 1',
    sessionType: 'lecture',
    doctorId: 1,
    doctor: 'د. إبراهيم الجازي',
    days: 'ح ث خ',
    time: '08:30 - 09:30',
    room: 'مختبر المشاريع',
  },
  {
    id: 5,
    name: 'مختبر برمجة الويب',
    sessionType: 'lab',
    doctorId: 1,
    doctor: 'د. إبراهيم الجازي',
    days: 'خ',
    time: '10:30 - 11:30',
    room: 'مختبر 3',
  },
];

const DAY_PATTERNS = [
  {
    key: 'STT',
    code: 'ح ث خ',
    label: 'أحد - ثلاثاء - خميس',
    durationLabel: 'ساعة واحدة',
  },
  {
    key: 'MW',
    code: 'ن ر',
    label: 'إثنين - أربعاء',
    durationLabel: 'ساعة ونصف',
  },
];

// الأيام المتاحة للمختبر (يوم واحد فقط: أحد أو ثلاثاء أو خميس)
const LAB_DAY_OPTIONS = [
  { key: 'SUN', code: 'ح', label: 'الأحد' },
  { key: 'TUE', code: 'ث', label: 'الثلاثاء' },
  { key: 'THU', code: 'خ', label: 'الخميس' },
];

// أوقات أحد - ثلاثاء - خميس + المختبر (ساعة واحدة بدءاً من 8:30 ص)
const HOURLY_SLOTS = [
  { value: '08:30 - 09:30', label: '8:30 ص - 9:30 ص' },
  { value: '09:30 - 10:30', label: '9:30 ص - 10:30 ص' },
  { value: '10:30 - 11:30', label: '10:30 ص - 11:30 ص' },
  { value: '11:30 - 12:30', label: '11:30 ص - 12:30 م' },
  { value: '12:30 - 01:30', label: '12:30 م - 1:30 م' },
  { value: '01:30 - 02:30', label: '1:30 م - 2:30 م' },
  { value: '02:30 - 03:30', label: '2:30 م - 3:30 م' },
  { value: '03:30 - 04:30', label: '3:30 م - 4:30 م' },
];

// أوقات إثنين - أربعاء (ساعة ونصف بدءاً من 8:30 ص)
const MW_SLOTS = [
  { value: '08:30 - 10:00', label: '8:30 ص - 10:00 ص' },
  { value: '10:00 - 11:30', label: '10:00 ص - 11:30 ص' },
  { value: '11:30 - 01:00', label: '11:30 ص - 1:00 م' },
  { value: '01:00 - 02:30', label: '1:00 م - 2:30 م' },
  { value: '02:30 - 04:00', label: '2:30 م - 4:00 م' },
];

const EMPTY_FORM = {
  name: '',
  sessionType: '', // يتحدد تلقائياً بمجرد اختيار المادة
  doctor: '',
  dayPattern: 'STT', // 'STT' | 'MW' (للمحاضرة)
  labDay: 'SUN', // 'SUN' | 'TUE' | 'THU' (للمختبر)
  time: HOURLY_SLOTS[0].value,
  room: '',
};

// تطبيع النص العربي لتسهيل البحث (تجاهل الهمزات والتشكيل واختلاف ة/ه و ى/ي)
const normalizeArabic = (text = '') =>
  text
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');

// تحويل وقت الجدول الجامعي (مثل 01:00) إلى دقائق بنظام 24 ساعة للمقارنة
const parseTimeToMinutes = (timeStr) => {
  if (!timeStr || !timeStr.includes(':')) return null;
  const [hStr, mStr] = timeStr.trim().split(':');
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  if (h >= 1 && h <= 7) h += 12;
  return h * 60 + m;
};

// استنتاج نوع المادة تلقائياً (حتى للمواد القديمة المحفوظة في localStorage)
const inferCourseType = (courseName, fallbackCourse = null) => {
  const known = AVAILABLE_COURSES.find((c) => c.name === courseName);
  if (known) return known.type;
  const cleanDays = (fallbackCourse?.days || '').trim();
  if (
    fallbackCourse?.sessionType === 'lab' ||
    LAB_DAY_OPTIONS.some((d) => d.code === cleanDays || d.label === cleanDays)
  ) {
    return 'lab';
  }
  const cleanName = (courseName || '').toLowerCase();
  if (cleanName.includes('مختبر') || cleanName.includes('lab')) {
    return 'lab';
  }
  return 'lecture';
};

const isCourseLab = (course) => {
  return inferCourseType(course?.name, course) === 'lab';
};

const detectDayPattern = (daysStr) => {
  const clean = (daysStr || '').trim();
  if (clean.includes('ر') || clean === 'ن ث') return 'MW';
  return 'STT';
};

const detectLabDay = (daysStr) => {
  const clean = (daysStr || '').trim();
  if (clean === 'ح' || clean === 'الأحد' || clean === 'الاحد') return 'SUN';
  if (clean === 'ث' || clean === 'الثلاثاء') return 'TUE';
  if (clean === 'خ' || clean === 'الخميس') return 'THU';
  return 'SUN';
};

const formatDaysLabel = (daysStr) => {
  const clean = (daysStr || '').trim();
  if (clean === 'ح') return 'الأحد';
  if (clean === 'ث') return 'الثلاثاء';
  if (clean === 'خ') return 'الخميس';
  if (clean === 'ن ر' || clean === 'ن ث') return 'إثنين - أربعاء';
  if (clean === 'ح ث خ') return 'أحد - ثلاثاء - خميس';
  return clean;
};

// توحيد شكل بيانات الدكاترة القادمة من الباك إند
const normalizeDoctorsList = (payload) => {
  const rawList = Array.isArray(payload)
    ? payload
    : payload?.doctors || payload?.data || [];

  if (!Array.isArray(rawList)) return [];

  return rawList
    .map((doc) => {
      const name = (doc?.name || doc?.fullName || '').trim();
      if (!name) return null;

      const isAvailable =
        typeof doc?.isAvailable === 'boolean'
          ? doc.isAvailable
          : typeof doc?.is_available === 'boolean'
          ? doc.is_available
          : typeof doc?.available === 'boolean'
          ? doc.available
          : true;

      return {
        id: doc?.id ?? doc?.doctorId ?? name,
        name,
        isAvailable,
      };
    })
    .filter(Boolean);
};

// قائمة اختيار مزوّدة ببار بحث داخلي (للمواد عند الإضافة، وللمدرسين)
function SearchableSelect({
  id,
  value,
  options,
  placeholder,
  searchPlaceholder,
  emptyText = 'لا توجد نتائج مطابقة',
  onChange,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedOption = options.find((opt) => opt.value === value) || null;

  const filteredOptions = useMemo(() => {
    const normalizedQuery = normalizeArabic(query);
    if (!normalizedQuery) return options;
    return options.filter((opt) =>
      normalizeArabic(`${opt.label} ${opt.badge || ''}`).includes(normalizedQuery)
    );
  }, [options, query]);

  const groupedOptions = useMemo(() => {
    const hasGroups = filteredOptions.some((opt) => Boolean(opt.group));
    if (!hasGroups) {
      return [{ label: null, items: filteredOptions }];
    }
    const groupsMap = new Map();
    filteredOptions.forEach((opt) => {
      const groupName = opt.group || 'أخرى';
      if (!groupsMap.has(groupName)) groupsMap.set(groupName, []);
      groupsMap.get(groupName).push(opt);
    });
    return Array.from(groupsMap.entries()).map(([label, items]) => ({
      label,
      items,
    }));
  }, [filteredOptions]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
        setQuery('');
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
        setQuery('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      clearTimeout(focusTimer);
    };
  }, [isOpen]);

  const handleToggle = () => {
    setIsOpen((prev) => {
      if (prev) setQuery('');
      return !prev;
    });
  };

  const handleSelect = (optionValue) => {
    onChange(optionValue);
    setIsOpen(false);
    setQuery('');
  };

  return (
    <div className={`cat-ss-wrapper ${isOpen ? 'is-open' : ''}`} ref={wrapperRef}>
      <button
        id={id}
        type="button"
        className={`cat-ss-trigger ${!selectedOption ? 'is-placeholder' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={handleToggle}
      >
        <span className="cat-ss-trigger-text">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        {selectedOption?.badge && (
          <span className={`cat-ss-badge ${selectedOption.badgeType || ''}`}>
            {selectedOption.badge}
          </span>
        )}
        <span className="cat-ss-arrow" aria-hidden="true">▾</span>
      </button>

      {isOpen && (
        <div className="cat-ss-dropdown">
          <div className="cat-ss-search-box">
            <span className="cat-ss-search-icon" aria-hidden="true">🔍</span>
            <input
              ref={searchInputRef}
              type="text"
              className="cat-ss-search-input"
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (filteredOptions.length === 1) {
                    handleSelect(filteredOptions[0].value);
                  }
                }
              }}
            />
            {query && (
              <button
                type="button"
                className="cat-ss-clear-btn"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="مسح البحث"
              >
                ×
              </button>
            )}
          </div>

          <div className="cat-ss-options-list" role="listbox">
            {filteredOptions.length === 0 ? (
              <div className="cat-ss-empty">{emptyText}</div>
            ) : (
              groupedOptions.map((group) => (
                <div key={group.label || 'default-group'}>
                  {group.label && (
                    <div className="cat-ss-group-label">{group.label}</div>
                  )}
                  {group.items.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={opt.key ?? opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`cat-ss-option ${isSelected ? 'selected' : ''}`}
                        onClick={() => handleSelect(opt.value)}
                      >
                        <span className="cat-ss-option-label">{opt.label}</span>
                        {opt.badge && (
                          <span className={`cat-ss-badge ${opt.badgeType || ''}`}>
                            {opt.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CourseCatalogAdmin() {
  const [isGenerating, setIsGenerating] = useState(false);

  const [isPublished, setIsPublished] = useState(() => {
    try {
      const saved = localStorage.getItem('masar_published_course_catalog');
      return saved ? Boolean(JSON.parse(saved).isPublished) : false;
    } catch {
      return false;
    }
  });

  const [publishedAt, setPublishedAt] = useState(() => {
    try {
      const saved = localStorage.getItem('masar_published_course_catalog');
      return saved ? JSON.parse(saved).publishedAt : null;
    } catch {
      return null;
    }
  });

  const [catalogGenerated, setCatalogGenerated] = useState(() => {
    try {
      const saved = localStorage.getItem('masar_published_course_catalog');
      return saved ? Boolean(JSON.parse(saved).isPublished) : false;
    } catch {
      return false;
    }
  });

  const [catalogCourses, setCatalogCourses] = useState(() => {
    try {
      const saved = localStorage.getItem('masar_published_course_catalog');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.courses) && parsed.courses.length > 0) {
          return parsed.courses;
        }
      }
    } catch {
      // تجاهل خطأ القراءة
    }
    return INITIAL_CATALOG_COURSES;
  });

  // قائمة الدكاترة وحالة توفرهم (تُجلب من الباك إند مع fallback مؤقت)
  const [doctors, setDoctors] = useState(AVAILABLE_DOCTORS);

  // بار البحث في جدول الجريدة (يبحث باسم المادة أو اسم المدرس)
  const [tableSearch, setTableSearch] = useState('');

  const [feedbackMsg, setFeedbackMsg] = useState('');

  // حالات نافذة الإضافة والتعديل والحذف
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [courseToDelete, setCourseToDelete] = useState(null);

  // جلب الدكاترة وحالة توفرهم من الباك إند عند فتح الصفحة
  useEffect(() => {
    let isMounted = true;

    api
      .get('/admin/doctors')
      .then((res) => {
        if (!isMounted) return;
        const normalized = normalizeDoctorsList(res.data);
        if (normalized.length > 0) {
          setDoctors(normalized);
        }
      })
      .catch(() => {
        // إذا الباك إند غير شغال أو المسار لسه مش جاهز، نبقى على القائمة الاحتياطية مؤقتاً
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const syncCatalogToStorage = (publishState, timeStr, coursesList = catalogCourses) => {
    localStorage.setItem(
      'masar_published_course_catalog',
      JSON.stringify({
        isPublished: publishState,
        publishedAt: timeStr,
        courses: coursesList,
      })
    );
  };

  // تصفية صفوف الجدول حسب اسم المادة أو اسم المدرس
  const filteredCatalogCourses = useMemo(() => {
    const normalizedQuery = normalizeArabic(tableSearch);
    if (!normalizedQuery) return catalogCourses;
    return catalogCourses.filter(
      (c) =>
        normalizeArabic(c.name).includes(normalizedQuery) ||
        normalizeArabic(c.doctor).includes(normalizedQuery)
    );
  }, [catalogCourses, tableSearch]);

  // دمج قائمة المواد الأساسية مع أي مواد محفوظة مسبقاً
  const courseOptions = useMemo(() => {
    const map = new Map();
    AVAILABLE_COURSES.forEach((item) => map.set(item.name, item));
    catalogCourses.forEach((c) => {
      if (c.name && !map.has(c.name)) {
        map.set(c.name, { name: c.name, type: inferCourseType(c.name, c) });
      }
    });
    return Array.from(map.values());
  }, [catalogCourses]);

  // تجهيز خيارات المواد لقائمة البحث داخل النافذة (عند الإضافة)
  const searchableCourseOptions = useMemo(() => {
    const lectures = courseOptions
      .filter((c) => c.type === 'lecture')
      .map((item) => ({
        key: `lec-${item.name}`,
        value: item.name,
        label: item.name,
        group: 'المواد النظرية (محاضرات)',
        badge: 'محاضرة',
        badgeType: 'lecture',
      }));
    const labs = courseOptions
      .filter((c) => c.type === 'lab')
      .map((item) => ({
        key: `lab-${item.name}`,
        value: item.name,
        label: item.name,
        group: 'المختبرات',
        badge: 'مختبر',
        badgeType: 'lab',
      }));
    return [...lectures, ...labs];
  }, [courseOptions]);

  // دمج القاعات والمختبرات الأساسية مع أي قاعات محفوظة مسبقاً
  const roomOptions = useMemo(() => {
    const map = new Map();
    AVAILABLE_ROOMS.forEach((item) => map.set(item.name, item));
    catalogCourses.forEach((c) => {
      if (c.room && !map.has(c.room)) {
        const category = c.room.includes('مختبر') ? 'lab' : 'hall';
        map.set(c.room, { name: c.room, category });
      }
    });
    return Array.from(map.values());
  }, [catalogCourses]);

  const hallRoomOptions = useMemo(
    () => roomOptions.filter((r) => r.category === 'hall'),
    [roomOptions]
  );
  const labRoomOptions = useMemo(
    () => roomOptions.filter((r) => r.category === 'lab'),
    [roomOptions]
  );

  const editingCourse = useMemo(
    () =>
      editingCourseId !== null
        ? catalogCourses.find((c) => c.id === editingCourseId) || null
        : null,
    [catalogCourses, editingCourseId]
  );

  // خيارات الدكاترة: المتاحون فقط، مع إبقاء الدكتور الحالي عند تعديل مادة قديمة إذا صار غير متاح
  const selectableDoctorOptions = useMemo(() => {
    const active = doctors.filter((doc) => doc.isAvailable);

    if (editingCourse?.doctor && !active.some((d) => d.name === editingCourse.doctor)) {
      const existingDoc = doctors.find((d) => d.name === editingCourse.doctor);
      return [
        {
          id: existingDoc?.id ?? editingCourse.doctorId ?? `legacy-${editingCourse.doctor}`,
          name: editingCourse.doctor,
          isAvailable: false,
        },
        ...active,
      ];
    }

    return active;
  }, [doctors, editingCourse]);

  // تجهيز خيارات الدكاترة لقائمة البحث داخل النافذة
  const searchableDoctorOptions = useMemo(
    () =>
      selectableDoctorOptions.map((doc) => ({
        key: doc.id,
        value: doc.name,
        label: doc.name,
        badge: !doc.isAvailable ? 'غير متاح حالياً' : undefined,
        badgeType: !doc.isAvailable ? 'unavailable' : undefined,
      })),
    [selectableDoctorOptions]
  );

  const selectedDoctorObj = useMemo(
    () => selectableDoctorOptions.find((d) => d.name === formData.doctor) || null,
    [selectableDoctorOptions, formData.doctor]
  );
  const isSelectedDoctorUnavailable = Boolean(
    selectedDoctorObj && !selectedDoctorObj.isAvailable
  );

  const hasSelectedCourse = Boolean(formData.name);
  const isLabSelected = hasSelectedCourse && formData.sessionType === 'lab';

  // الأوقات المقترحة حسب النوع ونمط الأيام
  const activeSlots =
    isLabSelected || formData.dayPattern === 'STT' ? HOURLY_SLOTS : MW_SLOTS;

  // تشغيل موديل توليد الجريدة
  const handleRunAiCatalog = () => {
    setIsGenerating(true);
    setFeedbackMsg('');
    setTimeout(() => {
      setIsGenerating(false);
      setCatalogGenerated(true);
      syncCatalogToStorage(isPublished, publishedAt, catalogCourses);
      setFeedbackMsg('✨ تم توليد الجريدة الدراسية بالذكاء الاصطناعي بنجاح دون أي تعارض زمني.');
    }, 2500);
  };

  // نشر الجريدة للطلاب
  const handlePublishCatalog = () => {
    const now = new Date().toLocaleString('ar-JO');
    setIsPublished(true);
    setPublishedAt(now);
    syncCatalogToStorage(true, now, catalogCourses);
    setFeedbackMsg('📢 تم نشر الجريدة الدراسية رسمياً وتحديث المواعيد في بوابة الطلبة!');
  };

  // إلغاء نشر الجريدة
  const handleUnpublishCatalog = () => {
    setIsPublished(false);
    syncCatalogToStorage(false, publishedAt, catalogCourses);
    setFeedbackMsg('🔒 تم إلغاء نشر الجريدة الدراسية وإخفاؤها عن حسابات الطلبة.');
  };

  // فتح نافذة إضافة مادة جديدة
  const handleOpenAddModal = () => {
    setEditingCourseId(null);
    setFormData(EMPTY_FORM);
    setFormError('');
    setIsFormModalOpen(true);
  };

  // فتح نافذة تعديل مادة موجودة (اسم المادة ونوعها ثابتان)
  const handleOpenEditModal = (course) => {
    const sessionType = inferCourseType(course.name, course);
    const dayPattern = detectDayPattern(course.days);
    const labDay = detectLabDay(course.days);
    const validSlots =
      sessionType === 'lab' || dayPattern === 'STT' ? HOURLY_SLOTS : MW_SLOTS;
    const matchedSlot = validSlots.find((s) => s.value === (course.time || '').trim());

    setEditingCourseId(course.id);
    setFormData({
      name: course.name || '',
      sessionType,
      doctor: course.doctor || '',
      dayPattern,
      labDay,
      time: matchedSlot ? matchedSlot.value : validSlots[0].value,
      room: course.room || '',
    });
    setFormError('');
    setIsFormModalOpen(true);
  };

  // تغيير المادة (يعمل في الإضافة فقط؛ ممنوع أثناء التعديل)
  const handleCourseChange = (selectedName) => {
    if (editingCourseId !== null) return;
    setFormError('');
    const matchedOption = courseOptions.find((opt) => opt.name === selectedName);
    const nextType = matchedOption
      ? matchedOption.type
      : inferCourseType(selectedName);

    setFormData((prev) => {
      const nextSlots =
        nextType === 'lab' || prev.dayPattern === 'STT' ? HOURLY_SLOTS : MW_SLOTS;
      const stillValid = nextSlots.some((s) => s.value === prev.time);

      return {
        ...prev,
        name: selectedName,
        sessionType: nextType,
        time: stillValid ? prev.time : nextSlots[0].value,
      };
    });
  };

  // تبديل نمط الأيام للمحاضرة (ح ث خ / ن ر) مع ضبط الأوقات تلقائياً
  const handleDayPatternChange = (nextPattern) => {
    setFormError('');
    setFormData((prev) => {
      const nextSlots = nextPattern === 'STT' ? HOURLY_SLOTS : MW_SLOTS;
      const stillValid = nextSlots.some((s) => s.value === prev.time);
      return {
        ...prev,
        dayPattern: nextPattern,
        time: stillValid ? prev.time : nextSlots[0].value,
      };
    });
  };

  // اختيار يوم المختبر (الأحد أو الثلاثاء أو الخميس)
  const handleLabDayChange = (nextLabDay) => {
    setFormError('');
    setFormData((prev) => ({
      ...prev,
      labDay: nextLabDay,
    }));
  };

  // حفظ المادة (إضافة أو تعديل) مع تثبيت الاسم والنوع عند التعديل والتحقق من التعارض
  const handleSaveCourse = async (e) => {
    e.preventDefault();
    setFormError('');

    const isEditing = editingCourse !== null;
    const name = isEditing ? editingCourse.name : formData.name.trim();
    const doctor = formData.doctor.trim();
    const room = formData.room.trim();

    if (!name || !doctor || !room) {
      setFormError('⚠️ يرجى اختيار المادة والمدرس والقاعة / المختبر.');
      return;
    }

    // منع إسناد مادة جديدة (أو نقل مادة قائمة) لدكتور غير متاح
    const matchedDoctor = doctors.find((d) => d.name === doctor);
    const isKeepingCurrentDoctor =
      isEditing && editingCourse.doctor === doctor;

    if (!isKeepingCurrentDoctor && matchedDoctor && !matchedDoctor.isAvailable) {
      setFormError(
        `⚠️ لا يمكن إسناد المادة للدكتور (${doctor}) لأن حسابه غير متاح حالياً.`
      );
      return;
    }

    const matchedOption = courseOptions.find((opt) => opt.name === name);
    const sessionType = isEditing
      ? inferCourseType(editingCourse.name, editingCourse)
      : matchedOption
      ? matchedOption.type
      : inferCourseType(name);

    const currentSlots =
      sessionType === 'lab' || formData.dayPattern === 'STT'
        ? HOURLY_SLOTS
        : MW_SLOTS;

    if (!currentSlots.some((s) => s.value === formData.time)) {
      setFormError('⚠️ يرجى اختيار وقت صحيح من الأوقات المقترحة.');
      return;
    }

    const selectedLabDayObj = LAB_DAY_OPTIONS.find(
      (opt) => opt.key === formData.labDay
    );

    if (sessionType === 'lab' && !selectedLabDayObj) {
      setFormError('⚠️ يرجى اختيار يوم المختبر (الأحد أو الثلاثاء أو الخميس).');
      return;
    }

    const formattedDays =
      sessionType === 'lab'
        ? selectedLabDayObj.code
        : formData.dayPattern === 'MW'
        ? 'ن ر'
        : 'ح ث خ';

    const selectedDayCodes = formattedDays.split(/\s+/);
    const formattedTime = formData.time;
    const [startStr, endStr] = formattedTime.split('-');
    const startMins = parseTimeToMinutes(startStr);
    const endMins = parseTimeToMinutes(endStr);

    if (startMins === null || endMins === null || endMins <= startMins) {
      setFormError('⚠️ تعذر قراءة الوقت المحدد.');
      return;
    }

    // فحص التعارض الزمني للمدرس والقاعة مع جميع المواد (وليس المفلترة فقط)
    for (const existing of catalogCourses) {
      if (editingCourseId !== null && existing.id === editingCourseId) continue;

      const existingDays = (existing.days || '').split(/\s+/).filter(Boolean);
      const hasSharedDay = selectedDayCodes.some((d) => existingDays.includes(d));
      if (!hasSharedDay) continue;

      const [exStartStr, exEndStr] = (existing.time || '').split('-');
      const exStart = parseTimeToMinutes(exStartStr);
      const exEnd = parseTimeToMinutes(exEndStr);

      const isTimeOverlapping =
        exStart !== null && exEnd !== null && startMins < exEnd && exStart < endMins;

      if (isTimeOverlapping) {
        if (existing.doctor === doctor) {
          setFormError(
            `⚠️ تعارض مدرس: (${doctor}) لديه مادة (${existing.name}) في نفس اليوم والوقت (${existing.time}).`
          );
          return;
        }

        if (existing.room === room) {
          setFormError(
            `⚠️ تعارض قاعة: (${room}) محجوزة لمادة (${existing.name}) في نفس اليوم والوقت (${existing.time}).`
          );
          return;
        }
      }
    }

    const payload = {
      name,
      sessionType,
      doctorId: matchedDoctor?.id ?? editingCourse?.doctorId ?? null,
      doctor,
      days: formattedDays,
      time: formattedTime,
      room,
    };

    // TODO: عند تجهيز مسارات حفظ الجريدة في الباك إند، فعّل الطلب التالي:
    // try {
    //   if (editingCourseId !== null) {
    //     await api.patch(`/admin/gazette/${editingCourseId}`, payload);
    //   } else {
    //     await api.post('/admin/gazette', payload);
    //   }
    // } catch (err) {
    //   setFormError(err.message || 'تعذر حفظ المادة على الخادم.');
    //   return;
    // }

    let updatedCourses;
    if (editingCourseId !== null) {
      updatedCourses = catalogCourses.map((c) =>
        c.id === editingCourseId ? { ...c, ...payload } : c
      );
      setFeedbackMsg(`✅ تم تعديل بيانات مادة «${name}» بنجاح.`);
    } else {
      const newCourse = { id: Date.now(), ...payload };
      updatedCourses = [...catalogCourses, newCourse];
      setFeedbackMsg(`➕ تمت إضافة مادة «${name}» إلى الجريدة الدراسية بنجاح.`);
    }

    setCatalogCourses(updatedCourses);
    syncCatalogToStorage(isPublished, publishedAt, updatedCourses);
    setIsFormModalOpen(false);
    setEditingCourseId(null);
  };

  // تأكيد حذف مادة من الجريدة
  const handleConfirmDelete = () => {
    if (!courseToDelete) return;
    const updatedCourses = catalogCourses.filter((c) => c.id !== courseToDelete.id);
    setCatalogCourses(updatedCourses);
    syncCatalogToStorage(isPublished, publishedAt, updatedCourses);
    setFeedbackMsg(`🗑️ تم حذف مادة «${courseToDelete.name}» من الجريدة.`);
    setCourseToDelete(null);
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="admin" />

      <main className="main-content-area">
        <div className="catalog-admin-container">

          <div className="admin-header-row">
            <div>
              <h1 className="admin-page-title">🗓️ إدارة وتوليد الجريدة الدراسية (Course Catalog)</h1>
              <p className="admin-page-subtitle">
                توليد ومحاكاة المواد والقاعات الدراسية بالذكاء الاصطناعي بناءً على رغبات الطلاب والأنصبة
              </p>
            </div>

            <button className="btn-run-ai" onClick={handleRunAiCatalog} disabled={isGenerating}>
              {isGenerating ? 'جاري التحليل والمحاكاة... ⏳' : '🤖 توليد الجريدة بالـ AI'}
            </button>
          </div>

          {/* شريط حالة النشر */}
          <div className={`cat-status-banner ${isPublished ? 'published' : 'draft'}`}>
            <div>
              {isPublished
                ? `🟢 الحالة: الجريدة منشورة حالياً للطلاب${publishedAt ? ` • وقت النشر: ${publishedAt}` : ''}`
                : '🟡 الحالة: مسودة غير منشورة (لن تظهر الجريدة للطلاب إلا بعد الضغط على زر النشر)'}
            </div>
            <span>عدد المواد المضافة: {catalogCourses.length}</span>
          </div>

          {/* رسالة التنبيه والتأكيد */}
          {feedbackMsg && <div className="cat-feedback-banner">{feedbackMsg}</div>}

          {/* أنيميشن التحميل عند التوليد */}
          {isGenerating && (
            <div className="ai-loading-card">
              <div className="ai-brain-spinner">🤖⚡</div>
              <h3>جاري محاكاة وتوليد الجريدة الأنسب...</h3>
              <p>تحليل رغبات 1,240 طالب ومطابقتها مع تفرغ 48 مدرس والقاعات المتاحة لتفادي التعارض بنسبة 100%.</p>
            </div>
          )}

          {/* عرض نتائج الجريدة */}
          <div className="admin-card">
            <div className="card-header-styled">
              <div>
                <h3>📋 المواد والجدول الدراسي المخصص للفصل القادم</h3>
                <span className="card-subtitle">
                  {catalogGenerated
                    ? '✨ تم التوليد بنجاح عبر الذكاء الاصطناعي (0 تعارض زمني)'
                    : 'يمكنك إضافة أو تعديل أو حذف المواد يدوياً قبل النشر'}
                </span>
              </div>

              <div className="cat-publish-actions">
                <button
                  type="button"
                  className="btn-add-catalog-course"
                  onClick={handleOpenAddModal}
                >
                  ➕ إضافة مادة
                </button>

                {(catalogGenerated || isPublished || catalogCourses.length > 0) && (
                  <>
                    {!isPublished ? (
                      <button
                        type="button"
                        className="btn-publish-catalog"
                        onClick={handlePublishCatalog}
                      >
                        📢 نشر الجريدة رسمياً للطلاب
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-unpublish-catalog"
                        onClick={handleUnpublishCatalog}
                      >
                        🔒 إلغاء النشر (إخفاء عن الطلاب)
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* بار البحث المباشر عن مادة أو دكتور داخل الجدول */}
            <div className="cat-table-search-row">
              <div className="cat-table-search-box">
                <span className="cat-table-search-icon" aria-hidden="true">🔍</span>
                <input
                  type="text"
                  className="cat-table-search-input"
                  placeholder="ابحث باسم المادة أو اسم المدرس..."
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  aria-label="البحث باسم المادة أو اسم المدرس"
                />
                {tableSearch && (
                  <button
                    type="button"
                    className="cat-table-search-clear"
                    onClick={() => setTableSearch('')}
                    aria-label="مسح البحث"
                  >
                    ×
                  </button>
                )}
              </div>

              {tableSearch.trim() !== '' && (
                <span className="cat-search-count">
                  عرض {filteredCatalogCourses.length} من أصل {catalogCourses.length} مادة
                </span>
              )}
            </div>

            <div className="table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>اسم المادة</th>
                    <th>النوع</th>
                    <th>المدرس المقترح</th>
                    <th>الأيام</th>
                    <th>الوقت</th>
                    <th>القاعة</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {catalogCourses.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="cat-empty-row">
                        لا توجد مواد مضافة في الجريدة حالياً. اضغط على «➕ إضافة مادة» للبدء.
                      </td>
                    </tr>
                  ) : filteredCatalogCourses.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="cat-empty-row">
                        لا توجد نتائج مطابقة للبحث «{tableSearch}».
                        {' '}
                        <button
                          type="button"
                          className="cat-reset-search-link"
                          onClick={() => setTableSearch('')}
                        >
                          إظهار كل المواد
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredCatalogCourses.map((c) => {
                      const labFlag = isCourseLab(c);
                      return (
                        <tr key={c.id}>
                          <td><strong>{c.name}</strong></td>
                          <td>
                            <span className={`cat-type-pill ${labFlag ? 'lab' : 'lecture'}`}>
                              {labFlag ? 'مختبر' : 'محاضرة'}
                            </span>
                          </td>
                          <td>{c.doctor}</td>
                          <td><span className="days-pill">{formatDaysLabel(c.days)}</span></td>
                          <td>
                            <span className="time-tag">
                              ⏰{' '}
                              <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                                {c.time}
                              </span>
                            </span>
                          </td>
                          <td><span className="room-tag">🏛️ {c.room}</span></td>
                          <td>
                            <div className="cat-row-actions">
                              <button
                                type="button"
                                className="btn-cat-edit"
                                onClick={() => handleOpenEditModal(c)}
                                title="تعديل المادة"
                              >
                                ✏️ تعديل
                              </button>
                              <button
                                type="button"
                                className="btn-cat-delete"
                                onClick={() => setCourseToDelete(c)}
                                title="حذف المادة"
                              >
                                🗑️ حذف
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

          </div>

          {/* نافذة إضافة أو تعديل مادة */}
          {isFormModalOpen && (
            <div className="cat-modal-overlay" onClick={() => setIsFormModalOpen(false)}>
              <div className="cat-modal-box" onClick={(e) => e.stopPropagation()}>
                <div className="cat-modal-header">
                  <div>
                    <h3>{editingCourseId !== null ? '✏️ تعديل بيانات المادة' : '➕ إضافة مادة جديدة للجريدة'}</h3>
                    <p>
                      {editingCourseId !== null
                        ? 'اسم المادة ونوعها ثابتان؛ يمكنك تعديل المدرس والقاعة والأيام والوقت فقط'
                        : 'اختر المادة وسيفتح تلقائياً خيار المحاضرة أو المختبر مع الأيام والأوقات المناسبة'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="cat-modal-close"
                    onClick={() => setIsFormModalOpen(false)}
                  >
                    ✕
                  </button>
                </div>

                {formError && <div className="cat-modal-error">{formError}</div>}

                <form onSubmit={handleSaveCourse} className="cat-modal-form">
                  <div className="cat-form-grid">
                    {/* اسم المادة: قابل للبحث عند الإضافة، وثابت مع نوعه عند التعديل */}
                    <div className="cat-form-group cat-full-width">
                      <div className="cat-course-label-row">
                        <label htmlFor={editingCourseId !== null ? undefined : 'cat-course-select'}>
                          اسم المادة
                        </label>
                        {hasSelectedCourse && (
                          <span
                            className={`cat-auto-type-badge ${
                              editingCourseId !== null
                                ? 'locked'
                                : isLabSelected
                                ? 'lab'
                                : 'lecture'
                            }`}
                          >
                            {editingCourseId !== null
                              ? isLabSelected
                                ? '🔒 ثابت: مختبر'
                                : '🔒 ثابت: محاضرة'
                              : isLabSelected
                              ? 'تلقائي: مختبر'
                              : 'تلقائي: محاضرة'}
                          </span>
                        )}
                      </div>

                      {editingCourseId !== null ? (
                        <div
                          className="cat-locked-field"
                          aria-label="اسم المادة ونوعها (ثابت لا يمكن تغييره)"
                          aria-readonly="true"
                        >
                          <span className="cat-locked-field-text">{formData.name}</span>
                          <span
                            className={`cat-ss-badge ${
                              isLabSelected ? 'lab' : 'lecture'
                            }`}
                          >
                            {isLabSelected ? 'مختبر' : 'محاضرة'}
                          </span>
                        </div>
                      ) : (
                        <SearchableSelect
                          id="cat-course-select"
                          value={formData.name}
                          options={searchableCourseOptions}
                          placeholder="-- اختر المادة --"
                          searchPlaceholder="ابحث عن اسم المادة أو مختبر..."
                          emptyText="لا توجد مادة مطابقة لبحثك"
                          onChange={handleCourseChange}
                        />
                      )}
                    </div>

                    {/* اختيار المدرس مع بار بحث داخلي (المتاحون فقط من الباك إند) */}
                    <div className="cat-form-group">
                      <label htmlFor="cat-doctor-select">المدرس</label>
                      <SearchableSelect
                        id="cat-doctor-select"
                        value={formData.doctor}
                        options={searchableDoctorOptions}
                        placeholder="-- اختر المدرس --"
                        searchPlaceholder="ابحث باسم المدرس..."
                        emptyText="لا يوجد مدرس مطابق لبحثك"
                        onChange={(selectedDoctor) => {
                          setFormError('');
                          setFormData((prev) => ({ ...prev, doctor: selectedDoctor }));
                        }}
                      />
                      {isSelectedDoctorUnavailable && (
                        <small
                          style={{
                            display: 'block',
                            marginTop: '6px',
                            padding: '6px 10px',
                            borderRadius: '8px',
                            background: '#fffbeb',
                            border: '1px solid #fcd34d',
                            color: '#92400e',
                            fontSize: '12px',
                            fontWeight: 700,
                          }}
                        >
                          هذا الدكتور معطّل أو غير متاح حالياً؛ يُفضّل اختيار مدرس متاح.
                        </small>
                      )}
                    </div>

                    {/* القاعة / المختبر كـ Listbox */}
                    <div className="cat-form-group">
                      <label htmlFor="cat-room-select">القاعة / المختبر</label>
                      <select
                        id="cat-room-select"
                        className="cat-select"
                        value={formData.room}
                        onChange={(e) => {
                          setFormError('');
                          setFormData({ ...formData, room: e.target.value });
                        }}
                      >
                        <option value="" disabled>
                          -- اختر القاعة / المختبر --
                        </option>
                        <optgroup label="القاعات الدراسية">
                          {hallRoomOptions.map((room) => (
                            <option key={room.name} value={room.name}>
                              {room.name}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="المختبرات">
                          {labRoomOptions.map((room) => (
                            <option key={room.name} value={room.name}>
                              {room.name}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>

                    {/* الأيام والأوقات تظهر تلقائياً بناءً على المادة المختارة */}
                    {!hasSelectedCourse ? (
                      <div className="cat-form-group cat-full-width">
                        <div className="cat-await-course-box">
                          اختر المادة من القائمة أعلاه وسيحدد النظام تلقائياً إن كانت <strong>محاضرة</strong> أو <strong>مختبر</strong> مع عرض الأيام والأوقات المقترحة المناسبة.
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="cat-form-group cat-full-width">
                          <label>{isLabSelected ? 'يوم المختبر' : 'أيام المحاضرة'}</label>

                          {isLabSelected ? (
                            <div
                              className="cat-lab-day-options"
                              role="radiogroup"
                              aria-label="اختيار يوم المختبر"
                            >
                              {LAB_DAY_OPTIONS.map((dayOpt) => {
                                const active = formData.labDay === dayOpt.key;
                                return (
                                  <button
                                    key={dayOpt.key}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    className={`cat-pattern-card ${active ? 'active' : ''}`}
                                    onClick={() => handleLabDayChange(dayOpt.key)}
                                  >
                                    <strong>{dayOpt.label}</strong>
                                    <span>مدة المختبر: ساعة واحدة</span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="cat-day-patterns">
                              {DAY_PATTERNS.map((pattern) => {
                                const active = formData.dayPattern === pattern.key;
                                return (
                                  <button
                                    key={pattern.key}
                                    type="button"
                                    className={`cat-pattern-card ${active ? 'active' : ''}`}
                                    onClick={() => handleDayPatternChange(pattern.key)}
                                  >
                                    <strong>{pattern.label}</strong>
                                    <span>مدة المحاضرة: {pattern.durationLabel}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="cat-form-group cat-full-width">
                          <div className="cat-slots-header">
                            <label>الأوقات المقترحة</label>
                            <span className="cat-duration-badge">
                              {isLabSelected || formData.dayPattern === 'STT'
                                ? 'ساعة واحدة'
                                : 'ساعة ونصف'}
                            </span>
                          </div>
                          <div className="cat-slots-grid">
                            {activeSlots.map((slot) => {
                              const active = formData.time === slot.value;
                              return (
                                <button
                                  key={slot.value}
                                  type="button"
                                  className={`cat-slot-btn ${active ? 'active' : ''}`}
                                  onClick={() => {
                                    setFormError('');
                                    setFormData({ ...formData, time: slot.value });
                                  }}
                                >
                                  {slot.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="cat-modal-footer">
                    <button type="submit" className="btn-cat-save">
                      {editingCourseId !== null ? '💾 حفظ التعديلات' : '➕ إضافة إلى الجريدة'}
                    </button>
                    <button
                      type="button"
                      className="btn-cat-cancel"
                      onClick={() => setIsFormModalOpen(false)}
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* نافذة تأكيد حذف مادة */}
          {courseToDelete && (
            <div className="cat-modal-overlay" onClick={() => setCourseToDelete(null)}>
              <div className="cat-modal-box cat-confirm-box" onClick={(e) => e.stopPropagation()}>
                <h3>🗑️ تأكيد حذف المادة</h3>
                <p>
                  هل أنت متأكد من حذف مادة <strong>«{courseToDelete.name}»</strong> (
                  <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                    {courseToDelete.time}
                  </span>
                  ) من الجريدة الدراسية؟
                </p>
                <div className="cat-modal-footer">
                  <button type="button" className="btn-cat-confirm-delete" onClick={handleConfirmDelete}>
                    نعم، احذف المادة
                  </button>
                  <button
                    type="button"
                    className="btn-cat-cancel"
                    onClick={() => setCourseToDelete(null)}
                  >
                    تراجع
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
