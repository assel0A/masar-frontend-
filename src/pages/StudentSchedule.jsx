import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import './StudentSchedule.css';

// خريطة تسلسل الفصول الأكاديمية والقواعد الخاصة بكل فصل قادم
const SEMESTER_FLOW = {
  first: {
    currentLabel: 'الفصل الدراسي الأول',
    nextKey: 'second',
    nextLabel: 'الفصل الدراسي الثاني',
    isNextSummer: false,
    maxHours: 19,
  },
  second: {
    currentLabel: 'الفصل الدراسي الثاني',
    nextKey: 'summer',
    nextLabel: 'الفصل الصيفي',
    isNextSummer: true,
    maxHours: 9,
  },
  summer: {
    currentLabel: 'الفصل الصيفي',
    nextKey: 'first',
    nextLabel: 'الفصل الدراسي الأول',
    isNextSummer: false,
    maxHours: 19,
  },
};

// الساعات المكتبية وأرقام المكاتب الافتراضية لأعضاء الهيئة التدريسية (للجدول الحالي فقط)
const DEFAULT_DOCTORS_OFFICE_HOURS = {
  'د. إبراهيم الجازي': {
    officeHours: 'الأحد والثلاثاء (11:00 - 1:00)',
    officeRoom: 'مبنى تكنولوجيا المعلومات - مكتب 304',
  },
  'د. طارق النعيمات': {
    officeHours: 'الاثنين والأربعاء (10:00 - 11:30)',
    officeRoom: 'مبنى تكنولوجيا المعلومات - مكتب 210',
  },
  'د. خالد الطراونة': {
    officeHours: 'الأحد والثلاثاء والخميس (12:00 - 1:00)',
    officeRoom: 'مبنى تكنولوجيا المعلومات - مكتب 312',
  },
  'د. رانيا الكركي': {
    officeHours: 'الاثنين والأربعاء (1:00 - 2:30)',
    officeRoom: 'مبنى تكنولوجيا المعلومات - مكتب 205',
  },
  'د. أحمد المجالي': {
    officeHours: 'الأحد والثلاثاء (9:00 - 10:00)',
    officeRoom: 'مبنى تكنولوجيا المعلومات - مكتب 308',
  },
  'د. سامي الهباهبة': {
    officeHours: 'الاثنين والأربعاء (11:00 - 12:30)',
    officeRoom: 'مبنى العلوم - مكتب 114',
  },
  'د. عمر الخطيب': {
    officeHours: 'الأحد والثلاثاء (1:00 - 2:00)',
    officeRoom: 'مبنى العلوم - مكتب 202',
  },
};

// جلب الساعات المكتبية (تتحدث تلقائياً إذا قام الدكتور بتعديلها من بوابته)
const getDoctorOfficeInfo = (doctorName) => {
  const baseInfo = DEFAULT_DOCTORS_OFFICE_HOURS[doctorName] || {
    officeHours: 'الأحد والثلاثاء (11:00 - 12:00)',
    officeRoom: 'مبنى الكلية',
  };

  try {
    const savedDoc = localStorage.getItem('masar_doctor_submission');
    if (savedDoc) {
      const parsed = JSON.parse(savedDoc);
      if (parsed?.doctorProfile?.name === doctorName && parsed?.officeHours) {
        return {
          ...baseInfo,
          officeHours: parsed.officeHours,
        };
      }
    }
  } catch {
    // تجاهل أي خطأ في قراءة التخزين المحلي
  }

  return baseInfo;
};

