import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { useNavigate } from 'react-router-dom';
import './AdminDashboard.css';

export default function AdminDashboard() {
  const navigate = useNavigate();

  // حالات سير العملية الأكاديمية
  const [isGradesMigrated, setIsGradesMigrated] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [isAiServiceActive, setIsAiServiceActive] = useState(false);

  // دالة ترحيل العلامات إلى الأرشيف
  const handleMigrateGrades = () => {
    if (window.confirm('هل أنت متأكد من بدء عملية ترحيل علامات الفصل الحالي لأرشيف الطلاب وتحديث المعدلات التراكمية؟')) {
      setIsMigrating(true);
      setTimeout(() => {
        setIsGradesMigrated(true);
        setIsMigrating(false);
        alert('✅ تم ترحيل كافة علامات الطلاب إلى الأرشيف وتحديث معدلاتهم التراكمية وخططهم الأكاديمية بنجاح!');
      }, 2500);
    }
  };
  // 1. أضف هذه الحالات (States) داخل مكون AdminDashboard
const [isHonorPublished, setIsHonorPublished] = useState(() => {
  return localStorage.getItem('masar_honor_published') === 'true';
});
const [qualifiedCount, setQualifiedCount] = useState(0);

// عينة طلاب الكلية (تشمل طلاباً مستوفين للشروط وآخرين غير مستوفين لاختبار الفلترة)
const collegeStudentsDatabase = [
  { id: '12022050101', name: 'أصيل أحمد الهباهبة', major: 'علم الحاسوب', gpa: 94.80, hours: 18, notes: 'خريج' },
  { id: '12022050114', name: 'زينة محمد الرواشدة', major: 'علم الحاسوب', gpa: 96.40, hours: 15, notes: '' },
  { id: '12023050209', name: 'سارة خالد المجالي', major: 'هندسة البرمجيات', gpa: 93.60, hours: 18, notes: '' },
  { id: '12023050312', name: 'عمر سامي الخطيب', major: 'الأمن السيبراني', gpa: 91.25, hours: 16, notes: '' },
  { id: '12024050405', name: 'رنيم طارق الكركي', major: 'الذكاء الاصطناعي', gpa: 89.50, hours: 15, notes: '' },
  { id: '12022050188', name: 'حمزة إبراهيم الجازي', major: 'علم الحاسوب', gpa: 86.75, hours: 15, notes: 'خريج' },
  { id: '12023050299', name: 'بشار وليد النعيمات', major: 'هندسة البرمجيات', gpa: 84.50, hours: 17, notes: '' },
  // طلاب مستبعدون تلقائياً من الفلتر:
  { id: '12024050901', name: 'طالب تجريبي (ساعات أقل)', major: 'علم الحاسوب', gpa: 95.00, hours: 12, notes: '' }, // مستبعد: أقل من 15 ساعة
  { id: '12024050902', name: 'طالب تجريبي (معدل أقل)', major: 'الأمن السيبراني', gpa: 82.40, hours: 18, notes: '' }, // مستبعد: أقل من 84
];

// 2. دالة توليد وتنزيل لوحة الشرف للطلاب
const handlePublishHonorBoard = () => {
  // تطبيق شروط الجامعة: 15 ساعة فأكثر + معدل فصلي 84 فأعلى
  const qualifiedStudents = collegeStudentsDatabase
    .filter((st) => st.hours >= 15 && st.gpa >= 84)
    .sort((a, b) => b.gpa - a.gpa);

  localStorage.setItem('masar_honor_board_data', JSON.stringify(qualifiedStudents));
  localStorage.setItem('masar_honor_published', 'true');
  setQualifiedCount(qualifiedStudents.length);
  setIsHonorPublished(true);

  alert(`🏆 تم استخراج وتنزيل لوحة شرف الكلية بنجاح!\nعدد الطلاب المستوفين للشروط (15 ساعة فأكثر ومعدل 84+): ${qualifiedStudents.length} طلاب.`);
};

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="admin" />

      <main className="main-content-area">
        <div className="admin-dashboard-container">
          
          {/* ترويسة الداشبورد */}
          <div className="admin-header-row">
            <div>
              <h1 className="admin-page-title">📊 مركز إدارة النظام والأوتوماتية الأكاديمية</h1>
              <p className="admin-page-subtitle">لوحة التحكم المركزية ومراقبة مؤشرات الذكاء الاصطناعي - جامعة الحسين بن طلال</p>
            </div>
            <div className="system-status-pill">
              <span className={`status-dot ${isGradesMigrated ? 'green' : 'orange'}`}></span>
              <span>حالة النظام: {isGradesMigrated ? 'جاهز لتوليد الخطة القادمة' : 'بانتظار ترحيل العلامات'}</span>
            </div>
          </div>
          {/* كرت إصدار وتنزيل لوحة شرف الكلية */}
<div className="admin-card honor-admin-banner">
  <div className="honor-admin-info">
    <div className="honor-admin-icon">🏆</div>
    <div>
      <h3>إصدار وتنزيل لوحة شرف الكلية</h3>
      <p>
        يتم الفرز أوتوماتيكياً للطلبة المسجلين <strong>(15 ساعة معتمدة فأكثر)</strong> والحاصلين على معدل فصلي <strong>(84% فأعلى)</strong>.
      </p>
      {isHonorPublished && (
        <span className="honor-published-badge">
          ✅ منشورة حالياً للطلاب ({qualifiedCount || 7} طلاب متفوقين)
        </span>
      )}
    </div>
  </div>

  <button className="btn-publish-honor" onClick={handlePublishHonorBoard}>
    {isHonorPublished ? '🔄 تحديث وإعادة تنزيل اللوحة' : '📥 تنزيل لوحة الشرف للطلاب'}
  </button>
</div>

          {/* 1. بنر خطة العمل التتابعية (Academic Workflow Pipeline) */}
<div className="admin-card workflow-card">
  <h3 className="admin-card-title">🚀 شريط إدارة مرحلة الانتقال الفصلي بالذكاء الاصطناعي</h3>
  <p className="workflow-subtext">يرجى اتباع الخطوات الترتيبية التالية لضمان عدم حدوث تعارضات في سجلات الطلاب:</p>
  
  <div className="workflow-steps-grid">
    
    {/* الخطوة 1: ترحيل العلامات */}
    <div className={`workflow-step-box ${isGradesMigrated ? 'completed' : 'active'}`}>
      <div className="step-num">1</div>
      <div className="step-info">
        <h4>ترحيل العلامات للأرشيف</h4>
        <p>{isGradesMigrated ? 'تم ترحيل العلامات وتحديث الـ GPA' : 'تحديث سجلات الطلاب والمعدلات التراكمية'}</p>
      </div>
      <button 
        className={`step-action-btn ${isGradesMigrated ? 'btn-success' : 'btn-primary'}`}
        onClick={handleMigrateGrades}
        disabled={isMigrating || isGradesMigrated}
      >
        {isMigrating ? 'جاري الترحيل... ⏳' : isGradesMigrated ? 'تم الترحيل ✅' : 'بدء الترحيل 📥'}
      </button>
    </div>

 {/* الخطوة 2: الجريدة */}
<div className={`workflow-step-box ${isGradesMigrated ? 'active' : 'disabled'}`}>
  <div className="step-num">2</div>
  <div className="step-info">
    <h4>توليد الجريدة بالـ AI</h4>
    <p>محاكاة الشعب والقاعات بدون تعارض</p>
  </div>
  <button 
    className="step-action-btn btn-secondary"
    onClick={() => navigate('/admin/catalog')}
    disabled={!isGradesMigrated}
  >
    انتقال للجريدة 🗓️
  </button>
</div>
    {/* الخطوة 3: تفعيل ميزة الطالب */}
    <div className={`workflow-step-box ${isGradesMigrated ? 'active' : 'disabled'}`}>
      <div className="step-num">3</div>
      <div className="step-info">
        <h4>إتاحة اقتراح الجداول للطلاب</h4>
        <p>تفعيل خدمة الـ AI في حسابات الطلاب</p>
      </div>
      <button 
        className={`step-action-btn ${isAiServiceActive ? 'btn-danger' : 'btn-teal'}`}
        onClick={() => setIsAiServiceActive(!isAiServiceActive)}
        disabled={!isGradesMigrated}
      >
        {isAiServiceActive ? 'إيقاف الخدمة 🔒' : 'تفعيل للطلاب 🔓'}
      </button>
    </div>

  </div>
</div>
          {/* 2. كروت المؤشرات السريعة (KPI Overview Cards) */}
          <div className="stats-cards-grid-4">
            <div className="stat-card-item">
              <div>
                <span className="stat-card-title">إجمالي الطلاب المسجلين</span>
                <span className="stat-card-main-val">1,240 طالب</span>
                <span className="stat-card-sub-tag text-green">94.8% منتظمين</span>
              </div>
              <div className="stat-card-icon-box bg-purple-light">👨‍🎓</div>
            </div>

            <div className="stat-card-item">
              <div>
                <span className="stat-card-title">أعضاء هيئة التدريس</span>
                <span className="stat-card-main-val">48 مدرس</span>
                <span className="stat-card-sub-tag text-teal">متوسط النصاب: 14 ساعة</span>
              </div>
              <div className="stat-card-icon-box bg-green-light">👨‍🏫</div>
            </div>

            <div className="stat-card-item">
              <div>
                <span className="stat-card-title">جاهزية الخطة القادمة</span>
                <span className="stat-card-main-val">{isGradesMigrated ? '92%' : '15%'}</span>
                <span className="stat-card-sub-tag text-teal">{isGradesMigrated ? 'جاهزة للنشر' : 'بانتظار الترحيل'}</span>
              </div>
              <div className="stat-card-icon-box bg-teal-light">🤖</div>
            </div>

            <div className="stat-card-item">
              <div>
                <span className="stat-card-title">نسبة التعارض المتوقعة</span>
                <span className="stat-card-main-val">0.0%</span>
                <span className="stat-card-sub-tag text-green">خالي من التضارب 🎯</span>
              </div>
              <div className="stat-card-icon-box bg-orange-light">🛡️</div>
            </div>
          </div>

          {/* 3. شبكة مزدوجة للإجراءات والتوقعات */}
          <div className="admin-dual-grid" style={{ marginTop: '24px' }}>
            
            {/* توقعات الطلب على المواد */}
            <div className="admin-card">
              <h3 className="admin-card-title">📈 توقعات الـ AI للطلب على المواد (الفصل القادم)</h3>
              <p className="card-subtitle-desc">تحليل المواد الأكثر طلباً بناءً على الخطط الشجرية والمواد المتبقية للطلاب:</p>
              
              <div className="demand-list">
                <div className="demand-item">
                  <div>
                    <strong className="course-name">مشروع التخرج 1 (CS491)</strong>
                    <span className="course-type">متطلب تخصص إجباري</span>
                  </div>
                  <span className="demand-badge">145 طالب منتظر</span>
                </div>

                <div className="demand-item">
                  <div>
                    <strong className="course-name">تعلم الآلة ML (CS380)</strong>
                    <span className="course-type">متطلب تخصص</span>
                  </div>
                  <span className="demand-badge">112 طالب منتظر</span>
                </div>

                <div className="demand-item">
                  <div>
                    <strong className="course-name">برمجة الويب متقدمة (CS310)</strong>
                    <span className="course-type">متطلب تخصص</span>
                  </div>
                  <span className="demand-badge">98 طالب منتظر</span>
                </div>

                <div className="demand-item">
                  <div>
                    <strong className="course-name">حوسبة سحابية (CS410)</strong>
                    <span className="course-type">اختياري تخصص</span>
                  </div>
                  <span className="demand-badge">76 طالب منتظر</span>
                </div>
              </div>
            </div>

            {/* كرت سجل التنبيهات والأخطاء الأكاديمية الذكية */}
<div className="admin-card">
  <div className="card-header-styled" style={{ marginBottom: '12px' }}>
    <h3 className="admin-card-title" style={{ margin: 0 }}>🚨 تنبيهات النظام والاستثناءات</h3>
    <span className="badge-count-alert">3 تنبيهات حية</span>
  </div>
  <p className="card-subtitle-desc">تحليلات الـ AI والملاحظات التي تتطلب اتخاذ قرار من الإدارة:</p>

  <div className="system-alerts-list">
    <div className="alert-item-card warning">
      <span className="alert-icon">⚠️</span>
      <div className="alert-content">
        <strong>شعب بحاجة لمدرس</strong>
        <p>مادة (أمن المعلومات CS342) مطروحة بالجريدة بدون إسناد مدرس حتى الآن.</p>
      </div>
      <button className="alert-action-btn">إسناد 👨‍🏫</button>
    </div>

    <div className="alert-item-card danger">
      <span className="alert-icon">🚫</span>
      <div className="alert-content">
        <strong>تضارب وتجاوز بالأنصبة</strong>
        <p>2 من أعضاء التدريس تجاوزوا الحد الأقصى للساعات المسموحة (18 ساعة).</p>
      </div>
      <button className="alert-action-btn">مراجعة 📊</button>
    </div>

    <div className="alert-item-card info">
      <span className="alert-icon">🔔</span>
      <div className="alert-content">
        <strong>طلبات استثناء من الطلاب</strong>
        <p>وصلتك 5 طلبات معلقة لزيادة العبء الدراسي لطلبة متوقع تخرجهم.</p>
      </div>
      <button className="alert-action-btn">عرض 📩</button>
    </div>
  </div>
</div>

          </div>

        </div>
      </main>
    </div>
  );
}