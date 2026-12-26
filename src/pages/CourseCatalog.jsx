import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAiGeneration } from '../hooks/useAiGeneration';
import AiGenerationCard from '../components/AiGenerationCard';
import GenerateWizard from '../components/GenerateWizard';
import './CourseCatalogAdmin.css';

const DAY_FULL_NAMES = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const SINGLE_DAY_LABELS = {
  ح: 'الأحد',
  ن: 'الإثنين',
  ث: 'الثلاثاء',
  ر: 'الأربعاء',
  خ: 'الخميس',
  ج: 'الجمعة',
  س: 'السبت',
};

const EMPTY_FORM = {
  courseId: '',
  instructorId: '',
  roomId: '',
  daysKey: '',
  start: '',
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

const makeDaysKey = (daysArr = []) =>
  [...daysArr].sort((a, b) => a - b).join(',');

const formatDaysString = (daysStr) => {
  const clean = (daysStr || '').trim().replace(/\s+/g, ' ');
  if (clean === 'ح ث خ') return 'أحد - ثلاثاء - خميس';
  if (clean === 'ن ر') return 'إثنين - أربعاء';
  if (SINGLE_DAY_LABELS[clean]) return SINGLE_DAY_LABELS[clean];
  return clean || '—';
};

const formatDaysArrayLabel = (daysArr = []) => {
  const sorted = [...daysArr].sort((a, b) => a - b);
  if (sorted.length === 1) return DAY_FULL_NAMES[sorted[0]] || '';
  const key = sorted.join(',');
  if (key === '0,2,4') return 'أحد - ثلاثاء - خميس';
  if (key === '1,3') return 'إثنين - أربعاء';
  return sorted
    .map((d) => DAY_FULL_NAMES[d] || '')
    .filter(Boolean)
    .join(' - ');
};

const formatTime12Ar = (hhmm) => {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '';
  const [hStr, mStr] = hhmm.split(':');
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'م' : 'ص';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${suffix}`;
};

const formatSlotDurationLabel = (start, end) => {
  if (!start || !end) return '';
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return '';
  const diff = eh * 60 + em - (sh * 60 + sm);
  if (diff === 60) return 'ساعة واحدة';
  if (diff === 90) return 'ساعة ونصف';
  if (diff === 120) return 'ساعتان';
  if (diff === 180) return '3 ساعات';
  if (diff > 0) return `${diff} دقيقة`;
  return '';
};

// قائمة اختيار مزوّدة ببار بحث داخلي (للمواد عند الإضافة، وللمدرسين)
function SearchableSelect({
  id,
  value,
  options,
  placeholder,
  searchPlaceholder,
  emptyText = 'لا توجد نتائج مطابقة',
  disabled = false,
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
      normalizeArabic(
        `${opt.label} ${opt.badge || ''} ${opt.searchText || ''}`
      ).includes(normalizedQuery)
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
    if (disabled) return;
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
    <div
      className={`cat-ss-wrapper ${isOpen ? 'is-open' : ''}`}
      ref={wrapperRef}
    >
      <button
        id={id}
        type="button"
        disabled={disabled}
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
        <span className="cat-ss-arrow" aria-hidden="true">
          ▾
        </span>
      </button>

      {isOpen && (
        <div className="cat-ss-dropdown">
          <div className="cat-ss-search-box">
            <span className="cat-ss-search-icon" aria-hidden="true">
              🔍
            </span>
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
                        <span className="cat-ss-option-label">
                          {opt.label}
                        </span>
                        {opt.badge && (
                          <span
                            className={`cat-ss-badge ${opt.badgeType || ''}`}
                          >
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
  const { data, loading, error, reload } = useApi('/admin/gazette');

  // بيانات نافذة الإضافة والتعديل من الباك إند (/admin/gazette/sections/form-data)
  const [formCatalog, setFormCatalog] = useState({
    loaded: false,
    loading: false,
    error: '',
    courses: [],
    instructors: [],
    rooms: [],
  });

  // البحث والرسائل وحالة النشر
  const [tableSearch, setTableSearch] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const [publishLoading, setPublishLoading] = useState(false);

  // حالات نافذة الإضافة والتعديل
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState(null);
  const [editingSectionDetail, setEditingSectionDetail] = useState(null);
  const [editLoading, setEditLoading] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // حالة جلب الأوقات المتاحة وفحص التعارض من الباك إند
  const [timesState, setTimesState] = useState({
    loading: false,
    error: '',
    times: [],
    availableCount: 0,
  });
  const [timesReloadKey, setTimesReloadKey] = useState(0);
  // نافذة تأكيد حذف الشعبة
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, code, name, section, inDrafts }
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const modalSessionRef = useRef(0);

  // جلب بيانات النافذة (المواد، الدكاترة المتاحين، القاعات)
  const loadFormData = useCallback(async () => {
    setFormCatalog((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const res = await api.get('/admin/gazette/sections/form-data');
      const payload = {
        loaded: true,
        loading: false,
        error: '',
        courses: Array.isArray(res.data?.courses) ? res.data.courses : [],
        instructors: Array.isArray(res.data?.instructors)
          ? res.data.instructors
          : [],
        rooms: Array.isArray(res.data?.rooms) ? res.data.rooms : [],
      };
      setFormCatalog(payload);
      return payload;
    } catch (err) {
      const msg = err.message || 'تعذّر تحميل بيانات المواد والدكاترة والقاعات.';
      setFormCatalog((prev) => ({ ...prev, loading: false, error: msg }));
      return null;
    }
  }, []);

  useEffect(() => {
    loadFormData();
  }, [loadFormData]);

  // ---------- توليد الجريدة بالـ AI ----------
  // حالة التشغيل من GET /admin/gazette/generate/latest، ولما يخلص بنحدّث الجريدة
  const [wizard, setWizard] = useState({ open: false, step: 1 });
  const ai = useAiGeneration({
    onFinished: (run) => {
      if (run.status === 'SUCCEEDED') {
        setFeedbackMsg(
          `🤖 تم إنشاء الجريدة بالـ AI (${run.summary?.sections ?? 0} شعبة). راجعها وعدّل عليها، وبعدين انشرها.`
        );
        reload();
        loadFormData();
      } else {
        setActionError(run.error || 'فشل إنشاء الجريدة بالـ AI.');
      }
    },
  });
  // وهو شغّال: الإضافة والتعديل والحذف والنشر مقفولين
  const isGenerating = ai.isRunning;

  const openWizard = (step = 1) => {
    setFeedbackMsg('');
    setActionError('');
    setWizard({ open: true, step });
  };

  const semesterLabel = data?.semester?.label || '';
  const status = data?.status ?? null; // 'PUBLISHED' | 'DRAFT' | null
  const isPublished = status === 'PUBLISHED';

  const sections = useMemo(
    () => (Array.isArray(data?.sections) ? data.sections : []),
    [data]
  );

  // خريطة المواد بالرمز لتحديد نوع المادة (محاضرة / مختبر) بدقة من الباك
  const courseByCode = useMemo(() => {
    const map = new Map();
    formCatalog.courses.forEach((c) => {
      if (c.code) map.set(c.code, c);
    });
    return map;
  }, [formCatalog.courses]);

  const getCourseIsLab = useCallback(
    (row) => {
      const matched = courseByCode.get(row.code);
      if (typeof matched?.isLab === 'boolean') return matched.isLab;
      const cleanName = (row.name || '').toLowerCase();
      const cleanDays = (row.days || '').trim();
      if (cleanName.includes('مختبر') || cleanName.includes('lab')) return true;
      if (Object.prototype.hasOwnProperty.call(SINGLE_DAY_LABELS, cleanDays)) {
        return true;
      }
      return false;
    },
    [courseByCode]
  );

  // تصفية صفوف الجدول حسب اسم المادة، رمزها، الشعبة، المدرس، أو القاعة
  const filteredSections = useMemo(() => {
    const normalizedQuery = normalizeArabic(tableSearch);
    if (!normalizedQuery) return sections;
    return sections.filter((c) =>
      normalizeArabic(
        `${c.name || ''} ${c.code || ''} ${c.section || ''} ${c.doctor || ''} ${c.room || ''}`
      ).includes(normalizedQuery)
    );
  }, [sections, tableSearch]);

  // المادة المختارة حالياً داخل النافذة (في الإضافة أو التعديل)
  const selectedCourseObj = useMemo(() => {
    if (editingSectionId !== null && editingSectionDetail?.course) {
      return editingSectionDetail.course;
    }
    if (!formData.courseId) return null;
    return (
      formCatalog.courses.find(
        (c) => String(c.courseId) === String(formData.courseId)
      ) || null
    );
  }, [editingSectionId, editingSectionDetail, formData.courseId, formCatalog.courses]);

  const hasSelectedCourse = Boolean(selectedCourseObj);
  const isLabSelected = Boolean(selectedCourseObj?.isLab);

  // خيارات المواد لقائمة البحث (عند الإضافة فقط)
  const searchableCourseOptions = useMemo(() => {
    const lectures = formCatalog.courses
      .filter((c) => !c.isLab)
      .map((c) => ({
        key: `lec-${c.courseId}`,
        value: String(c.courseId),
        label: `${c.name} (${c.code})`,
        searchText: `${c.code} ${c.hours} ساعات`,
        group: 'المواد النظرية (محاضرات)',
        badge: `محاضرة • ${c.hours} س`,
        badgeType: 'lecture',
      }));
    const labs = formCatalog.courses
      .filter((c) => c.isLab)
      .map((c) => ({
        key: `lab-${c.courseId}`,
        value: String(c.courseId),
        label: `${c.name} (${c.code})`,
        searchText: `${c.code} ${c.hours} ساعات`,
        group: 'المختبرات',
        badge: `مختبر • ${c.hours} س`,
        badgeType: 'lab',
      }));
    return [...lectures, ...labs];
  }, [formCatalog.courses]);

  // خيارات الدكاترة المتاحين + إبقاء الدكتور الحالي في التعديل لو صار غير متاح
  const selectableDoctorOptions = useMemo(() => {
    const active = formCatalog.instructors.map((doc) => ({
      instructorId: String(doc.instructorId),
      name: doc.name,
      department: doc.department || '',
      isAvailable: true,
    }));

    if (
      editingSectionId !== null &&
      editingSectionDetail?.instructorId !== null &&
      editingSectionDetail?.instructorId !== undefined
    ) {
      const currentId = String(editingSectionDetail.instructorId);
      if (!active.some((d) => d.instructorId === currentId)) {
        return [
          {
            instructorId: currentId,
            name: editingSectionDetail.instructorName || `دكتور #${currentId}`,
            department: '',
            isAvailable: false,
          },
          ...active,
        ];
      }
    }

    return active;
  }, [formCatalog.instructors, editingSectionId, editingSectionDetail]);

  const searchableDoctorOptions = useMemo(
    () =>
      selectableDoctorOptions.map((doc) => ({
        key: doc.instructorId,
        value: doc.instructorId,
        label: doc.department ? `${doc.name} (${doc.department})` : doc.name,
        searchText: `${doc.name} ${doc.department}`,
        badge: !doc.isAvailable ? 'غير متاح حالياً' : undefined,
        badgeType: !doc.isAvailable ? 'unavailable' : undefined,
      })),
    [selectableDoctorOptions]
  );

  const selectedDoctorObj = useMemo(
    () =>
      selectableDoctorOptions.find(
        (d) => d.instructorId === String(formData.instructorId)
      ) || null,
    [selectableDoctorOptions, formData.instructorId]
  );

  const isSelectedInstructorUnavailable = Boolean(
    selectedDoctorObj && !selectedDoctorObj.isAvailable
  );

  // تقسيم القاعات إلى قاعات دراسية ومختبرات
  const hallRoomOptions = useMemo(
    () => formCatalog.rooms.filter((r) => r.type === 'LECTURE_HALL'),
    [formCatalog.rooms]
  );
  const labRoomOptions = useMemo(
    () => formCatalog.rooms.filter((r) => r.type === 'LAB'),
    [formCatalog.rooms]
  );

  // جلب الأوقات المتاحة من الباك بمجرد اكتمال اختيار (المادة + المدرس + القاعة)
  useEffect(() => {
    const ready =
      isFormModalOpen &&
      !editLoading &&
      Boolean(formData.courseId) &&
      Boolean(formData.instructorId) &&
      Boolean(formData.roomId);

    if (!ready || isSelectedInstructorUnavailable) {
      setTimesState({ loading: false, error: '', times: [], availableCount: 0 });
      return undefined;
    }

    let cancelled = false;
    setTimesState((prev) => ({ ...prev, loading: true, error: '' }));

    const url =
      editingSectionId !== null
        ? `/admin/gazette/sections/${editingSectionId}/times?instructorId=${encodeURIComponent(
            formData.instructorId
          )}&roomId=${encodeURIComponent(formData.roomId)}`
        : `/admin/gazette/sections/times?courseId=${encodeURIComponent(
            formData.courseId
          )}&instructorId=${encodeURIComponent(
            formData.instructorId
          )}&roomId=${encodeURIComponent(formData.roomId)}`;

    api
      .get(url)
      .then((res) => {
        if (cancelled) return;
        const times = Array.isArray(res.data?.times) ? res.data.times : [];
        const availableCount = Number(
          res.data?.availableCount ?? times.filter((t) => t.available).length
        );

        setTimesState({ loading: false, error: '', times, availableCount });

        // تثبيت الاختيار الحالي لو لسه متاح، أو اختيار الموعد الحالي للشعبة، أو أول وقت متاح
        setFormData((prev) => {
          if (times.length === 0) {
            return prev.daysKey === '' && prev.start === ''
              ? prev
              : { ...prev, daysKey: '', start: '' };
          }

          const exactAvailable = times.find(
            (t) =>
              makeDaysKey(t.days) === prev.daysKey &&
              t.start === prev.start &&
              t.available
          );
          if (exactAvailable) return prev;

          const currentSlot = times.find((t) => t.current && t.available);
          if (currentSlot) {
            return {
              ...prev,
              daysKey: makeDaysKey(currentSlot.days),
              start: currentSlot.start,
            };
          }

          const sameGroupSlots = prev.daysKey
            ? times.filter((t) => makeDaysKey(t.days) === prev.daysKey)
            : [];
          if (sameGroupSlots.length > 0) {
            const firstAvail = sameGroupSlots.find((t) => t.available);
            return {
              ...prev,
              start: firstAvail ? firstAvail.start : '',
            };
          }

          const firstAvailableGlobal = times.find((t) => t.available);
          const fallbackSlot = firstAvailableGlobal || times[0];
          return {
            ...prev,
            daysKey: makeDaysKey(fallbackSlot.days),
            start: firstAvailableGlobal ? firstAvailableGlobal.start : '',
          };
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setTimesState({
          loading: false,
          error: err.message || 'تعذّر تحميل الأوقات المتاحة.',
          times: [],
          availableCount: 0,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [
    isFormModalOpen,
    editLoading,
    editingSectionId,
    formData.courseId,
    formData.instructorId,
    formData.roomId,
    isSelectedInstructorUnavailable,
    timesReloadKey,
  ]);

  // تجميع الأوقات حسب نمط الأيام / يوم المختبر كما ترجع من الباك إند
  const dayGroups = useMemo(() => {
    const map = new Map();
    timesState.times.forEach((slot) => {
      const daysKey = makeDaysKey(slot.days);
      if (!map.has(daysKey)) {
        map.set(daysKey, {
          daysKey,
          days: [...slot.days].sort((a, b) => a - b),
          daysLabel: formatDaysArrayLabel(slot.days),
          durationLabel: formatSlotDurationLabel(slot.start, slot.end),
          slots: [],
          availableCount: 0,
        });
      }
      const group = map.get(daysKey);
      group.slots.push(slot);
      if (slot.available) group.availableCount += 1;
    });
    return Array.from(map.values());
  }, [timesState.times]);

  const activeDayGroup = useMemo(
    () => dayGroups.find((g) => g.daysKey === formData.daysKey) || dayGroups[0] || null,
    [dayGroups, formData.daysKey]
  );

  const unavailableInActiveGroup = useMemo(
    () =>
      activeDayGroup
        ? activeDayGroup.slots.filter((s) => !s.available)
        : [],
    [activeDayGroup]
  );

  const selectedSlot = useMemo(() => {
    if (!formData.daysKey || !formData.start) return null;
    return (
      timesState.times.find(
        (t) =>
          makeDaysKey(t.days) === formData.daysKey && t.start === formData.start
      ) || null
    );
  }, [timesState.times, formData.daysKey, formData.start]);

  // نشر الجريدة رسمياً للطلاب: PATCH /admin/gazette/publish
  const handlePublishCatalog = async () => {
    if (sections.length === 0) return;
    setFeedbackMsg('');
    setActionError('');
    setPublishLoading(true);
    try {
      const res = await api.patch('/admin/gazette/publish');
      setFeedbackMsg(
        `📢 ${res.data?.message || 'تم نشر الجريدة الدراسية رسمياً للطلاب!'}`
      );
      await reload();
      ai.refresh();
    } catch (err) {
      setActionError(err.message || 'تعذّر نشر الجريدة الدراسية.');
    } finally {
      setPublishLoading(false);
    }
  };

  // إلغاء نشر الجريدة: PATCH /admin/gazette/unpublish
  const handleUnpublishCatalog = async () => {
    setFeedbackMsg('');
    setActionError('');
    setPublishLoading(true);
    try {
      const res = await api.patch('/admin/gazette/unpublish');
      setFeedbackMsg(
        `🔒 ${res.data?.message || 'تم إلغاء نشر الجريدة وإخفاؤها عن الطلبة.'}`
      );
      await reload();
      ai.refresh();
    } catch (err) {
      setActionError(err.message || 'تعذّر إلغاء نشر الجريدة الدراسية.');
    } finally {
      setPublishLoading(false);
    }
  };
// فتح نافذة تأكيد الحذف، ومعها عدد الطلاب اللي الشعبة بمسوداتهم
  const handleOpenDeleteModal = async (row) => {
    if (isGenerating) return;
    setFeedbackMsg('');
    setActionError('');
    setDeleteError('');
    setDeleteTarget({ id: row.id, code: row.code, name: row.name, section: row.section, inDrafts: null });
    try {
      const res = await api.get(`/admin/gazette/sections/${row.id}`);
      const inDrafts = Number(res.data?.section?.inDrafts ?? 0);
      setDeleteTarget((prev) => (prev && prev.id === row.id ? { ...prev, inDrafts } : prev));
    } catch (err) {
      if (err.status === 404) {
        // الشعبة انحذفت من أدمن ثاني: نسكّر النافذة ونحدّث الجدول
        setDeleteTarget(null);
        setActionError(err.message);
        await reload();
        return;
      }
      setDeleteError(err.message || 'تعذّر فحص مسودات الطلاب.');
      setDeleteTarget((prev) => (prev && prev.id === row.id ? { ...prev, inDrafts: -1 } : prev));
    }
  };

  const closeDeleteModal = () => {
    if (deleteLoading) return;
    setDeleteTarget(null);
    setDeleteError('');
  };

  // تنفيذ الحذف: DELETE /admin/gazette/sections/:sectionId
  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteLoading) return;
    setDeleteLoading(true);
    setDeleteError('');
    try {
      const res = await api.delete(`/admin/gazette/sections/${deleteTarget.id}`);
      const removed = Number(res.data?.removedFromDrafts ?? 0);
      setFeedbackMsg(
        `🗑️ ${res.data?.message || 'تم حذف الشعبة.'}${
          removed > 0 ? ` وانشالت من مسودات ${removed} طالب.` : ''
        }`
      );
      setDeleteTarget(null);
      await Promise.all([reload(), loadFormData()]);
    } catch (err) {
      if (err.status === 404) {
        setDeleteTarget(null);
        setActionError(err.message);
        await reload();
      } else {
        setDeleteError(err.message || 'تعذّر حذف الشعبة.');
      }
    } finally {
      setDeleteLoading(false);
    }
  };
  // إغلاق نافذة الإضافة / التعديل
  const closeFormModal = () => {
    if (saving) return;
    modalSessionRef.current += 1;
    setIsFormModalOpen(false);
    setEditingSectionId(null);
    setEditingSectionDetail(null);
    setEditLoading(false);
    setFormError('');
  };

  // فتح نافذة إضافة شعبة جديدة
  const handleOpenAddModal = () => {
    if (isGenerating) return;
    modalSessionRef.current += 1;
    setEditingSectionId(null);
    setEditingSectionDetail(null);
    setEditLoading(false);
    setFormData(EMPTY_FORM);
    setFormError('');
    setTimesState({ loading: false, error: '', times: [], availableCount: 0 });
    setIsFormModalOpen(true);
    loadFormData();
  };

  // فتح نافذة تعديل شعبة موجودة: GET /admin/gazette/sections/:sectionId
  const handleOpenEditModal = async (row) => {
    if (isGenerating) return;
    const sessionId = ++modalSessionRef.current;
    setEditingSectionId(row.id);
    setEditingSectionDetail(null);
    setEditLoading(true);
    setFormData(EMPTY_FORM);
    setFormError('');
    setTimesState({ loading: false, error: '', times: [], availableCount: 0 });
    setIsFormModalOpen(true);

    try {
      const [detailRes] = await Promise.all([
        api.get(`/admin/gazette/sections/${row.id}`),
        loadFormData(),
      ]);

      if (modalSessionRef.current !== sessionId) return;

      const sec = detailRes.data?.section;
      if (!sec) {
        setFormError('تعذّر قراءة بيانات الشعبة.');
        setEditLoading(false);
        return;
      }

      setEditingSectionDetail(sec);
      setFormData({
        courseId: String(sec.course.courseId),
        instructorId:
          sec.instructorId !== null && sec.instructorId !== undefined
            ? String(sec.instructorId)
            : '',
        roomId: String(sec.roomId),
        daysKey: makeDaysKey(sec.days),
        start: sec.start || '',
      });
      setEditLoading(false);
    } catch (err) {
      if (modalSessionRef.current !== sessionId) return;
      setFormError(err.message || 'تعذّر تحميل بيانات الشعبة للتعديل.');
      setEditLoading(false);
    }
  };

  // تغيير المادة (في وضع الإضافة فقط)
  const handleCourseChange = (selectedCourseId) => {
    if (editingSectionId !== null) return;
    setFormError('');
    setFormData((prev) => ({
      ...prev,
      courseId: selectedCourseId,
      daysKey: '',
      start: '',
    }));
  };

  // تبديل نمط الأيام / يوم المختبر
  const handleSelectDayGroup = (group) => {
    setFormError('');
    const sameStartAvail = group.slots.find(
      (s) => s.start === formData.start && s.available
    );
    const firstAvail = sameStartAvail || group.slots.find((s) => s.available);
    setFormData((prev) => ({
      ...prev,
      daysKey: group.daysKey,
      start: firstAvail ? firstAvail.start : '',
    }));
  };

  // حفظ الشعبة (POST للإضافة أو PATCH للتعديل)
  const handleSaveCourse = async (e) => {
    e.preventDefault();
    setFormError('');

    if (editLoading || timesState.loading) return;

    const isEditing = editingSectionId !== null;
    if (!formData.courseId || !formData.instructorId || !formData.roomId) {
      setFormError('⚠️ يرجى اختيار المادة والمدرس والقاعة / المختبر.');
      return;
    }

    if (isSelectedInstructorUnavailable) {
      setFormError(
        '⚠️ الدكتور المحدد غير متاح حالياً في هذا الفصل؛ يرجى اختيار مدرس متاح.'
      );
      return;
    }

    if (!selectedSlot || !selectedSlot.available) {
      setFormError('⚠️ يرجى اختيار يوم ووقت متاحين بدون تعارض.');
      return;
    }

    setSaving(true);
    try {
      const res = isEditing
        ? await api.patch(`/admin/gazette/sections/${editingSectionId}`, {
            instructorId: Number(formData.instructorId),
            roomId: Number(formData.roomId),
            days: selectedSlot.days,
            start: selectedSlot.start,
          })
        : await api.post('/admin/gazette/sections', {
            courseId: Number(formData.courseId),
            instructorId: Number(formData.instructorId),
            roomId: Number(formData.roomId),
            days: selectedSlot.days,
            start: selectedSlot.start,
          });

      setFeedbackMsg(
        `✅ ${
          res.data?.message ||
          (isEditing ? 'تم تعديل الشعبة بنجاح.' : 'تمت إضافة الشعبة بنجاح.')
        }`
      );
      modalSessionRef.current += 1;
      setIsFormModalOpen(false);
      setEditingSectionId(null);
      setEditingSectionDetail(null);
      await Promise.all([reload(), loadFormData()]);
    } catch (err) {
      setFormError(err.message || 'تعذّر حفظ الشعبة على الخادم.');
      // في حال صار تعارض لحظي (409)، نعيد جلب الأوقات ليظهر السبب فوراً
      if (err.status === 409) {
        setTimesReloadKey((k) => k + 1);
      }
    } finally {
      setSaving(false);
    }
  };

  const inlineError = actionError || (data ? error : '');
  const allSelectionsReady =
    Boolean(formData.courseId) &&
    Boolean(formData.instructorId) &&
    Boolean(formData.roomId);

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="admin" />

      <main className="main-content-area">
        <div className="catalog-admin-container">

          <div className="admin-header-row">
            <div>
              <h1 className="admin-page-title">
                🗓️ إدارة وتوليد الجريدة الدراسية (Course Catalog)
              </h1>
              <p className="admin-page-subtitle">
                {semesterLabel
                  ? `إدارة شعب ${semesterLabel} وفحص تعارض القاعات والمدرسين ونشرها للطلبة`
                  : 'إدارة شعب الفصل القادم وفحص تعارض القاعات والمدرسين ونشرها للطلبة'}
              </p>
            </div>

            <button
              type="button"
              className="btn-run-ai"
              onClick={() => openWizard(1)}
              disabled={isGenerating || isPublished || ai.loading}
              title={
                isGenerating
                  ? 'في إنشاء شغّال، استنى يخلص'
                  : isPublished
                  ? 'ألغِ نشر الجريدة أول إذا بدك تعيد الإنشاء'
                  : undefined
              }
            >
              {isGenerating ? '⏳ جاري الإنشاء...' : '🤖 توليد الجريدة بالـ AI'}
            </button>
          </div>

          {/* بطاقة حالة إنشاء الجريدة بالـ AI */}
          <AiGenerationCard
            ai={ai}
            semesterLabel={semesterLabel}
            publishLoading={publishLoading}
            onOpenWizard={openWizard}
            onUnpublish={handleUnpublishCatalog}
          />

          {loading && !data ? (
            <div
              className="admin-card"
              style={{ textAlign: 'center', padding: '40px' }}
            >
              <p>جاري تحميل الجريدة الدراسية...</p>
            </div>
          ) : error && !data ? (
            <div
              className="admin-card"
              style={{ textAlign: 'center', padding: '40px' }}
            >
              <p
                style={{
                  color: '#b91c1c',
                  fontWeight: 600,
                  marginBottom: '14px',
                }}
              >
                {error}
              </p>
              <button
                type="button"
                className="btn-publish-catalog"
                onClick={reload}
              >
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <>
              {/* شريط حالة النشر */}
              <div
                className={`cat-status-banner ${
                  isPublished ? 'published' : 'draft'
                }`}
              >
                <div>
                  {isPublished
                    ? `🟢 الحالة: جريدة ${semesterLabel} منشورة حالياً للطلاب`
                    : sections.length > 0
                    ? `🟡 الحالة: جريدة ${semesterLabel} مسودة غير منشورة (لن تظهر للطلاب إلا بعد الضغط على زر النشر)`
                    : `⚪ الحالة: لا توجد شعب مضافة لجريدة ${semesterLabel} حالياً`}
                </div>
                <span>عدد الشعب المضافة: {sections.length}</span>
              </div>

              {/* رسالة التنبيه والتأكيد */}
              {feedbackMsg && (
                <div className="cat-feedback-banner">{feedbackMsg}</div>
              )}

              {inlineError && (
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
                  ⚠️ {inlineError}
                </div>
              )}

              {/* عرض نتائج الجريدة */}
              <div className="admin-card">
                <div className="card-header-styled">
                  <div>
                    <h3>
                      📋 المواد والجدول الدراسي المخصص{' '}
                      {semesterLabel ? `لـ ${semesterLabel}` : 'للفصل القادم'}
                    </h3>
                    <span className="card-subtitle">
                      {isPublished
                        ? 'الجريدة منشورة حالياً للطلبة — يمكنك إضافة أو تعديل الشعب مباشرة'
                        : 'يمكنك إضافة أو تعديل الشعب مع فحص التعارض تلقائياً قبل النشر'}
                    </span>
                  </div>

                  <div className="cat-publish-actions">
                    <button
                      type="button"
                      className="btn-add-catalog-course"
                      onClick={handleOpenAddModal}
                      disabled={publishLoading || isGenerating}
                    >
                      ➕ إضافة مادة
                    </button>

                    {!isPublished ? (
                      <button
                        type="button"
                        className="btn-publish-catalog"
                        disabled={publishLoading || isGenerating || sections.length === 0}
                        title={
                          sections.length === 0
                            ? 'أضف شعبة واحدة على الأقل قبل النشر'
                            : undefined
                        }
                        onClick={handlePublishCatalog}
                      >
                        {publishLoading
                          ? 'جاري النشر... ⏳'
                          : '📢 نشر الجريدة رسمياً للطلاب'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-unpublish-catalog"
                        disabled={publishLoading || isGenerating}
                        onClick={handleUnpublishCatalog}
                      >
                        {publishLoading
                          ? 'جاري الإلغاء... ⏳'
                          : '🔒 إلغاء النشر (إخفاء عن الطلاب)'}
                      </button>
                    )}
                  </div>
                </div>

                {/* بار البحث المباشر داخل الجدول */}
                <div className="cat-table-search-row">
                  <div className="cat-table-search-box">
                    <span className="cat-table-search-icon" aria-hidden="true">
                      🔍
                    </span>
                    <input
                      type="text"
                      className="cat-table-search-input"
                      placeholder="ابحث باسم المادة، الرمز، الشعبة، المدرس، أو القاعة..."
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
                      عرض {filteredSections.length} من أصل {sections.length}{' '}
                      شعبة
                    </span>
                  )}
                </div>

                <div className="table-responsive cat-courses-scroll">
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
                      {sections.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="cat-empty-row">
                            لا توجد شعب مضافة في الجريدة حالياً. اضغط على «➕
                            إضافة مادة» للبدء.
                          </td>
                        </tr>
                      ) : filteredSections.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="cat-empty-row">
                            لا توجد نتائج مطابقة للبحث «{tableSearch}».{' '}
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
                        filteredSections.map((c) => {
                          const labFlag = getCourseIsLab(c);
                          return (
                            <tr key={c.id}>
                              <td>
                                <strong>{c.name}</strong>
                                {(c.code || c.section) && (
                                  <div
                                    style={{
                                      fontSize: '12px',
                                      color: '#64748b',
                                      marginTop: '2px',
                                    }}
                                  >
                                    {c.code}
                                    {c.code && c.section ? ' • ' : ''}
                                    {c.section}
                                  </div>
                                )}
                              </td>
                              <td>
                                <span
                                  className={`cat-type-pill ${
                                    labFlag ? 'lab' : 'lecture'
                                  }`}
                                >
                                  {labFlag ? 'مختبر' : 'محاضرة'}
                                </span>
                              </td>
                              <td>{c.doctor}</td>
                              <td>
                                <span className="days-pill">
                                  {formatDaysString(c.days)}
                                </span>
                              </td>
                              <td>
                                <span className="time-tag">
                                  ⏰{' '}
                                  <span
                                    dir="ltr"
                                    style={{ unicodeBidi: 'isolate' }}
                                  >
                                    {c.time}
                                  </span>
                                </span>
                              </td>
                              <td>
                                <span className="room-tag">🏛️ {c.room}</span>
                              </td>
                              <td>
                                <div className="cat-row-actions">
                                  <button
                                    type="button"
                                    className="btn-cat-edit"
                                    onClick={() => handleOpenEditModal(c)}
                                    disabled={isGenerating}
                                    title="تعديل الشعبة"
                                  >
                                    ✏️ تعديل
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-cat-delete"
                                    onClick={() => handleOpenDeleteModal(c)}
                                    disabled={isGenerating}
                                    title="حذف الشعبة"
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
            </>
          )}

          {/* نافذة إضافة أو تعديل شعبة */}
          {isFormModalOpen && (
            <div className="cat-modal-overlay" onClick={closeFormModal}>
              <div
                className="cat-modal-box"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="cat-modal-header">
                  <div>
                    <h3>
                      {editingSectionId !== null
                        ? `✏️ تعديل بيانات الشعبة${
                            editingSectionDetail?.number
                              ? ` (شعبة ${editingSectionDetail.number})`
                              : ''
                          }`
                        : '➕ إضافة مادة جديدة للجريدة'}
                    </h3>
                    <p>
                      {editingSectionId !== null
                        ? 'المادة ورقم الشعبة ثابتان؛ يمكنك تعديل المدرس والقاعة والأيام والوقت فقط'
                        : 'اختر المادة والمدرس والقاعة ليقوم الخادم بفحص التعارض وعرض الأوقات المتاحة تلقائياً'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="cat-modal-close"
                    onClick={closeFormModal}
                    disabled={saving}
                  >
                    ✕
                  </button>
                </div>

                {formError && (
                  <div className="cat-modal-error">{formError}</div>
                )}

                {formCatalog.error && !formCatalog.loading && (
                  <div
                    className="cat-modal-error"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <span>⚠️ {formCatalog.error}</span>
                    <button
                      type="button"
                      className="cat-reset-search-link"
                      onClick={loadFormData}
                    >
                      إعادة المحاولة
                    </button>
                  </div>
                )}

                {editLoading ? (
                  <div
                    className="cat-await-course-box"
                    style={{ margin: '20px 0', textAlign: 'center' }}
                  >
                    جاري تحميل بيانات الشعبة... ⏳
                  </div>
                ) : (
                  <form onSubmit={handleSaveCourse} className="cat-modal-form">
                    <div className="cat-form-grid">
                      {/* اسم المادة */}
                      <div className="cat-form-group cat-full-width">
                        <div className="cat-course-label-row">
                          <label
                            htmlFor={
                              editingSectionId !== null
                                ? undefined
                                : 'cat-course-select'
                            }
                          >
                            اسم المادة
                          </label>
                          {hasSelectedCourse && (
                            <span
                              className={`cat-auto-type-badge ${
                                editingSectionId !== null
                                  ? 'locked'
                                  : isLabSelected
                                  ? 'lab'
                                  : 'lecture'
                              }`}
                            >
                              {editingSectionId !== null
                                ? isLabSelected
                                  ? '🔒 ثابت: مختبر'
                                  : '🔒 ثابت: محاضرة'
                                : isLabSelected
                                ? 'تلقائي: مختبر'
                                : 'تلقائي: محاضرة'}
                            </span>
                          )}
                        </div>

                        {editingSectionId !== null ? (
                          <div
                            className="cat-locked-field"
                            aria-label="اسم المادة ونوعها (ثابت لا يمكن تغييره)"
                            aria-readonly="true"
                          >
                            <span className="cat-locked-field-text">
                              {selectedCourseObj
                                ? `${selectedCourseObj.name} (${selectedCourseObj.code})${
                                    editingSectionDetail?.number
                                      ? ` • شعبة ${editingSectionDetail.number}`
                                      : ''
                                  }`
                                : '—'}
                            </span>
                            <span
                              className={`cat-ss-badge ${
                                isLabSelected ? 'lab' : 'lecture'
                              }`}
                            >
                              {isLabSelected ? 'مختبر' : 'محاضرة'}
                            </span>
                          </div>
                        ) : (
                          <>
                            <SearchableSelect
                              id="cat-course-select"
                              value={formData.courseId}
                              options={searchableCourseOptions}
                              placeholder={
                                formCatalog.loading && !formCatalog.loaded
                                  ? 'جاري تحميل المواد...'
                                  : '-- اختر المادة --'
                              }
                              searchPlaceholder="ابحث باسم المادة أو رمزها..."
                              emptyText="لا توجد مادة مطابقة لبحثك"
                              disabled={
                                formCatalog.loading && !formCatalog.loaded
                              }
                              onChange={handleCourseChange}
                            />
                            {selectedCourseObj && (
                              <small
                                style={{
                                  display: 'block',
                                  marginTop: '6px',
                                  color: '#475569',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                }}
                              >
                                سيتم إنشاء:{' '}
                                <strong>
                                  شعبة {selectedCourseObj.nextSectionNumber}
                                </strong>{' '}
                                • {selectedCourseObj.hours} ساعات • عدد الشعب
                                الحالية: {selectedCourseObj.sectionsCount}
                              </small>
                            )}
                          </>
                        )}
                      </div>

                      {/* اختيار المدرس (المتاحون من الباك إند) */}
                      <div className="cat-form-group">
                        <label htmlFor="cat-doctor-select">المدرس</label>
                        <SearchableSelect
                          id="cat-doctor-select"
                          value={formData.instructorId}
                          options={searchableDoctorOptions}
                          placeholder={
                            formCatalog.loading && !formCatalog.loaded
                              ? 'جاري تحميل المدرسين...'
                              : '-- اختر المدرس --'
                          }
                          searchPlaceholder="ابحث باسم المدرس أو القسم..."
                          emptyText="لا يوجد مدرس مطابق لبحثك"
                          disabled={formCatalog.loading && !formCatalog.loaded}
                          onChange={(selectedDoctorId) => {
                            setFormError('');
                            setFormData((prev) => ({
                              ...prev,
                              instructorId: selectedDoctorId,
                            }));
                          }}
                        />
                        {isSelectedInstructorUnavailable && (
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
                            هذا الدكتور غير متاح حالياً في هذا الفصل؛ يرجى اختيار
                            مدرس متاح لحفظ التعديلات.
                          </small>
                        )}
                      </div>

                      {/* القاعة / المختبر */}
                      <div className="cat-form-group">
                        <label htmlFor="cat-room-select">القاعة / المختبر</label>
                        <select
                          id="cat-room-select"
                          className="cat-select"
                          value={formData.roomId}
                          disabled={formCatalog.loading && !formCatalog.loaded}
                          onChange={(e) => {
                            setFormError('');
                            setFormData((prev) => ({
                              ...prev,
                              roomId: e.target.value,
                            }));
                          }}
                        >
                          <option value="" disabled>
                            {formCatalog.loading && !formCatalog.loaded
                              ? 'جاري تحميل القاعات...'
                              : '-- اختر القاعة / المختبر --'}
                          </option>
                          {hallRoomOptions.length > 0 && (
                            <optgroup label="القاعات الدراسية">
                              {hallRoomOptions.map((room) => (
                                <option
                                  key={room.roomId}
                                  value={String(room.roomId)}
                                >
                                  {room.name}
                                  {room.capacity
                                    ? ` (السعة: ${room.capacity})`
                                    : ''}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {labRoomOptions.length > 0 && (
                            <optgroup label="المختبرات">
                              {labRoomOptions.map((room) => (
                                <option
                                  key={room.roomId}
                                  value={String(room.roomId)}
                                >
                                  {room.name}
                                  {room.capacity
                                    ? ` (السعة: ${room.capacity})`
                                    : ''}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>

                      {/* الأيام والأوقات من الباك إند مع فحص التعارض الحقيقي */}
                      {!hasSelectedCourse ? (
                        <div className="cat-form-group cat-full-width">
                          <div className="cat-await-course-box">
                            اختر <strong>المادة</strong> ثم{' '}
                            <strong>المدرس</strong> و<strong>القاعة / المختبر</strong>{' '}
                            لعرض الأيام والأوقات المتاحة وفحص التعارض تلقائياً.
                          </div>
                        </div>
                      ) : isSelectedInstructorUnavailable ? (
                        <div className="cat-form-group cat-full-width">
                          <div className="cat-await-course-box">
                            اختر مدرساً متاحاً أولاً لعرض الأوقات وفحص التعارض
                            مع جدول المدرس والقاعة.
                          </div>
                        </div>
                      ) : !allSelectionsReady ? (
                        <div className="cat-form-group cat-full-width">
                          <div className="cat-await-course-box">
                            تم تحديد المادة (
                            <strong>{isLabSelected ? 'مختبر' : 'محاضرة'}</strong>
                            ). اختر <strong>المدرس</strong> و
                            <strong>القاعة / المختبر</strong> لجلب الأوقات
                            المتاحة وفحص التعارض من الخادم.
                          </div>
                        </div>
                      ) : timesState.loading ? (
                        <div className="cat-form-group cat-full-width">
                          <div className="cat-await-course-box">
                            جاري فحص التعارض وتحميل الأوقات المتاحة... ⏳
                          </div>
                        </div>
                      ) : timesState.error ? (
                        <div className="cat-form-group cat-full-width">
                          <div
                            className="cat-modal-error"
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '10px',
                            }}
                          >
                            <span>⚠️ {timesState.error}</span>
                            <button
                              type="button"
                              className="cat-reset-search-link"
                              onClick={() => setTimesReloadKey((k) => k + 1)}
                            >
                              إعادة المحاولة
                            </button>
                          </div>
                        </div>
                      ) : dayGroups.length === 0 ? (
                        <div className="cat-form-group cat-full-width">
                          <div className="cat-await-course-box">
                            لا توجد أوقات معرفة لهذه المادة في النظام.
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="cat-form-group cat-full-width">
                            <label>
                              {isLabSelected ? 'يوم المختبر' : 'أيام المحاضرة'}
                            </label>
                            <div
                              className={
                                isLabSelected
                                  ? 'cat-lab-day-options'
                                  : 'cat-day-patterns'
                              }
                            >
                              {dayGroups.map((group) => {
                                const active =
                                  activeDayGroup?.daysKey === group.daysKey;
                                return (
                                  <button
                                    key={group.daysKey}
                                    type="button"
                                    className={`cat-pattern-card ${
                                      active ? 'active' : ''
                                    }`}
                                    onClick={() => handleSelectDayGroup(group)}
                                  >
                                    <strong>{group.daysLabel}</strong>
                                    <span>
                                      {group.durationLabel
                                        ? `${group.durationLabel} • `
                                        : ''}
                                      متاح: {group.availableCount} /{' '}
                                      {group.slots.length}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {activeDayGroup && (
                            <div className="cat-form-group cat-full-width">
                              <div className="cat-slots-header">
                                <label>الأوقات المقترحة</label>
                                <span className="cat-duration-badge">
                                  متاح الآن: {activeDayGroup.availableCount} من{' '}
                                  {activeDayGroup.slots.length}
                                </span>
                              </div>
                              <div className="cat-slots-grid">
                                {activeDayGroup.slots.map((slot) => {
                                  const active =
                                    formData.daysKey ===
                                      activeDayGroup.daysKey &&
                                    formData.start === slot.start;
                                  const label = `${formatTime12Ar(
                                    slot.start
                                  )} - ${formatTime12Ar(slot.end)}`;
                                  const reasonText = Array.isArray(slot.reasons)
                                    ? slot.reasons.join(' • ')
                                    : '';

                                  return (
                                    <button
                                      key={`${activeDayGroup.daysKey}-${slot.start}`}
                                      type="button"
                                      disabled={!slot.available}
                                      title={
                                        !slot.available
                                          ? reasonText || 'غير متاح'
                                          : slot.current
                                          ? 'الموعد الحالي للشعبة'
                                          : undefined
                                      }
                                      className={`cat-slot-btn ${
                                        active ? 'active' : ''
                                      }`}
                                      style={
                                        !slot.available
                                          ? {
                                              opacity: 0.5,
                                              cursor: 'not-allowed',
                                              textDecoration: 'line-through',
                                              borderColor: '#fecaca',
                                              backgroundColor: '#fef2f2',
                                              color: '#991b1b',
                                            }
                                          : undefined
                                      }
                                      onClick={() => {
                                        if (!slot.available) return;
                                        setFormError('');
                                        setFormData((prev) => ({
                                          ...prev,
                                          daysKey: activeDayGroup.daysKey,
                                          start: slot.start,
                                        }));
                                      }}
                                    >
                                      {label}
                                      {slot.current ? ' (الحالي)' : ''}
                                    </button>
                                  );
                                })}
                              </div>

                              {unavailableInActiveGroup.length > 0 && (
                                <div
                                  style={{
                                    marginTop: '10px',
                                    padding: '10px 12px',
                                    borderRadius: '8px',
                                    backgroundColor: '#fef2f2',
                                    border: '1px solid #fecaca',
                                    color: '#991b1b',
                                    fontSize: '12px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '4px',
                                  }}
                                >
                                  <strong>أوقات متعارضة في هذا اليوم:</strong>
                                  {unavailableInActiveGroup.map((slot) => (
                                    <span key={`conflict-${slot.start}`}>
                                      • {formatTime12Ar(slot.start)} -{' '}
                                      {formatTime12Ar(slot.end)}:{' '}
                                      {(slot.reasons || []).join('، ')}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className="cat-modal-footer">
                      <button
                        type="submit"
                        className="btn-cat-save"
                        disabled={saving || editLoading || timesState.loading}
                      >
                        {saving
                          ? 'جاري الحفظ... ⏳'
                          : editingSectionId !== null
                          ? '💾 حفظ التعديلات'
                          : '➕ إضافة إلى الجريدة'}
                      </button>
                      <button
                        type="button"
                        className="btn-cat-cancel"
                        onClick={closeFormModal}
                        disabled={saving}
                      >
                        إلغاء
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
{deleteTarget && (
            <div className="cat-modal-overlay" onClick={closeDeleteModal}>
              <div
                className="cat-modal-box"
                style={{ maxWidth: 480 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="cat-modal-header">
                  <div>
                    <h3>🗑️ حذف الشعبة</h3>
                    <p>
                      {deleteTarget.code} {deleteTarget.name} — {deleteTarget.section}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="cat-modal-close"
                    onClick={closeDeleteModal}
                    disabled={deleteLoading}
                  >
                    ✕
                  </button>
                </div>

                {deleteError && <div className="cat-modal-error">{deleteError}</div>}

                <div style={{ padding: '16px 24px', lineHeight: 1.9 }}>
                  {deleteTarget.inDrafts === null ? (
                    'جاري فحص مسودات الطلاب...'
                  ) : deleteTarget.inDrafts > 0 ? (
                    <>
                      ⚠️ هاي الشعبة موجودة بمسودات <strong>{deleteTarget.inDrafts}</strong> طالب،
                      وبتنشال من جداولهم مع الحذف.
                    </>
                  ) : deleteTarget.inDrafts === 0 ? (
                    'ما في طلاب مضيفين هاي الشعبة لمسوداتهم.'
                  ) : (
                    'ما قدرنا نفحص مسودات الطلاب، بس بتقدر تكمل الحذف.'
                  )}
                  <br />
                  <strong>الحذف ما بيرجع.</strong>
                </div>

                <div className="cat-modal-footer">
                  <button
                    type="button"
                    className="btn-cat-confirm-delete"
                    onClick={handleConfirmDelete}
                    disabled={deleteLoading || deleteTarget.inDrafts === null}
                  >
                    {deleteLoading ? 'جاري الحذف... ⏳' : 'تأكيد الحذف'}
                  </button>
                  <button
                    type="button"
                    className="btn-cat-cancel"
                    onClick={closeDeleteModal}
                    disabled={deleteLoading}
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* نافذة تجهيز إنشاء الجريدة بالـ AI (3 خطوات) */}
          <GenerateWizard
            open={wizard.open}
            initialStep={wizard.step}
            semesterLabel={semesterLabel}
            onClose={() => setWizard((w) => ({ ...w, open: false }))}
            onStarted={(res) => {
              setFeedbackMsg(`🤖 ${res?.message || 'بلّش إنشاء الجريدة'}، وبتقدر تسكّر الصفحة.`);
              ai.refresh();
            }}
          />
        </div>
      </main>
    </div>
  );
}