export default function StudentSchedule() {
  const navigate = useNavigate();

  // الفصل الحالي للطالب
  const [currentSemester, setCurrentSemester] = useState(() => {
    return localStorage.getItem('masar_current_semester') || 'second';
  });

  const semesterInfo = SEMESTER_FLOW[currentSemester] || SEMESTER_FLOW.second;

  // 1. الجدول الحالي (يحتوي على الساعات المكتبية)
  const [currentSchedule, setCurrentSchedule] = useState([
    { id: 1, code: 'CS310', name: 'برمجة الويب متقدمة (React)', doctor: 'د. إبراهيم الجازي', days: 'ح ن ث', time: '10:00 - 11:00', room: 'مختبر 3', hours: 3 },
    { id: 2, code: 'CS330', name: 'شبكات الحاسوب', doctor: 'د. طارق النعيمات', days: 'ن ث', time: '11:30 - 01:00', room: 'قاعة 102', hours: 3 },
    { id: 3, code: 'CS340', name: 'الذكاء الاصطناعي', doctor: 'د. خالد الطراونة', days: 'ح ن ث', time: '01:00 - 02:00', room: 'مختبر الذكاء 1', hours: 3 },
    { id: 4, code: 'SE310', name: 'تحليل وتصميم النظم', doctor: 'د. رانيا الكركي', days: 'ن ث', time: '08:30 - 10:00', room: 'قاعة 201', hours: 3 },
  ]);

  // 2. الحالات والأنماط
  const [showLoadOptions, setShowLoadOptions] = useState(false);
  const [selectedLoad, setSelectedLoad] = useState(null);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [proposedSchedule, setProposedSchedule] = useState(null);

  // 3. حالات النوافذ المنبثقة للتعديل والإضافة وتأكيد التعارض
  const [editingCourse, setEditingCourse] = useState(null);
  const [editMode, setEditMode] = useState('byTime'); // 'byTime' | 'byCourse'
  const [showAddModal, setShowAddModal] = useState(false);
  const [conflictError, setConflictError] = useState('');

  // 4. حالات النوافذ المخصصة (بديل alert و confirm)
  const [approvedSummary, setApprovedSummary] = useState(null);
  const [courseToDelete, setCourseToDelete] = useState(null);

  // 5. حالة بطاقة الساعات المكتبية عند تمرير الماوس على اسم الدكتور في الجدول الحالي
  const [hoveredDoctor, setHoveredDoctor] = useState(null);

  // الشعب والمواد المتاحة في الفصل القادم (تشمل مواد 3 س، 2 س، ومختبرات 1 س)
  const availableCoursesPool = [
    // المواد الأساسية المقترحة (غير متعارضة زمنياً)
    { id: 201, code: 'CS491', name: 'مشروع التخرج 1', doctor: 'د. إبراهيم الجازي', days: 'ح ن ث', time: '09:00 - 10:00', room: 'مختبر المشاريع', hours: 3 },
    { id: 202, code: 'CS380', name: 'تعلم الآلة (ML)', doctor: 'د. خالد الطراونة', days: 'ح ن ث', time: '10:00 - 11:00', room: 'مختبر الذكاء 1', hours: 3 },
    { id: 203, code: 'CS410', name: 'حوسبة سحابية', doctor: 'د. أحمد المجالي', days: 'ن ث', time: '11:30 - 01:00', room: 'قاعة 105', hours: 3 },
    { id: 204, code: '0612316', name: 'البرمجة بلغة مرئية (1)', doctor: 'د. رانيا الكركي', days: 'ح ن ث', time: '01:00 - 02:00', room: 'مختبر 4', hours: 2 },
    { id: 205, code: '0612317', name: 'مختبر البرمجة بلغة مرئية (1)', doctor: 'د. رانيا الكركي', days: 'ن ث', time: '02:00 - 03:30', room: 'مختبر 2', hours: 1 },
    { id: 206, code: 'MATH201', name: 'إحصاء احتمالات', doctor: 'د. عمر الخطيب', days: 'ح ن ث', time: '11:00 - 12:00', room: 'قاعة 108', hours: 3 },
    { id: 207, code: '0613435', name: 'أمن نظم المعلومات', doctor: 'د. طارق النعيمات', days: 'ن ث', time: '08:30 - 10:00', room: 'قاعة 104', hours: 3 },

    // مواد بديلة على نفس الأوقات السابقة (تظهر في خيار: تعديل حسب الوقت)
    { id: 208, code: '0615433', name: 'إنترنت الأشياء', doctor: 'د. أحمد المجالي', days: 'ح ن ث', time: '09:00 - 10:00', room: 'مختبر الشبكات', hours: 3 },
    { id: 209, code: '0614422', name: 'تفاعل الإنسان مع الحاسوب', doctor: 'د. رانيا الكركي', days: 'ح ن ث', time: '10:00 - 11:00', room: 'قاعة 203', hours: 3 },
    { id: 210, code: 'HUM102', name: 'المهارات الحياتية', doctor: 'د. سامي الهباهبة', days: 'ن ث', time: '11:30 - 01:00', room: 'مدرج الكلية', hours: 3 },
    { id: 211, code: '0612434', name: 'نظم الوسائط المتعددة', doctor: 'د. عمر الخطيب', days: 'ح ن ث', time: '01:00 - 02:00', room: 'مختبر 1', hours: 3 },
    { id: 212, code: '0614351', name: 'إدارة المشاريع البرمجية', doctor: 'د. إبراهيم الجازي', days: 'ن ث', time: '02:00 - 03:30', room: 'قاعة 101', hours: 3 },
    { id: 213, code: '0613453', name: 'استرجاع المعلومات', doctor: 'د. خالد الطراونة', days: 'ح ن ث', time: '11:00 - 12:00', room: 'قاعة 106', hours: 3 },
    { id: 214, code: '0615431', name: 'الحوسبة السحابية المتقدمة', doctor: 'د. سامي الهباهبة', days: 'ن ث', time: '08:30 - 10:00', room: 'قاعة 202', hours: 3 },

    // شعب إضافية بأوقات ثانية لنفس المواد (تظهر في خيار: تعديل المادة بوقت آخر)
    { id: 215, code: 'CS491', name: 'مشروع التخرج 1', doctor: 'د. خالد الطراونة', days: 'ن ث', time: '10:00 - 11:30', room: 'مختبر المشاريع', hours: 3 },
    { id: 216, code: 'CS380', name: 'تعلم الآلة (ML)', doctor: 'د. إبراهيم الجازي', days: 'ن ث', time: '10:00 - 11:30', room: 'مختبر الذكاء 2', hours: 3 },
    { id: 217, code: 'CS410', name: 'حوسبة سحابية', doctor: 'د. طارق النعيمات', days: 'ح ن ث', time: '12:00 - 01:00', room: 'قاعة 107', hours: 3 },
    { id: 218, code: '0612316', name: 'البرمجة بلغة مرئية (1)', doctor: 'د. أحمد المجالي', days: 'ن ث', time: '03:30 - 05:00', room: 'مختبر 3', hours: 2 },
    { id: 219, code: '0612317', name: 'مختبر البرمجة بلغة مرئية (1)', doctor: 'د. سامي الهباهبة', days: 'ح ن ث', time: '02:00 - 03:00', room: 'مختبر 2', hours: 1 },
    { id: 220, code: 'MATH201', name: 'إحصاء احتمالات', doctor: 'د. عمر الخطيب', days: 'ن ث', time: '03:30 - 05:00', room: 'قاعة 109', hours: 3 },
    { id: 221, code: '0613435', name: 'أمن نظم المعلومات', doctor: 'د. طارق النعيمات', days: 'ح ن ث', time: '12:00 - 01:00', room: 'قاعة 110', hours: 3 },
  ];

  // إظهار وإخفاء بطاقة الساعات المكتبية (للجدول الحالي فقط)
  const handleDoctorMouseEnter = (e, doctorName) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const info = getDoctorOfficeInfo(doctorName);
    const showBelow = rect.top < 120;

    setHoveredDoctor({
      name: doctorName,
      officeHours: info.officeHours,
      officeRoom: info.officeRoom,
      showBelow,
      top: showBelow ? rect.bottom + 10 : rect.top - 10,
      left: rect.left + rect.width / 2,
    });
  };

  const handleDoctorMouseLeave = () => {
    setHoveredDoctor(null);
  };

  // تغيير الفصل الحالي (يحدّث الفصل القادم تلقائياً)
  const handleSemesterChange = (newSemester) => {
    setCurrentSemester(newSemester);
    localStorage.setItem('masar_current_semester', newSemester);
    setShowLoadOptions(false);
    setProposedSchedule(null);
    setSelectedLoad(null);
    setConflictError('');
  };

  // توليد الجدول حسب العبء المختار:
  // منخفض: 10 - 13 ساعة | متوسط: 14 - 16 ساعة | عالي: 17 - 19 ساعة
  const handleSelectLoad = (loadType, loadLevel, progress) => {
    setSelectedLoad({ type: loadType, level: loadLevel, progress });
    setShowLoadOptions(false);
    setIsAiGenerating(true);

    setTimeout(() => {
      let suggested = [];
      if (loadLevel === 'summer') {
        // الفصل الصيفي: 9 ساعات (3 + 3 + 3 = 9)
        suggested = availableCoursesPool.slice(0, 3);
      } else if (loadLevel === 'low') {
        // عبء منخفض (10 - 13 ساعة): 3 + 3 + 3 + 2 + 1 = 12 ساعة
        suggested = availableCoursesPool.slice(0, 5);
      } else if (loadLevel === 'medium') {
        // عبء متوسط (14 - 16 ساعة): 3 + 3 + 3 + 2 + 1 + 3 = 15 ساعة
        suggested = availableCoursesPool.slice(0, 6);
      } else {
        // عبء عالي (17 - 19 ساعة): 3 + 3 + 3 + 2 + 1 + 3 + 3 = 18 ساعة
        suggested = availableCoursesPool.slice(0, 7);
      }
      setProposedSchedule(suggested);
      setIsAiGenerating(false);
    }, 1500);
  };

  // الضغط على بانر اقتراح الذكاء الاصطناعي
  const handleAiBannerClick = () => {
    if (semesterInfo.isNextSummer) {
      handleSelectLoad('عبء الفصل الصيفي ☀️', 'summer', '+8%');
      return;
    }
    setShowLoadOptions(!showLoadOptions);
  };

  // فتح نافذة التعديل مع تحديد الوضع الافتراضي (حسب الوقت)
  const handleOpenEditModal = (course) => {
    setEditingCourse(course);
    setEditMode('byTime');
    setConflictError('');
  };

  // طلب تأكيد حذف مادة من الجدول المقترح
  const handleDeleteCourse = (courseId, courseName) => {
    setCourseToDelete({ id: courseId, name: courseName });
  };

  // تنفيذ الحذف بعد التأكيد
  const confirmDeleteCourse = () => {
    if (!courseToDelete) return;
    setProposedSchedule((prev) => prev.filter((item) => item.id !== courseToDelete.id));
    setCourseToDelete(null);
  };

  // التحقق من وجود تعارض زمني مع بقية مواد الجدول المقترح
  const hasScheduleConflict = (candidateCourse, ignoreCourseId = null) => {
    if (!proposedSchedule) return false;
    return proposedSchedule.some((item) => {
      if (ignoreCourseId !== null && item.id === ignoreCourseId) return false;
      return item.days === candidateCourse.days && item.time === candidateCourse.time;
    });
  };

  // إضافة مادة جديدة للجدول المقترح مع فحص الحد الأعلى للساعات والتعارض
  const handleAddCourseToProposed = (newCourse) => {
    const isAlreadyAdded = proposedSchedule.some((c) => c.code === newCourse.code);
    if (isAlreadyAdded) {
      setConflictError('⚠️ هذه المادة مضافة بالفعل في جدولك المقترح!');
      return;
    }

    const currentTotalHours = proposedSchedule.reduce((sum, c) => sum + c.hours, 0);
    if (currentTotalHours + newCourse.hours > semesterInfo.maxHours) {
      setConflictError(
        semesterInfo.isNextSummer
          ? '⚠️ لا يمكن إضافة المادة؛ الحد الأعلى للتسجيل في الفصل الصيفي هو 9 ساعات معتمدة فقط.'
          : '⚠️ لا يمكن إضافة المادة؛ الحد الأعلى للتسجيل في الفصل العادي هو 19 ساعة معتمدة.'
      );
      return;
    }

    if (hasScheduleConflict(newCourse)) {
      setConflictError(`⚠️ تعارض زمني! المادة تتعارض في الموعد (${newCourse.days} - ${newCourse.time}) مع مادة أخرى بالجدول.`);
      return;
    }

    setProposedSchedule((prev) => [...prev, newCourse]);
    setShowAddModal(false);
    setConflictError('');
  };

  // تطبيق التعديل (سواء استبدال مادة بنفس الوقت أو نقل نفس المادة لوقت متاح آخر)
  const handleSwapCourse = (newCourse) => {
    const currentTotalHours = proposedSchedule.reduce((sum, c) => sum + c.hours, 0);
    const updatedHours = currentTotalHours - editingCourse.hours + newCourse.hours;

    if (updatedHours > semesterInfo.maxHours) {
      setConflictError(`⚠️ لا يمكن الاختيار؛ سيتجاوز مجموع الساعات الحد الأعلى (${semesterInfo.maxHours} ساعة).`);
      return;
    }

    if (hasScheduleConflict(newCourse, editingCourse.id)) {
      setConflictError(`⚠️ تعارض زمني! الموعد (${newCourse.days} - ${newCourse.time}) يتعارض مع مادة أخرى في جدولك.`);
      return;
    }

    setProposedSchedule((prev) =>
      prev.map((item) => (item.id === editingCourse.id ? newCourse : item))
    );
    setEditingCourse(null);
    setConflictError('');
  };

  // الاعتماد النهائي والانتقال تلقائياً للفصل المعتمد
  const handleApproveFinal = () => {
    if (!proposedSchedule || proposedSchedule.length === 0) return;

    const approvedSemesterLabel = semesterInfo.nextLabel;
    const nextActiveSemester = semesterInfo.nextKey;

    const summary = {
      semesterLabel: approvedSemesterLabel,
      coursesCount: proposedSchedule.length,
      totalHours: proposedSchedule.reduce((a, b) => a + b.hours, 0),
    };

    setCurrentSchedule(proposedSchedule);
    setCurrentSemester(nextActiveSemester);
    localStorage.setItem('masar_current_semester', nextActiveSemester);
    setProposedSchedule(null);
    setSelectedLoad(null);
    setApprovedSummary(summary);
  };

  // تجهيز قائمة البدائل المعروضة في نافذة التعديل حسب الخيار المختار
  const filteredEditAlternatives = editingCourse
    ? availableCoursesPool.filter((course) => {
        if (course.id === editingCourse.id) return false;

        if (editMode === 'byTime') {
          // الخيار الأول: مواد متاحة في الخطة بنفس وقت وأيام المادة المختارة (وغير مسجلة مسبقاً بالجدول)
          const alreadyInProposed = proposedSchedule?.some((p) => p.code === course.code);
          return (
            !alreadyInProposed &&
            course.days === editingCourse.days &&
            course.time === editingCourse.time
          );
        }

        // الخيار الثاني: نفس المادة (نفس الرمز) ولكن بوقت آخر متاح بدون أي تعارض مع الجدول
        const isSameCourse = course.code === editingCourse.code;
        const isDifferentSlot =
          course.days !== editingCourse.days || course.time !== editingCourse.time;
        const isTimeFree = !hasScheduleConflict(course, editingCourse.id);

        return isSameCourse && isDifferentSlot && isTimeFree;
      })
    : [];

  // تجهيز قائمة المواد الفريدة المتاحة للإضافة
  const uniqueAddableCourses = availableCoursesPool.filter(
    (course, index, self) => index === self.findIndex((c) => c.code === course.code)
  );

  const proposedTotalHours = proposedSchedule
    ? proposedSchedule.reduce((a, b) => a + b.hours, 0)
    : 0;
  const isMaxHoursReached = proposedTotalHours >= semesterInfo.maxHours;

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="student" />

      <main className="main-content-area">
        <div className="schedule-page-container">

          {/* 1. الترويسة الرئيسية والجدول الحالي */}
          <div className="student-card current-schedule-card">
            <div className="card-header-styled">
              <div>
                <h2>📌 الجدول الدراسي الحالي ({semesterInfo.currentLabel})</h2>
                <span className="card-subtitle">
                  الفصل القادم المستهدف للتسجيل: <strong>{semesterInfo.nextLabel}</strong>
                  {semesterInfo.isNextSummer ? ' (الحد الأعلى 9 ساعات معتمدة)' : ''}
                </span>
              </div>

              <div className="sched-header-meta-group">
                <div className="sched-semester-switcher">
                  <label htmlFor="current-sem-select">الفصل الحالي:</label>
                  <select
                    id="current-sem-select"
                    value={currentSemester}
                    onChange={(e) => handleSemesterChange(e.target.value)}
                  >
                    <option value="first">الفصل الأول</option>
                    <option value="second">الفصل الثاني</option>
                    <option value="summer">الفصل الصيفي</option>
                  </select>
                </div>

                <span className="hours-count-badge">
                  إجمالي الساعات: {currentSchedule.reduce((acc, c) => acc + c.hours, 0)} ساعة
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
                  {currentSchedule.map((course) => (
                    <tr key={course.id}>
                      <td><span className="code-tag">{course.code}</span></td>
                      <td><strong>{course.name}</strong></td>
                      <td>
                        <span
                          className="doctor-hover-trigger"
                          onMouseEnter={(e) => handleDoctorMouseEnter(e, course.doctor)}
                          onMouseLeave={handleDoctorMouseLeave}
                        >
                          {course.doctor}
                          <span className="doctor-hours-hint">🕒</span>
                        </span>
                      </td>
                      <td><span className="days-pill">{course.days}</span></td>
                      <td><span className="time-tag">⏰ {course.time}</span></td>
                      <td><span className="room-tag">🏛️ {course.room}</span></td>
                      <td><strong>{course.hours}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* البار الطويل الممتد تحت الجدول مباشرة */}
            <div className="ai-trigger-banner-bar" onClick={handleAiBannerClick}>
              <div className="banner-text-info">
                <h3>
                  {semesterInfo.isNextSummer
                    ? '☀️ اقتراح جدول الفصل الصيفي عبر الذكاء الاصطناعي'
                    : `✨ اقتراح جدول ${semesterInfo.nextLabel} عبر الذكاء الاصطناعي`}
                </h3>
                <p>
                  {semesterInfo.isNextSummer
                    ? 'بما أن فصلك الحالي هو الفصل الثاني، سيقوم النظام ببناء جدول الفصل الصيفي تلقائياً'
                    : 'اضغط هنا لتوليد أفضل جدول أكاديمي متناسق خالي من التعارض ومخصص لحالتك الدراسية'}
                </p>
              </div>
              <button type="button" className="banner-action-btn">
                {semesterInfo.isNextSummer
                  ? 'توليد جدول الصيفي ☀️'
                  : showLoadOptions
                  ? 'إغلاق الخيارات ✕'
                  : 'بدء الاقتراح 🚀'}
              </button>
            </div>
          </div>

          {/* 2. خيارات الأعباء الدراسية الثلاثة (بدون عرض أرقام ساعات مسبقة بسبب اختلاف ساعات اللابات) */}
          {!semesterInfo.isNextSummer && showLoadOptions && (
            <div className="load-options-section animated-fade-in">
              <h3 className="section-title">
                اختر العبء الدراسي المناسب لاقتراح ({semesterInfo.nextLabel}):
              </h3>
              <div className="load-cards-grid">

                {/* خيار 1: عبء منخفض (10 - 13 ساعة) */}
                <div className="load-card-item low" onClick={() => handleSelectLoad('عبء منخفض 🟢', 'low', '+8%')}>
                  <div className="load-header">
                    <h4>عبء منخفض 🟢</h4>
                  </div>
                  <p className="load-desc">يركز على رفع المعدل وتخفيف ضغط المواد والمختبرات.</p>
                  <div className="load-footer">
                    <span>نسبة الإنجاز بالخطة: <strong>+8%</strong></span>
                    <button type="button" className="select-load-btn">اختر هذا النظام</button>
                  </div>
                </div>

                {/* خيار 2: عبء متوسط (14 - 16 ساعة) */}
                <div className="load-card-item medium" onClick={() => handleSelectLoad('عبء متوسط 🔵', 'medium', '+12%')}>
                  <div className="load-header">
                    <h4>عبء متوسط 🔵</h4>
                  </div>
                  <p className="load-desc">المسار المتوازن النموذجي للتخرج في الموعد المحدد.</p>
                  <div className="load-footer">
                    <span>نسبة الإنجاز بالخطة: <strong>+12%</strong></span>
                    <button type="button" className="select-load-btn">اختر هذا النظام</button>
                  </div>
                </div>

                {/* خيار 3: عبء عالي (17 - 19 ساعة) */}
                <div className="load-card-item high" onClick={() => handleSelectLoad('عبء عالي ⚡', 'high', '+16%')}>
                  <div className="load-header">
                    <h4>عبء عالي ⚡</h4>
                  </div>
                  <p className="load-desc">للطلاب الراغبين بالتخرج المبكر وتسريع قطع الخطة.</p>
                  <div className="load-footer">
                    <span>نسبة الإنجاز بالخطة: <strong>+16%</strong></span>
                    <button type="button" className="select-load-btn">اختر هذا النظام</button>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* أنيميشن التحميل */}
          {isAiGenerating && (
            <div className="ai-loading-modal-overlay">
              <div className="ai-loading-box">
                <div className="ai-brain-spinner">🤖✨</div>
                <h3>
                  جاري بناء جدول {semesterInfo.nextLabel} ({selectedLoad?.type}) بالذكاء الاصطناعي...
                </h3>
                <p>فحص المتطلبات ومنع التعارض الزمني تلقائياً.</p>
                <div className="progress-bar-indefinite"></div>
              </div>
            </div>
          )}

          {/* 3. الجدول المقترح (يعرض الساعات الفعلية الناتجة، وبدون ساعات مكتبية) */}
          {proposedSchedule && (
            <div className="student-card proposed-schedule-card animated-fade-in">
              <div className="card-header-styled highlight-header">
                <div>
                  <h3>
                    🤖 الجدول المقترح لـ {semesterInfo.nextLabel} ({selectedLoad?.type} —{' '}
                    {proposedTotalHours} ساعة معتمدة)
                  </h3>
                  <span className="card-subtitle">
                    مساهمة الإنجاز بالخطة: <strong>{selectedLoad?.progress}</strong>
                    {semesterInfo.isNextSummer ? ' • الحد الأعلى المسموح للفصل الصيفي: 9 ساعات' : ''}
                  </span>
                </div>
                <div className="proposed-top-buttons">
                  <button
                    type="button"
                    className="btn-add-course"
                    disabled={isMaxHoursReached}
                    title={
                      isMaxHoursReached
                        ? `تم الوصول للحد الأقصى (${semesterInfo.maxHours} ساعات) — احذف مادة لتفعيل الإضافة`
                        : 'إضافة مادة جديدة للجدول المقترح'
                    }
                    onClick={() => {
                      if (isMaxHoursReached) return;
                      setShowAddModal(true);
                      setConflictError('');
                    }}
                  >
                    {isMaxHoursReached ? '🔒 اكتمل الحد الأقصى للساعات' : '➕ إضافة مادة جديدة'}
                  </button>
                </div>
              </div>

              <div className="table-responsive-wrapper">
                <table className="schedule-custom-table proposed-table">
                  <thead>
                    <tr>
                      <th>رمز المادة</th>
                      <th>اسم المادة المقترحة</th>
                      <th>المدرس المتوقع</th>
                      <th>الأيام</th>
                      <th>الوقت</th>
                      <th>القاعة</th>
                      <th>الساعات</th>
                      <th style={{ textAlign: 'center' }}>الإجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {proposedSchedule.length > 0 ? (
                      proposedSchedule.map((course) => (
                        <tr key={course.id}>
                          <td><span className="code-tag teal">{course.code}</span></td>
                          <td><strong>{course.name}</strong></td>
                          <td>
                            <span className="proposed-doctor-plain">{course.doctor}</span>
                          </td>
                          <td><span className="days-pill teal-pill">{course.days}</span></td>
                          <td><span className="time-tag">⏰ {course.time}</span></td>
                          <td><span className="room-tag">🏛️ {course.room}</span></td>
                          <td><strong>{course.hours}</strong></td>
                          <td>
                            <div className="action-buttons-cell">
                              <button
                                type="button"
                                className="edit-course-btn"
                                onClick={() => handleOpenEditModal(course)}
                              >
                                ✏️ تعديل
                              </button>
                              <button
                                type="button"
                                className="delete-course-btn"
                                onClick={() => handleDeleteCourse(course.id, course.name)}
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
                          ⚠️ الجدول فارغ حالياً. يمكنك إضافة مادة جديدة من الزر أعلاه.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="proposed-actions-bar">
                <div className="proposed-stats">
                  <span>إجمالي المواد: <strong>{proposedSchedule.length} مواد</strong></span>
                  <span>
                    إجمالي الساعات الناتجة: <strong>{proposedTotalHours} / {semesterInfo.maxHours} ساعة</strong>
                  </span>
                </div>
                <button
                  type="button"
                  className="approve-schedule-btn"
                  disabled={proposedSchedule.length === 0}
                  onClick={handleApproveFinal}
                >
                  ✅ اعتماد جدول {semesterInfo.nextLabel} رسمياً
                </button>
              </div>
            </div>
          )}

          {/* 4. نافذة التعديل بخيارين: (1) تعديل حسب الوقت (2) تعديل وقت نفس المادة */}
          {editingCourse && (
            <div className="edit-modal-overlay" onClick={() => setEditingCourse(null)}>
              <div className="edit-modal-box" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <div>
                    <h3>✏️ تعديل مادة: ({editingCourse.name})</h3>
                    <small className="modal-current-slot">
                      الموعد الحالي: {editingCourse.days} ({editingCourse.time}) • {editingCourse.hours} س
                    </small>
                  </div>
                  <button type="button" className="close-modal-btn" onClick={() => setEditingCourse(null)}>✕</button>
                </div>

                {/* خيارا التعديل */}
                <div className="edit-mode-switcher">
                  <button
                    type="button"
                    className={`edit-mode-tab ${editMode === 'byTime' ? 'active' : ''}`}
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
                    className={`edit-mode-tab ${editMode === 'byCourse' ? 'active' : ''}`}
                    onClick={() => {
                      setEditMode('byCourse');
                      setConflictError('');
                    }}
                  >
                    🔄 تعديل المادة (وقت آخر)
                    <span>نفس المادة بموعد متاح</span>
                  </button>
                </div>

                <p className="modal-subtext">
                  {editMode === 'byTime'
                    ? `المواد المتاحة لك في الخطة بنفس موعد (${editingCourse.days} • ${editingCourse.time}):`
                    : `الشعب المتاحة لمادة (${editingCourse.name}) في أوقات ثانية خالية من التعارض في جدولك:`}
                </p>

                {conflictError && (
                  <div className="conflict-error-box">{conflictError}</div>
                )}

                <div className="available-courses-list">
                  {filteredEditAlternatives.length > 0 ? (
                    filteredEditAlternatives.map((course) => (
                      <div key={course.id} className="available-course-card">
                        <div>
                          <strong>
                            {course.name} ({course.code}) • {course.hours} س
                          </strong>
                          <div className="course-meta">
                            <span>👨‍🏫 {course.doctor}</span> |{' '}
                            <span>📅 {course.days} ({course.time})</span> |{' '}
                            <span>🏛️ {course.room}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="swap-action-btn"
                          onClick={() => handleSwapCourse(course)}
                        >
                          {editMode === 'byTime' ? 'استبدال المادة 🔄' : 'اختيار هذا الموعد ✅'}
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="no-alternatives-box">
                      {editMode === 'byTime'
                        ? 'لا توجد مواد أخرى متاحة في الخطة على نفس هذا الموعد حالياً.'
                        : 'لا توجد شعب أخرى متاحة لهذه المادة بدون تعارض مع جدولك الحالي.'}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 5. نافذة إضافة مادة جديدة */}
          {showAddModal && (
            <div className="edit-modal-overlay" onClick={() => setShowAddModal(false)}>
              <div className="edit-modal-box" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>➕ إضافة مادة جديدة لـ {semesterInfo.nextLabel}</h3>
                  <button type="button" className="close-modal-btn" onClick={() => setShowAddModal(false)}>✕</button>
                </div>

                <p className="modal-subtext">
                  اختر المادة التي ترغب بإضافتها (الحد الأعلى المسموح: {semesterInfo.maxHours} ساعات معتمدة):
                </p>

                {conflictError && (
                  <div className="conflict-error-box">{conflictError}</div>
                )}

                <div className="available-courses-list">
                  {uniqueAddableCourses.map((course) => (
                    <div key={course.id} className="available-course-card">
                      <div>
                        <strong>{course.name} ({course.code}) • {course.hours} س</strong>
                        <div className="course-meta">
                          <span>👨‍🏫 {course.doctor}</span> | <span>📅 {course.days} ({course.time})</span>
                        </div>
                      </div>
                      <button type="button" className="swap-action-btn add-btn" onClick={() => handleAddCourseToProposed(course)}>
                        إضافة المادة ➕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. نافذة تأكيد حذف مادة */}
          {courseToDelete && (
            <div className="sched-modal-overlay" onClick={() => setCourseToDelete(null)}>
              <div className="sched-custom-modal is-danger" onClick={(e) => e.stopPropagation()}>
                <div className="sched-modal-icon-ring danger">
                  <span>🗑️</span>
                </div>

                <h3 className="sched-modal-title">حذف مادة من الجدول المقترح</h3>
                <p className="sched-modal-desc">
                  هل أنت متأكد من إزالة مادة <strong>({courseToDelete.name})</strong> من جدولك المقترح؟
                </p>

                <div className="sched-modal-actions">
                  <button
                    type="button"
                    className="sched-btn-danger"
                    onClick={confirmDeleteCourse}
                  >
                    نعم، احذف المادة
                  </button>
                  <button
                    type="button"
                    className="sched-btn-secondary"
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
            <div className="sched-modal-overlay" onClick={() => setApprovedSummary(null)}>
              <div className="sched-custom-modal is-success" onClick={(e) => e.stopPropagation()}>
                <div className="sched-modal-icon-ring success">
                  <span>✓</span>
                </div>

                <h3 className="sched-modal-title">تم اعتماد جدول {approvedSummary.semesterLabel} بنجاح!</h3>
                <p className="sched-modal-desc">
                  تم تثبيت <strong>{approvedSummary.coursesCount} مواد</strong> بإجمالي{' '}
                  <strong>{approvedSummary.totalHours} ساعة معتمدة</strong> ليصبح هو جدولك الحالي.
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
              className={`doctor-office-tooltip ${hoveredDoctor.showBelow ? 'is-below' : 'is-above'}`}
              style={{
                top: `${hoveredDoctor.top}px`,
                left: `${hoveredDoctor.left}px`,
              }}
            >
              <div className="doc-tooltip-header">
                <span className="doc-tooltip-avatar">👨‍🏫</span>
                <div>
                  <strong>{hoveredDoctor.name}</strong>
                  <small>{hoveredDoctor.officeRoom}</small>
                </div>
              </div>

              <div className="doc-tooltip-body">
                <span className="doc-tooltip-label">🕒 الساعات المكتبية:</span>
                <span className="doc-tooltip-value">{hoveredDoctor.officeHours}</span>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}