import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import './ExamSchedulerAdmin.css';

export default function ExamSchedulerAdmin() {
  const [isScheduling, setIsScheduling] = useState(false);
  const [isApproved, setIsApproved] = useState(false);

  // جدول الامتحانات الذكي
  const [examSchedule] = useState([
    { id: 1, code: 'CS310', name: 'برمجة الويب متقدمة', date: '2027-01-10', day: 'الأحد', time: '09:00 - 11:00', rooms: 'مختبر 1 + مختبر 2' },
    { id: 2, code: 'CS380', name: 'تعلم الآلة (ML)', date: '2027-01-12', day: 'الثلاثاء', time: '11:30 - 01:30', rooms: 'مدرج الكلية' },
    { id: 3, code: 'CS410', name: 'حوسبة سحابية', date: '2027-01-14', day: 'الخميس', time: '09:00 - 11:00', rooms: 'قاعة 105 + 106' },
    { id: 4, code: 'CS491', name: 'مشروع التخرج 1', date: '2027-01-17', day: 'الأحد', time: '01:00 - 03:00', rooms: 'مختبر المشاريع' },
  ]);

  const handleRunExamAi = () => {
    setIsScheduling(true);
    setTimeout(() => {
      setIsScheduling(false);
      alert('🎯 تم إعادة جدولة الامتحانات بنجاح وتوزيع المقاعد والقاعات بأقل تضارب زمني ممكن!');
    }, 2000);
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="admin" />

      <main className="main-content-area">
        <div className="exam-admin-container">

          <div className="admin-header-row">
            <div>
              <h1 className="admin-page-title">⚙️ جدولة الامتحانات النهائية الذكية</h1>
              <p className="admin-page-subtitle">توزيع مواعيد وقاعات الامتحانات أوتوماتيكياً وتجنب امتحانين في نفس الموعد للطلاب</p>
            </div>

            <button className="btn-run-ai" onClick={handleRunExamAi} disabled={isScheduling}>
              {isScheduling ? 'جاري بناء الجدول... ⏳' : '📝 جدولة الامتحانات بالـ AI'}
            </button>
          </div>

          {/* كارت الجدول */}
          <div className="admin-card">
            <div className="card-header-styled">
              <div>
                <h3>📅 جدول الامتحانات النهائية المقترح (الفصل الأول)</h3>
                <span className="card-subtitle">مفحوص وموزع أوتوماتيكياً لمنع تضارب الجداول</span>
              </div>
              <button className="btn-approve-exams" onClick={() => setIsApproved(true)}>
                {isApproved ? 'تم الاعتماد والنشر ✅' : '✅ اعتماد برنامج الامتحانات'}
              </button>
            </div>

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
                  </tr>
                </thead>
                <tbody>
                  {examSchedule.map((exam) => (
                    <tr key={exam.id}>
                      <td><span className="code-tag">{exam.code}</span></td>
                      <td><strong>{exam.name}</strong></td>
                      <td><span className="date-badge">📅 {exam.date}</span></td>
                      <td>{exam.day}</td>
                      <td><span className="time-tag">⏰ {exam.time}</span></td>
                      <td><span className="room-tag">🏛️ {exam.rooms}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          </div>

        </div>
      </main>
    </div>
  );
}