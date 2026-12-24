import React, { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import "./FacultyManagement.css";

export default function FacultyManagement() {
  // قائمة المواد المتاحة مبدئياً (10 مواد من الخطة)
  const availableCourses = [
    'أساسيات البرمجة',
    'البرمجة كائنية ',
    'تراكيب البيانات ',
    'الخوارزميات',
    'قواعد البيانات',
    'برمجة الويب',
    'هندسة البرمجيات',
    'الذكاء الاصطناعي',
    'شبكات الحاسوب',
    'أمن شبكات ومعلومات',
  ];

  // دالة احتساب النصاب المستهدف تلقائياً
  const calculateRequiredLoad = (rank, status) => {
    if (status === 'تفرغ علمي' || status === 'إجازة' || status === 'غير متاح') {
      return 0;
    }
    switch (rank) {
      case 'أستاذ دكتور':
        return 9;
      case 'أستاذ مشارك':
      case 'أستاذ مساعد':
        return 12;
      case 'مدرس':
        return 15;
      default:
        return 12;
    }
  };

  // 1. القائمة الأولية لأعضاء هيئة التدريس
  const [facultyList, setFacultyList] = useState(() => {
    const saved = localStorage.getItem('masar_faculty');
    return saved ? JSON.parse(saved) : [
      {
        id: 1,
        name: 'د. خالد النوايسة',
        email: 'khalid@ahu.edu.jo',
        rank: 'أستاذ مشارك',
        department: 'علم الحاسوب',
        specialty: 'الذكاء الاصطناعي وخوارزميات',
        requiredLoad: 12,
        currentLoad: 9,
        allowOvertime: true,
        maxOvertimeHours: 3,
        courses: ['تراكيب البيانات والخوارزميات', 'الذكاء الاصطناعي (Artificial Intelligence)'],
        status: 'متاح',
      },
      {
        id: 2,
        name: 'د. رانيا المجالي',
        email: 'rania@ahu.edu.jo',
        rank: 'أستاذ مساعد',
        department: 'علم الحاسوب',
        specialty: 'هندسة البرمجيات وتطوير الويب',
        requiredLoad: 12,
        currentLoad: 12,
        allowOvertime: false,
        maxOvertimeHours: 0,
        courses: ['برمجة الويب (React.js & Web)', 'هندسة البرمجيات (Software Engineering)'],
        status: 'متاح',
      },
      {
        id: 3,
        name: 'د. أحمد العودات',
        email: 'ahmad@ahu.edu.jo',
        rank: 'أستاذ دكتور ',
        department: 'تكنولوجيا المعلومات',
        specialty: 'قواعد البيانات وشبكات',
        requiredLoad: 0,
        currentLoad: 0,
        allowOvertime: false,
        maxOvertimeHours: 0,
        courses: ['قواعد البيانات (Database Systems)', 'شبكات الحاسوب (Computer Networks)'],
        status: 'تفرغ علمي',
      },
    ];
  });

  useEffect(() => {
    localStorage.setItem('masar_faculty', JSON.stringify(facultyList));
  }, [facultyList]);

  // حالة الفلترة والبحث
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('الكل');

  // حالة Modal الإضافة والتعديل
  const [showModal, setShowModal] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [courseSearchTerm, setCourseSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    rank: 'أستاذ مساعد',
    department: 'علم الحاسوب',
    specialty: '',
    currentLoad: 0,
    allowOvertime: false,
    maxOvertimeHours: 3,
    selectedCourses: [], // المواد المختارة من القائمة
    status: 'متاح',
  });

  const autoRequiredLoad = calculateRequiredLoad(formData.rank, formData.status);

  // فتح Modal الإضافة
  const handleOpenAddModal = () => {
    setEditingDoctor(null);
    setFormData({
      name: '',
      email: '',
      rank: 'أستاذ مساعد',
      department: 'علم الحاسوب',
      specialty: '',
      currentLoad: 0,
      allowOvertime: false,
      maxOvertimeHours: 3,
      selectedCourses: [],
      status: 'متاح',
    });
    setShowModal(true);
  };

  // فتح Modal التعديل
  const handleOpenEditModal = (doctor) => {
    setEditingDoctor(doctor);
    setFormData({
      name: doctor.name,
      email: doctor.email,
      rank: doctor.rank,
      department: doctor.department,
      specialty: doctor.specialty,
      currentLoad: doctor.status === 'متاح' ? doctor.currentLoad : 0,
      allowOvertime: doctor.allowOvertime || false,
      maxOvertimeHours: doctor.maxOvertimeHours || 3,
      selectedCourses: doctor.courses || [],
      status: doctor.status,
    });
    setShowModal(true);
  };

  // دالة تبديل اختيار المادة من Checkbox
  const handleCourseToggle = (courseName) => {
    const isSelected = formData.selectedCourses.includes(courseName);
    if (isSelected) {
      setFormData({
        ...formData,
        selectedCourses: formData.selectedCourses.filter((c) => c !== courseName),
      });
    } else {
      setFormData({
        ...formData,
        selectedCourses: [...formData.selectedCourses, courseName],
      });
    }
  };

  // حفظ البيانات
 // حفظ البيانات (إضافة / تعديل) مع التصفير الشامل للحالات غير المتاحة
const handleSubmitForm = (e) => {
  e.preventDefault();

  const finalRequiredLoad = calculateRequiredLoad(formData.rank, formData.status);
  const isUnavailable = formData.status !== 'متاح';

  // تصفير الساعات الإضافية والمواد تلقائياً إذا كانت حالة الدكتور غير متاح/مجاز/تفرغ علمي
  const finalCurrentLoad = isUnavailable ? 0 : Number(formData.currentLoad);
  const finalAllowOvertime = isUnavailable ? false : formData.allowOvertime;
  const finalMaxOvertimeHours = isUnavailable ? 0 : formData.maxOvertimeHours;

  const updatedData = {
    ...formData,
    requiredLoad: finalRequiredLoad,
    currentLoad: finalCurrentLoad,
    allowOvertime: finalAllowOvertime,
    maxOvertimeHours: finalMaxOvertimeHours,
    courses: formData.selectedCourses,
  };

  if (editingDoctor) {
    setFacultyList(
      facultyList.map((doc) => (doc.id === editingDoctor.id ? { ...doc, ...updatedData } : doc))
    );
  } else {
    setFacultyList([{ id: Date.now(), ...updatedData }, ...facultyList]);
  }

  setShowModal(false);
};

  // حذف دكتور
  const handleDeleteDoctor = (id) => {
    if (window.confirm('هل أنت تأكد من رغبتك في حذف هذا الدكتور من النظام؟')) {
      setFacultyList(facultyList.filter((doc) => doc.id !== id));
    }
  };

  // تصفية الكادر التدريسي
  const filteredFaculty = facultyList.filter((doc) => {
    const matchesSearch =
      doc.name.includes(searchTerm) ||
      doc.specialty.includes(searchTerm) ||
      doc.email.includes(searchTerm);
    const matchesStatus = filterStatus === 'الكل' || doc.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const filteredAvailableCourses = availableCourses.filter((course) =>
  course.toLowerCase().includes(courseSearchTerm.toLowerCase())
);

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="admin" />

      <main className="main-content-area">
        <div className="faculty-management-container">
          
          {/* الترويسة */}
          <div className="faculty-header-row">
            <div>
              <div className="breadcrumb-box">
                <span>الرئيسية</span>
                <span>/</span>
                <span className="active-page">إدارة هيئة التدريس</span>
              </div>
              <h1 className="admin-page-title">إدارة الكادر التدريسي 👨‍🏫</h1>
              <p className="admin-page-subtitle">
                إدارة مدرسين القسم، النصاب الأوتوماتيكي وتحديد المواد المسندة من الخطة.
              </p>
            </div>

            <button onClick={handleOpenAddModal} className="btn-add-faculty">
              <span>➕</span>
              <span>إضافة عضو تدريس جديد</span>
            </button>
          </div>

          {/* الفلترة والبحث */}
          <div className="faculty-filter-bar">
            <div className="search-input-wrapper">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="ابحث باسم الدكتور، التخصص، أو البريد..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="faculty-search-input"
              />
            </div>

            <div className="filter-select-wrapper">
              <label>حالة الدكتور:</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="faculty-status-select"
              >
                <option value="الكل">جميع الحالات</option>
                <option value="متاح">متاح للتدريس 🟢</option>
                <option value="تفرغ علمي">تفرغ علمي 📘</option>
                <option value="إجازة">في إجازة 🟡</option>
                <option value="غير متاح">غير متاح 🔴</option>
              </select>
            </div>
          </div>

          {/* الجدول الرئيسي */}
          <div className="admin-card">
            <div className="table-responsive">
              <table className="faculty-table">
                <thead>
                  <tr>
                    <th>عضو هيئة التدريس</th>
                    <th>الرتبة والتخصص</th>
                    <th>القسم</th>
                    <th>النصاب والتفرغ</th>
                    <th>الساعات الإضافية</th>
                    <th>المواد التي يدرسها</th>
                    <th>الحالة</th>
                    <th style={{ textAlign: 'center' }}>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFaculty.map((doctor) => {
                    const isUnavailable = doctor.status !== 'متاح';
                    const effectiveRequired = isUnavailable ? 0 : doctor.requiredLoad;
                    const effectiveCurrent = isUnavailable ? 0 : doctor.currentLoad;
                    const remainingLoad = effectiveRequired - effectiveCurrent;

                    return (
                      <tr key={doctor.id}>
                        <td>
                          <div className="doctor-profile-cell">
                            <strong className="doctor-name">{doctor.name}</strong>
                            <span className="doctor-email">{doctor.email}</span>
                          </div>
                        </td>
                        <td>
                         <span className="department-badge">
                           {doctor.department || 'علم الحاسوب'}
                         </span>
                        </td>

                        <td>
                          <span className="doctor-rank">{doctor.rank}</span>
                          <span className="doctor-specialty">{doctor.specialty}</span>
                        </td>

                        <td>
                          <div className="load-meter-box">
                            <div className="load-labels">
                              <span>{effectiveCurrent} / {effectiveRequired} ساعة</span>
                              <span className={`load-status ${remainingLoad > 0 ? 'text-teal' : 'text-muted'}`}>
                                {isUnavailable ? 'مُصَفّر' : remainingLoad > 0 ? `متبقي ${remainingLoad} س` : 'مكتمل'}
                              </span>
                            </div>
                            <div className="load-progress-bar">
                              <div
                                className="load-progress-fill"
                                style={{
                                  width: `${effectiveRequired > 0 ? Math.min((effectiveCurrent / effectiveRequired) * 100, 100) : 0}%`,
                                  backgroundColor: effectiveCurrent >= effectiveRequired ? '#07356A' : '#16968B'
                                }}
                              ></div>
                            </div>
                          </div>
                        </td>

                        <td>
                          {isUnavailable ? (
                            <span className="text-muted" style={{ fontSize: '12px' }}>غير متاح</span>
                          ) : doctor.allowOvertime ? (
                            <span className="overtime-badge active">
                              ➕ يتقبل إضافي ({doctor.maxOvertimeHours}س)
                            </span>
                          ) : (
                            <span className="overtime-badge disabled">
                              🚫 لا يرغب بإضافي
                            </span>
                          )}
                        </td>

                        <td>
                          <div className="courses-tag-cloud">
                            {doctor.courses && doctor.courses.length > 0 ? (
                              doctor.courses.map((course, idx) => (
                                <span key={idx} className="course-chip">{course}</span>
                              ))
                            ) : (
                              <span className="text-muted" style={{ fontSize: '11px' }}>لم تحدد مواد بعد</span>
                            )}
                          </div>
                        </td>

                        <td>
                          <span className={`faculty-status-badge status-${
                            doctor.status === 'متاح' ? 'available' :
                            doctor.status === 'تفرغ علمي' ? 'sabbatical' :
                            doctor.status === 'إجازة' ? 'leave' : 'unavailable'
                          }`}>
                            {doctor.status}
                          </span>
                        </td>

                        <td style={{ textAlign: 'center' }}>
                          <div className="table-actions">
                            <button onClick={() => handleOpenEditModal(doctor)} className="btn-icon-edit" title="تعديل">
                              ✏️
                            </button>
                            <button onClick={() => handleDeleteDoctor(doctor.id)} className="btn-icon-delete" title="حذف">
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {filteredFaculty.length === 0 && (
                <div className="no-data-box">لم يتم العثور على أي نتائج مطابقة للبحث 📭</div>
              )}
            </div>
          </div>

          {/* Modal نموذج الإضافة والتعديل */}
          {showModal && (
  <div className="modal-backdrop animate-fade-in">
    <div className="faculty-modal animate-scale-up">
      
      {/* ترويسة أنيقة معGradient خلفية */}
      <div className="modal-header-styled">
        <div className="header-title-wrapper">
          <div className="header-icon-badge">
            {editingDoctor ? '✏️' : '✨'}
          </div>
          <div>
            <h3>{editingDoctor ? 'تعديل بيانات عضو التدريس' : 'إضافة عضو تدريس جديد'}</h3>
            <p className="modal-subtitle">
              {editingDoctor ? 'تحديث البيانات الأكاديمية والنصاب التدريسي' : 'إدخال بيانات الدكتور وتخصيص المواد والنصاب الأوتوماتيكي'}
            </p>
          </div>
        </div>
        <button onClick={() => setShowModal(false)} className="btn-close-modal-fancy" title="إغلاق">
          ✖
        </button>
      </div>

      {/* نموذج الإدخال */}
      <form onSubmit={handleSubmitForm} className="modal-form">
        
        {/* قسم 1: البيانات الشخصية والأكاديمية */}
        <div className="form-section-title">
          <span>👤 البيانات الأساسية والتواصل</span>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label>👤 اسم الدكتور الرباعي:</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="د. أحمد عبدالله..."
            />
          </div>

          <div className="form-group">
            <label>✉️ البريد الإلكتروني الجامعي:</label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="doctor@ahu.edu.jo"
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label>🎓 الرتبة الأكاديمية:</label>
            <select
              value={formData.rank}
              onChange={(e) => setFormData({ ...formData, rank: e.target.value })}
            >
              <option value="أستاذ دكتور">أستاذ دكتور </option>
              <option value="أستاذ مشارك">أستاذ مشارك </option>
              <option value="أستاذ مساعد">أستاذ مساعد </option>
              <option value="مدرس">مدرس </option>
            </select>
          </div>

          <div className="form-group">
            <label>🚦 حالة الدكتور:</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            >
              <option value="متاح">متاح للتدريس 🟢</option>
              <option value="تفرغ علمي">تفرغ علمي (نصاب 0) 📘</option>
              <option value="إجازة">في إجازة (نصاب 0) 🟡</option>
              <option value="غير متاح">غير متاح (نصاب 0) 🔴</option>
            </select>
          </div>
        </div>

        {/* كارت احتساب النصاب الأوتوماتيكي بلمسة جمالية */}
        <div className="auto-load-card-fancy">
          <div className="auto-load-info">
            <span className="load-icon">⚖️</span>
            <div>
              <strong>النصاب المستهدف أوتوماتيكياً:</strong>
              <small>محسوب بناءً على الرتبة والحالة التدريسية</small>
            </div>
          </div>
          <span className="load-badge-number">{autoRequiredLoad} ساعة</span>
        </div>

        {/* قسم 2: النصاب والساعات */}
        <div className="form-section-title">
          <span>📊 النصاب والساعات الإضافية</span>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label>📌 الساعات المسندة حالياً (الفصل الحالي):</label>
            <input
              type="number"
              min="0"
              max={autoRequiredLoad + (formData.allowOvertime ? formData.maxOvertimeHours : 0)}
              disabled={formData.status !== 'متاح'}
              value={formData.status === 'متاح' ? formData.currentLoad : 0}
              onChange={(e) => setFormData({ ...formData, currentLoad: Number(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <label>🏛️ القسم الأكاديمي:</label>
            <select
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
            >
              <option value="علم الحاسوب">علم الحاسوب</option>
              <option value="نظم المعلومات الحاسوبية">نظم المعلومات الحاسوبية</option>
              <option value="هندسة البرمجيات">هندسة البرمجيات</option>
            </select>
          </div>
        </div>

        {/* صندوق الساعات الإضافية التفاعلي */}
        <div className={`overtime-card-styled ${formData.allowOvertime ? 'active' : ''}`}>
          <label className="checkbox-label-styled">
            <input
              type="checkbox"
              checked={formData.allowOvertime}
              disabled={formData.status !== 'متاح'}
              onChange={(e) => setFormData({ ...formData, allowOvertime: e.target.checked })}
            />
            <span>⚡ الرغبة في تدريس ساعات إضافية فوق النصاب</span>
          </label>

          {formData.allowOvertime && formData.status === 'متاح' && (
            <div className="overtime-sub-input animate-fade-in">
              <label>الحد الأقصى للساعات الإضافية:</label>
              <input
                type="number"
                min="1"
                max="6"
                value={formData.maxOvertimeHours}
                onChange={(e) => setFormData({ ...formData, maxOvertimeHours: Number(e.target.value) })}
              />
            </div>
          )}
        </div>

        <div className="form-group">
          <label>🔬 التخصص الدقيق:</label>
          <input
            type="text"
            required
            value={formData.specialty}
            onChange={(e) => setFormData({ ...formData, specialty: e.target.value })}
            placeholder="مثال: الذكاء الاصطناعي وتعلم الآلة"
          />
        </div>

       {/* قسم 3: المواد المسندة مع شريط بحث سريع */}
<div className="form-section-title">
  <span>📚 قائمة المواد الممكن إسنادها</span>
</div>

<div className="form-group">
  <div className="course-search-wrapper">
    <span className="search-icon">🔍</span>
    <input
      type="text"
      placeholder="ابحث عن مادة..."
      value={courseSearchTerm}
      onChange={(e) => setCourseSearchTerm(e.target.value)}
      className="course-search-input"
    />
    {courseSearchTerm && (
      <button
        type="button"
        onClick={() => setCourseSearchTerm('')}
        className="btn-clear-course-search"
      >
        ✖
      </button>
    )}
  </div>

  <div className="courses-select-grid">
    {filteredAvailableCourses.length > 0 ? (
      filteredAvailableCourses.map((course, idx) => {
        const checked = formData.selectedCourses.includes(course);
        return (
          <label key={idx} className={`course-checkbox-card ${checked ? 'selected' : ''}`}>
            <input
              type="checkbox"
              checked={checked}
              onChange={() => handleCourseToggle(course)}
            />
            <span>{course}</span>
          </label>
        );
      })
    ) : (
      <div className="no-courses-found">
        لا توجد مواد تطابق البحث "{courseSearchTerm}" 📭
      </div>
    )}
  </div>

  {formData.selectedCourses.length === 0 && formData.status === 'متاح' && (
    <small className="course-warning-text">
      ⚠️ تذكير: لم تقم باختيار أي مادة مسندة للدكتور بعد.
    </small>
  )}
</div>

        {/* أزرار الحفظ والإلغاء */}
        <div className="modal-actions-styled">
          <button type="button" onClick={() => setShowModal(false)} className="btn-modal-cancel-fancy">
            إلغاء
          </button>
          <button type="submit" className="btn-modal-save-fancy">
            💾 حفظ وتحديث البيانات
          </button>
        </div>

      </form>
    </div>
  </div>
)}

        </div>
      </main>
    </div>
  );
}