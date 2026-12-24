import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import './HonorBoardAdmin.css';

const ELIGIBLE_STUDENTS_SOURCE = [
  { id: '12022050114', name: 'زينة محمد الرواشدة', major: 'علم الحاسوب', gpa: 96.40, hours: 15, notes: '' },
  { id: '12022050101', name: 'أصيل أحمد الهباهبة', major: 'علم الحاسوب', gpa: 94.80, hours: 18, notes: 'خريج' },
  { id: '12023050209', name: 'سارة خالد المجالي', major: 'هندسة البرمجيات', gpa: 93.60, hours: 18, notes: '' },
  { id: '12023050312', name: 'عمر سامي الخطيب', major: 'الأمن السيبراني', gpa: 91.25, hours: 16, notes: '' },
  { id: '12024050405', name: 'رنيم طارق الكركي', major: 'الذكاء الاصطناعي', gpa: 89.50, hours: 15, notes: '' },
  { id: '12022050188', name: 'حمزة إبراهيم الجازي', major: 'علم الحاسوب', gpa: 86.75, hours: 15, notes: 'خريج' },
  { id: '12023050299', name: 'بشار وليد النعيمات', major: 'هندسة البرمجيات', gpa: 84.50, hours: 17, notes: '' },
];

export default function HonorBoardAdmin() {
  const [selectedMajor, setSelectedMajor] = useState('الكل');

  const [honorList, setHonorList] = useState(() => {
    const saved = localStorage.getItem('masar_honor_board_data');
    if (saved) {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : parsed.students || [];
    }
    return [];
  });

  const [isPublished, setIsPublished] = useState(() => {
    const saved = localStorage.getItem('masar_honor_board_data');
    if (!saved) return false;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? true : Boolean(parsed.isPublished);
  });

  const [publishedAt, setPublishedAt] = useState(() => {
    const saved = localStorage.getItem('masar_honor_board_data');
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? null : parsed.publishedAt;
  });

  const [feedbackMsg, setFeedbackMsg] = useState('');

  const saveToStorage = (studentsData, publishFlag, timeStr) => {
    const sorted = [...studentsData].sort((a, b) => Number(b.gpa) - Number(a.gpa));
    localStorage.setItem(
      'masar_honor_board_data',
      JSON.stringify({
        isPublished: publishFlag,
        semester: 'الفصل الدراسي الحالي 2026 / 2027',
        publishedAt: timeStr,
        students: sorted,
      })
    );
  };

  // توليد وإرسال إشعارات تهنئة مخصصة لكل طالب مدرج في لوحة الشرف
  const dispatchHonorNotifications = (sortedStudents, timeStr) => {
    const generatedNotifications = sortedStudents.map((student, index) => ({
      id: `honor-${student.id}-${Date.now()}`,
      studentId: student.id,
      type: 'honor',
      title: '🏆 مبارك إدراجك في لوحة شرف الكلية!',
      message: `تهنئك عمادة كلية تكنولوجيا المعلومات لحصولك على المركز (#${index + 1}) على مستوى الكلية بمعدل فصلي ${Number(student.gpa).toFixed(2)}%.`,
      date: timeStr,
      isRead: false,
    }));

    localStorage.setItem('masar_honor_notifications', JSON.stringify(generatedNotifications));
  };

  // فرز وإظهار الطلبة المستوفين للشروط (15 ساعة فأكثر ومعدل 84% فأعلى)
  const handleAutoFilter = () => {
    const eligible = ELIGIBLE_STUDENTS_SOURCE
      .filter((st) => Number(st.gpa) >= 84 && Number(st.hours) >= 15)
      .sort((a, b) => Number(b.gpa) - Number(a.gpa));

    setHonorList(eligible);
    if (isPublished) {
      saveToStorage(eligible, true, publishedAt);
      dispatchHonorNotifications(eligible, publishedAt);
    }
    setFeedbackMsg(`⚡ تم فرز وإظهار ${eligible.length} طالب/ة مستوفين لشروط لوحة الشرف (84% فأعلى / 15 ساعة فأكثر).`);
  };

  // نشر لوحة الشرف + إرسال الإشعارات للطلاب
  const handlePublish = () => {
    if (honorList.length === 0) return;
    const now = new Date().toLocaleString('ar-JO');
    const sorted = [...honorList].sort((a, b) => Number(b.gpa) - Number(a.gpa));

    setIsPublished(true);
    setPublishedAt(now);
    saveToStorage(sorted, true, now);
    dispatchHonorNotifications(sorted, now);

    setFeedbackMsg(
      `📢 تم اعتماد ونشر لوحة الشرف وإرسال إشعارات تهنئة تلقائية لـ (${sorted.length}) طالب/ة بنجاح.`
    );
  };

  // إلغاء النشر وسحب إشعارات اللوحة
  const handleUnpublish = () => {
    setIsPublished(false);
    saveToStorage(honorList, false, publishedAt);
    localStorage.removeItem('masar_honor_notifications');
    setFeedbackMsg('🔒 تم إخفاء لوحة الشرف وإلغاء إشعاراتها من حسابات الطلاب.');
  };

  // طباعة الكشف الرسمي
  const handlePrintOfficialSheet = () => {
    window.print();
  };

  const filteredList = selectedMajor === 'الكل'
    ? honorList
    : honorList.filter((st) => st.major === selectedMajor);

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="admin" />

      <main className="main-content-area">
        {/* ترويسة الطباعة الرسمية (تظهر فقط عند الطباعة) */}
        <div className="hb-print-official-header">
          <div className="hb-print-uni-row">
            <div>
              <h2>جامعة الحسين بن طلال</h2>
              <h3>عمادة كلية تكنولوجيا المعلومات</h3>
            </div>
            <div className="hb-print-emblem">🎓</div>
            <div className="hb-print-meta">
              <span>التاريخ: {new Date().toLocaleDateString('ar-JO')}</span>
              <span>التخصص: {selectedMajor}</span>
            </div>
          </div>
          <h1 className="hb-print-doc-title">
            كشف لوحة الشرف الرسمي للطلبة المتفوقين - الفصل الدراسي الأول 2026 / 2027
          </h1>
          <p className="hb-print-criteria">
            الطلبة الحاصلون على معدل فصلي (84%) فأعلى بعبء دراسي لا يقل عن (15) ساعة معتمدة
          </p>
        </div>

        <div className="admin-header-row">
          <div>
            <h1 className="admin-page-title">🏆 إنشاء وإدارة لوحة الشرف</h1>
            <p className="admin-page-subtitle">
              فرز الطلبة المتفوقين أكاديمياً واعتماد القائمة لنشرها في بوابة الطلبة
            </p>
          </div>

          <div className="hb-admin-controls">
            <button
              type="button"
              className="hb-btn-print"
              onClick={handlePrintOfficialSheet}
              disabled={filteredList.length === 0}
            >
              🖨️ طباعة الكشف الرسمي
            </button>

            {!isPublished ? (
              <button
                type="button"
                className="hb-btn-publish"
                onClick={handlePublish}
                disabled={honorList.length === 0}
              >
                📢 نشر لوحة الشرف للطلاب
              </button>
            ) : (
              <button
                type="button"
                className="hb-btn-unpublish"
                onClick={handleUnpublish}
              >
                🔒 إلغاء النشر
              </button>
            )}
          </div>
        </div>

        <div className={`hb-status-banner ${isPublished ? 'published' : 'draft'}`}>
          <div>
            {isPublished
              ? `🟢 الحالة: منشورة حالياً للطلاب ومُرسلة للإشعارات${publishedAt ? ` • وقت النشر: ${publishedAt}` : ''}`
              : '🟡 الحالة: مسودة غير منشورة (اضغط على زر الفرز لإظهار الطلبة ثم انشر اللوحة)'}
          </div>
          <span>إجمالي الطلبة: {honorList.length}</span>
        </div>

        {feedbackMsg && <div className="hb-feedback-banner">{feedbackMsg}</div>}

        <div className="admin-card hb-toolbar-card">
          <div className="hb-toolbar-row">
            <div className="hb-toolbar-actions">
              <button type="button" className="hb-btn-auto" onClick={handleAutoFilter}>
                ⚡ فرز المستوفين للشروط (84% فأعلى / 15 ساعة)
              </button>
            </div>

            <select
              className="hb-major-select"
              value={selectedMajor}
              onChange={(e) => setSelectedMajor(e.target.value)}
              disabled={honorList.length === 0}
            >
              <option value="الكل">جميع تخصصات الكلية ({honorList.length})</option>
              <option value="علم الحاسوب">علم الحاسوب</option>
              <option value="هندسة البرمجيات">هندسة البرمجيات</option>
              <option value="الأمن السيبراني">الأمن السيبراني</option>
              <option value="الذكاء الاصطناعي">الذكاء الاصطناعي</option>
            </select>
          </div>
        </div>

        <div className="admin-card hb-table-card">
          <h3 className="admin-card-title hb-hide-on-print">
            📋 قائمة لوحة الشرف ({filteredList.length})
          </h3>
          <div className="hb-table-wrapper">
            <table className="hb-table">
              <thead>
                <tr>
                  <th>ت</th>
                  <th>الرقم الجامعي</th>
                  <th>الاسم</th>
                  <th>التخصص</th>
                  <th>المعدل الفصلي</th>
                  <th>عدد الساعات المسجلة</th>
                  <th>الملاحظات</th>
                </tr>
              </thead>
              <tbody>
                {filteredList.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="hb-empty-row">
                      لا يوجد طلبة معروضون حالياً. اضغط على زر "فرز المستوفين للشروط" لإظهار القائمة.
                    </td>
                  </tr>
                ) : (
                  filteredList.map((student) => {
                    const globalRank = honorList.findIndex((s) => s.id === student.id) + 1;
                    return (
                      <tr key={student.id}>
                        <td className="hb-rank-cell">
                          {globalRank === 1 ? '🥇 1' : globalRank === 2 ? '🥈 2' : globalRank === 3 ? '🥉 3' : globalRank}
                        </td>
                        <td className="hb-id-cell">{student.id}</td>
                        <td className="hb-name-cell">{student.name}</td>
                        <td>{student.major}</td>
                        <td>
                          <span className="hb-gpa-badge">{Number(student.gpa).toFixed(2)}</span>
                        </td>
                        <td>{student.hours}</td>
                        <td className="hb-note-cell">{student.notes || '-'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* تذييل التواقيع الرسمية (يظهر فقط عند الطباعة) */}
        <div className="hb-print-signature-footer">
          
          <div className="hb-sign-box">
            <strong>عميد كلية تكنولوجيا المعلومات</strong>
            <span>التوقيع والختم: ......................</span>
          </div>
        </div>
      </main>
    </div>
  );
}