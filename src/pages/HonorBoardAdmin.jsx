import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';
import './HonorBoardAdmin.css';

function getApiErrorMessage(err, fallback) {
  return (
    err?.message ||
    err?.data?.message ||
    err?.response?.data?.message ||
    fallback
  );
}

export default function HonorBoardAdmin() {
  const [selectedMajor, setSelectedMajor] = useState('الكل');

  const [semester, setSemester] = useState(null); // { id, label }
  const [status, setStatus] = useState('NOT_CREATED'); // NOT_CREATED | DRAFT | PUBLISHED
  const [criteria, setCriteria] = useState({ minGpa: 84, minHours: 15 });
  const [honorList, setHonorList] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(''); // '' | 'generate' | 'publish' | 'unpublish'
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isPublished = status === 'PUBLISHED';

  const fetchHonorBoard = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const { data } = await api.get('/admin/honor-board');
      setSemester(data.semester || null);
      setStatus(data.status || 'NOT_CREATED');
      setCriteria(data.criteria || { minGpa: 84, minHours: 15 });
      setHonorList(Array.isArray(data.entries) ? data.entries : []);
    } catch (err) {
      setErrorMsg(
        getApiErrorMessage(err, 'تعذّر تحميل بيانات لوحة الشرف، حاول مرة أخرى.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHonorBoard();
  }, [fetchHonorBoard]);

  // فرز وإظهار الطلبة المستوفين للشروط من الباك إند
  const handleAutoFilter = async () => {
    if (isPublished || actionLoading) return;
    setActionLoading('generate');
    setFeedbackMsg('');
    setErrorMsg('');

    try {
      const { data } = await api.post('/admin/honor-board/generate');
      setFeedbackMsg(`⚡ ${data.message}`);
      await fetchHonorBoard();
      setSelectedMajor('الكل');
    } catch (err) {
      setErrorMsg(
        getApiErrorMessage(err, 'تعذّر فرز الطلبة، حاول مرة أخرى.')
      );
    } finally {
      setActionLoading('');
    }
  };

  // نشر لوحة الشرف
  const handlePublish = async () => {
    if (honorList.length === 0 || actionLoading) return;
    setActionLoading('publish');
    setFeedbackMsg('');
    setErrorMsg('');

    try {
      const { data } = await api.patch('/admin/honor-board/publish');
      setFeedbackMsg(`📢 ${data.message}`);
      await fetchHonorBoard();
    } catch (err) {
      setErrorMsg(
        getApiErrorMessage(err, 'تعذّر نشر لوحة الشرف.')
      );
    } finally {
      setActionLoading('');
    }
  };

  // إلغاء النشر
  const handleUnpublish = async () => {
    if (actionLoading) return;
    setActionLoading('unpublish');
    setFeedbackMsg('');
    setErrorMsg('');

    try {
      const { data } = await api.patch('/admin/honor-board/unpublish');
      setFeedbackMsg(`🔒 ${data.message}`);
      await fetchHonorBoard();
    } catch (err) {
      setErrorMsg(
        getApiErrorMessage(err, 'تعذّر إلغاء نشر لوحة الشرف.')
      );
    } finally {
      setActionLoading('');
    }
  };

  // طباعة الكشف الرسمي
  const handlePrintOfficialSheet = () => {
    window.print();
  };

  // التخصصات المتاحة ديناميكياً من بيانات الباك إند
  const availableMajors = useMemo(() => {
    return Array.from(new Set(honorList.map((st) => st.major).filter(Boolean)));
  }, [honorList]);

  const filteredList = useMemo(() => {
    if (selectedMajor === 'الكل') return honorList;
    return honorList.filter((st) => st.major === selectedMajor);
  }, [honorList, selectedMajor]);

  return (
    <div className="dashboard-layout" dir="rtl">
      <Sidebar userRole="admin" />

      <main className="main-content-area" dir="rtl">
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
            كشف لوحة الشرف الرسمي للطلبة المتفوقين{semester?.label ? ` - ${semester.label}` : ''}
          </h1>
          <p className="hb-print-criteria">
            الطلبة الحاصلون على معدل فصلي ({criteria.minGpa}%) فأعلى بعبء دراسي لا يقل عن ({criteria.minHours}) ساعة معتمدة
          </p>
        </div>

        <div className="admin-header-row">
          <div>
            <h1 className="admin-page-title">🏆 إنشاء وإدارة لوحة الشرف</h1>
            <p className="admin-page-subtitle">
              {semester?.label
                ? `فرز الطلبة المتفوقين أكاديمياً واعتماد القائمة لـ ${semester.label}`
                : 'فرز الطلبة المتفوقين أكاديمياً واعتماد القائمة لنشرها في بوابة الطلبة'}
            </p>
          </div>

          <div className="hb-admin-controls">
            <button
              type="button"
              className="hb-btn-print"
              onClick={handlePrintOfficialSheet}
              disabled={filteredList.length === 0 || isLoading}
            >
              🖨️ طباعة الكشف الرسمي
            </button>

            {!isPublished ? (
              <button
                type="button"
                className="hb-btn-publish"
                onClick={handlePublish}
                disabled={honorList.length === 0 || isLoading || Boolean(actionLoading)}
              >
                {actionLoading === 'publish' ? 'جاري النشر...' : '📢 نشر لوحة الشرف للطلاب'}
              </button>
            ) : (
              <button
                type="button"
                className="hb-btn-unpublish"
                onClick={handleUnpublish}
                disabled={isLoading || Boolean(actionLoading)}
              >
                {actionLoading === 'unpublish' ? 'جاري الإلغاء...' : '🔒 إلغاء النشر'}
              </button>
            )}
          </div>
        </div>

        <div className={`hb-status-banner ${isPublished ? 'published' : 'draft'}`}>
          <div>
            {status === 'PUBLISHED'
              ? `🟢 الحالة: منشورة حالياً للطلاب${semester?.label ? ` • ${semester.label}` : ''}`
              : status === 'DRAFT'
              ? `🟡 الحالة: مسودة غير منشورة (تقدر تنشرها أو تعيد الفرز)${semester?.label ? ` • ${semester.label}` : ''}`
              : `🟡 الحالة: لم يتم إنشاء لوحة الشرف بعد (اضغط على زر الفرز)${semester?.label ? ` • ${semester.label}` : ''}`}
          </div>
          <span>إجمالي الطلبة: {honorList.length}</span>
        </div>

        {feedbackMsg && <div className="hb-feedback-banner">{feedbackMsg}</div>}
        {errorMsg && (
          <div
            className="hb-feedback-banner"
            role="alert"
            style={{ background: '#fee2e2', color: '#b91c1c', borderColor: '#fecaca' }}
          >
            {errorMsg}
          </div>
        )}

        <div className="admin-card hb-toolbar-card">
          <div className="hb-toolbar-row">
            <div className="hb-toolbar-actions">
              <button
                type="button"
                className="hb-btn-auto"
                onClick={handleAutoFilter}
                disabled={isPublished || isLoading || Boolean(actionLoading)}
                title={isPublished ? 'ألغِ النشر قبل إعادة الفرز' : ''}
              >
                {actionLoading === 'generate'
                  ? 'جاري الفرز...'
                  : `⚡ فرز المستوفين للشروط (${criteria.minGpa}% فأعلى / ${criteria.minHours} ساعة)`}
              </button>
            </div>

            <select
              className="hb-major-select"
              value={selectedMajor}
              onChange={(e) => setSelectedMajor(e.target.value)}
              disabled={honorList.length === 0 || isLoading}
            >
              <option value="الكل">جميع تخصصات الكلية ({honorList.length})</option>
              {availableMajors.map((major) => (
                <option key={major} value={major}>
                  {major}
                </option>
              ))}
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
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan="6" className="hb-empty-row">
                      جاري تحميل لوحة الشرف...
                    </td>
                  </tr>
                ) : filteredList.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="hb-empty-row">
                      لا يوجد طلبة معروضون حالياً. اضغط على زر "فرز المستوفين للشروط" لإظهار القائمة.
                    </td>
                  </tr>
                ) : (
                  filteredList.map((student) => (
                    <tr key={student.universityId}>
                      <td className="hb-rank-cell">
                        {student.rank === 1
                          ? '🥇 1'
                          : student.rank === 2
                          ? '🥈 2'
                          : student.rank === 3
                          ? '🥉 3'
                          : student.rank}
                      </td>
                      <td className="hb-id-cell">{student.universityId}</td>
                      <td className="hb-name-cell">{student.name}</td>
                      <td>{student.major}</td>
                      <td>
                        <span className="hb-gpa-badge">
                          {Number(student.semesterGpa).toFixed(2)}
                        </span>
                      </td>
                      <td>{student.semesterHours}</td>
                    </tr>
                  ))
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