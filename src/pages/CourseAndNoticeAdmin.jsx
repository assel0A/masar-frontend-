import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';
import './CourseAndNoticeAdmin.css';

const EMPTY_FORM = {
  title: '',
  location: '',
  body: '',
  isPinned: false,
  link: '',
  linkLabel: '',
};

function getApiErrorMessage(err, fallback) {
  return (
    err?.message ||
    err?.data?.message ||
    err?.response?.data?.message ||
    fallback
  );
}

function normalizeNotice(n) {
  return {
    id: n.id,
    title: n.title || '',
    location: n.location || '',
    body: n.body ?? n.description ?? '',
    isPinned: Boolean(n.isPinned),
    link: n.link || '',
    linkLabel: n.linkLabel ?? n.linkText ?? '',
    createdAt: n.createdAt || '',
    updatedAt: n.updatedAt || '',
  };
}

export default function CourseAndNoticeAdmin() {
  const [notices, setNotices] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchNotices = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const { data } = await api.get('/admin/announcements');
      const list = Array.isArray(data) ? data.map(normalizeNotice) : [];
      setNotices(list);
    } catch (err) {
      setErrorMsg(
        getApiErrorMessage(err, 'تعذّر تحميل الإعلانات، حاول مرة أخرى.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => {
      const next = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      };
      if (name === 'link' && !value.trim()) {
        next.linkLabel = '';
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const title = formData.title.trim();
    const body = formData.body.trim();
    if (!title || !body) {
      setErrorMsg('يرجى تعبئة الحقول الأساسية: عنوان الإعلان والتفاصيل.');
      return;
    }

    const cleanedLink = formData.link.trim();
    const cleanedLinkLabel = cleanedLink
      ? formData.linkLabel.trim() || 'فتح الرابط'
      : null;

    const payload = {
      title,
      location: formData.location.trim() || null,
      body,
      isPinned: Boolean(formData.isPinned),
      link: cleanedLink || null,
      linkLabel: cleanedLinkLabel,
    };

    setIsSubmitting(true);
    setFeedbackMsg('');
    setErrorMsg('');

    try {
      if (editingId) {
        // إذا كان الراوتر عندك يستخدم PUT بدلاً من PATCH غيّرها إلى api.put
        const { data } = await api.patch(`/admin/announcements/${editingId}`, payload);
        const updated = normalizeNotice(data);
        setNotices((prev) =>
          prev.map((n) => (n.id === editingId ? updated : n))
        );
        setEditingId(null);
        setFormData(EMPTY_FORM);
        setFeedbackMsg('تم تحديث الإعلان بنجاح.');
      } else {
        const { data } = await api.post('/admin/announcements', payload);
        const created = normalizeNotice(data);
        setNotices((prev) => [created, ...prev]);
        setFormData(EMPTY_FORM);
        setFeedbackMsg('تم نشر الإعلان بنجاح.');
      }
      await fetchNotices();
    } catch (err) {
      setErrorMsg(
        getApiErrorMessage(
          err,
          editingId ? 'تعذّر تحديث الإعلان.' : 'تعذّر نشر الإعلان.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (notice) => {
    setErrorMsg('');
    setFeedbackMsg('');
    setFormData({
      title: notice.title || '',
      location: notice.location || '',
      body: notice.body || '',
      isPinned: Boolean(notice.isPinned),
      link: notice.link || '',
      linkLabel: notice.linkLabel || '',
    });
    setEditingId(notice.id);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setErrorMsg('');
  };

  const handleDelete = async (id) => {
    if (deletingId) return;
    if (!window.confirm('هل أنت متأكد من حذف هذا الإعلان؟')) return;

    setDeletingId(id);
    setFeedbackMsg('');
    setErrorMsg('');

    try {
      const { data } = await api.delete(`/admin/announcements/${id}`);
      setNotices((prev) => prev.filter((n) => n.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setFormData(EMPTY_FORM);
      }
      setFeedbackMsg(data?.message || 'تم حذف الإعلان.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'تعذّر حذف الإعلان.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="dashboard-layout" dir="rtl">
      <Sidebar userRole="admin" />

      <main className="main-content-area" dir="rtl">
        <div className="admin-notices-container">
          <div className="page-header-admin">
            <h2>📢 لوحة إدارة الإعلانات والورشات الأكاديمية</h2>
            <p>
              إضافة وإدارة الإعلانات، الورشات، والتنبيهات الموجهة لطلبة الكلية في منصة مسار
            </p>
          </div>

          {feedbackMsg && (
            <div className="hb-feedback-banner" role="status">
              {feedbackMsg}
            </div>
          )}

          {errorMsg && (
            <div
              className="hb-feedback-banner"
              role="alert"
              style={{
                background: '#fef2f2',
                color: '#b91c1c',
                borderColor: '#fecaca',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <span>{errorMsg}</span>
              {notices.length === 0 && !isLoading && (
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={fetchNotices}
                >
                  إعادة المحاولة
                </button>
              )}
            </div>
          )}

          <div className="admin-notices-grid">
            {/* نموذج الإضافة / التعديل */}
            <div className="admin-card notice-form-card">
              <h3>{editingId ? '✏️ تعديل الإعلان' : '➕ إضافة إعلان / ورشة جديدة'}</h3>

              <form onSubmit={handleSubmit} className="notice-form">
                <div className="form-group">
                  <label htmlFor="notice-title">عنوان الإعلان / الورشة *</label>
                  <input
                    id="notice-title"
                    type="text"
                    name="title"
                    maxLength={150}
                    value={formData.title}
                    onChange={handleChange}
                    placeholder="مثال: ورشة الذكاء الاصطناعي وتطبيقاته"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="notice-location">المكان</label>
                  <input
                    id="notice-location"
                    type="text"
                    name="location"
                    value={formData.location}
                    onChange={handleChange}
                    placeholder="مثال: مدرج الكلية / مختبر 3"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="notice-body">تفاصيل الإعلان *</label>
                  <textarea
                    id="notice-body"
                    name="body"
                    rows="4"
                    value={formData.body}
                    onChange={handleChange}
                    placeholder="اكتب تفاصيل الإعلان وشروط المشاركة..."
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="notice-link">الرابط (إن وجد)</label>
                    <input
                      id="notice-link"
                      type="url"
                      name="link"
                      value={formData.link}
                      onChange={handleChange}
                      placeholder="https://example.com/register"
                      dir="ltr"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="notice-link-label">النص المكتوب على زر الرابط</label>
                    <input
                      id="notice-link-label"
                      type="text"
                      name="linkLabel"
                      value={formData.linkLabel}
                      onChange={handleChange}
                      placeholder="مثال: سجل الآن / فتح الرابط"
                      disabled={!formData.link.trim()}
                    />
                  </div>
                </div>

                <div className="form-checkbox-group">
                  <input
                    type="checkbox"
                    id="isPinned"
                    name="isPinned"
                    checked={formData.isPinned}
                    onChange={handleChange}
                  />
                  <label htmlFor="isPinned">
                    📌 تثبيت هذا الإعلان في أعلى صفحة الطلاب
                  </label>
                </div>

                <div className="form-actions">
                  <button
                    type="submit"
                    className="save-notice-btn"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? 'جاري الحفظ...'
                      : editingId
                      ? 'حفظ التعديلات'
                      : 'نشر الإعلان فوراً 🚀'}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      className="cancel-btn"
                      onClick={handleCancelEdit}
                      disabled={isSubmitting}
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* قائمة الإعلانات المنشورة */}
            <div className="admin-card notice-list-card">
              <h3>📋 الإعلانات المنشورة حالياً ({notices.length})</h3>

              {isLoading ? (
                <p className="notice-desc">جاري تحميل الإعلانات...</p>
              ) : notices.length === 0 ? (
                <p className="notice-desc">لا توجد إعلانات منشورة حالياً.</p>
              ) : (
                <div className="notices-admin-list">
                  {notices.map((n) => (
                    <div
                      key={n.id}
                      className={`admin-notice-item ${n.isPinned ? 'pinned-item' : ''}`}
                    >
                      <div className="item-header">
                        {n.isPinned && <span className="pin-badge">📌 مثبت</span>}
                        {n.createdAt && (
                          <span className="notice-date">{n.createdAt}</span>
                        )}
                      </div>

                      <h4>{n.title}</h4>
                      <p className="notice-desc">{n.body}</p>

                      {n.location && (
                        <div className="notice-location">📍 {n.location}</div>
                      )}

                      {n.link && (
                        <div className="notice-link-preview-wrap">
                          <a
                            href={n.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="notice-link-preview-btn"
                          >
                            🔗 {n.linkLabel || 'فتح الرابط'}
                          </a>
                        </div>
                      )}

                      <div className="item-actions">
                        <button
                          type="button"
                          className="edit-btn"
                          onClick={() => handleEdit(n)}
                          disabled={deletingId === n.id}
                        >
                          ✏️ تعديل
                        </button>
                        <button
                          type="button"
                          className="delete-btn"
                          onClick={() => handleDelete(n.id)}
                          disabled={deletingId === n.id}
                        >
                          {deletingId === n.id ? 'جاري الحذف...' : '🗑️ حذف'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}