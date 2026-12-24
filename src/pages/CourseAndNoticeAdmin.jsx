import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import './CourseAndNoticeAdmin.css';

const INITIAL_NOTICES = [
  {
    id: 1,
    title: 'ورشة عمل: بناء تطبيقات الويب باستخدام React & Tailwind CSS',
    location: 'مختبر 3 - كلية تكنولوجيا المعلومات',
    description: 'ورشة عمل مكثفة مخصصة لطلاب تكنولوجيا المعلومات لبناء واجهات مستخدم حديثة وتطبيقات تفاعلية.',
    isPinned: true,
    link: 'https://ahu.edu.jo/workshops/react',
    linkText: 'التسجيل في الورشة',
  },
  {
    id: 2,
    title: 'تنبيه هام: بدء فترة السحب والإضافة للفصل الدراسي الحالي',
    location: 'موقع التسجيل الإلكتروني',
    description: 'يرجى من جميع الطلبة الالتزام بالمواعيد المحددة في التقويم الأكاديمي لعمليات السحب والإضافة.',
    isPinned: false,
    link: '',
    linkText: '',
  },
];

const EMPTY_FORM = {
  title: '',
  location: '',
  description: '',
  isPinned: false,
  link: '',
  linkText: '',
};

export default function CourseAndNoticeAdmin() {
  const [notices, setNotices] = useState(() => {
    try {
      const saved = localStorage.getItem('masar_notices');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // تجاهل أي خطأ في قراءة التخزين المحلي
    }
    return INITIAL_NOTICES;
  });

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

  const syncNoticesToStorage = (updatedList) => {
    try {
      localStorage.setItem('masar_notices', JSON.stringify(updatedList));
    } catch {
      // تجاهل أي خطأ في الكتابة للتخزين المحلي
    }
  };

  // التعامل مع مدخلات النموذج
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  // حفظ أو تحديث الإعلان
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.description.trim()) {
      alert('يرجى تعبئة الحقول الأساسية: عنوان الإعلان والتفاصيل.');
      return;
    }

    const cleanedLink = formData.link.trim();
    const cleanedLinkText = cleanedLink
      ? formData.linkText.trim() || 'فتح الرابط'
      : '';

    const normalizedNotice = {
      title: formData.title.trim(),
      location: formData.location.trim(),
      description: formData.description.trim(),
      isPinned: formData.isPinned,
      link: cleanedLink,
      linkText: cleanedLinkText,
    };

    let updatedNotices;
    if (editingId) {
      updatedNotices = notices.map((n) =>
        n.id === editingId ? { ...normalizedNotice, id: editingId } : n
      );
      setEditingId(null);
    } else {
      const newNotice = {
        ...normalizedNotice,
        id: Date.now(),
      };
      updatedNotices = [newNotice, ...notices];
    }

    setNotices(updatedNotices);
    syncNoticesToStorage(updatedNotices);
    setFormData(EMPTY_FORM);
  };

  // تعديل إعلان
  const handleEdit = (notice) => {
    setFormData({
      title: notice.title || '',
      location: notice.location || '',
      description: notice.description || '',
      isPinned: Boolean(notice.isPinned),
      link: notice.link || '',
      linkText: notice.linkText || '',
    });
    setEditingId(notice.id);
  };

  // حذف إعلان
  const handleDelete = (id) => {
    if (window.confirm('هل أنت متأكد من حذف هذا الإعلان؟')) {
      const updatedNotices = notices.filter((n) => n.id !== id);
      setNotices(updatedNotices);
      syncNoticesToStorage(updatedNotices);
      if (editingId === id) {
        setEditingId(null);
        setFormData(EMPTY_FORM);
      }
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="admin" />

      <main className="main-content-area">
        <div className="admin-notices-container">

          <div className="page-header-admin">
            <h2>📢 لوحة إدارة الإعلانات والورشات الأكاديمية</h2>
            <p>إضافة وإدارة الإعلانات، الورشات، والتنبيهات الموجهة لطلبة الكلية في منصة مسار</p>
          </div>

          <div className="admin-notices-grid">

            {/* نموذج الإضافة / التعديل */}
            <div className="admin-card notice-form-card">
              <h3>{editingId ? '✏️ تعديل الإعلان' : '➕ إضافة إعلان / ورشة جديدة'}</h3>

              <form onSubmit={handleSubmit} className="notice-form">
                <div className="form-group">
                  <label>عنوان الإعلان / الورشة *</label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    placeholder="مثال: ورشة الذكاء الاصطناعي وتطبيقاته"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>المكان</label>
                  <input
                    type="text"
                    name="location"
                    value={formData.location}
                    onChange={handleChange}
                    placeholder="مثال: مدرج الكلية / مختبر 3"
                  />
                </div>

                <div className="form-group">
                  <label>تفاصيل الإعلان *</label>
                  <textarea
                    name="description"
                    rows="4"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="اكتب تفاصيل الإعلان وشروط المشاركة..."
                    required
                  ></textarea>
                </div>

                {/* حقل الرابط + النص المكتوب على زر الرابط */}
                <div className="form-row">
                  <div className="form-group">
                    <label>الرابط (إن وجد)</label>
                    <input
                      type="url"
                      name="link"
                      value={formData.link}
                      onChange={handleChange}
                      placeholder="https://example.com/register"
                      dir="ltr"
                    />
                  </div>

                  <div className="form-group">
                    <label>النص المكتوب على زر الرابط</label>
                    <input
                      type="text"
                      name="linkText"
                      value={formData.linkText}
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
                  <label htmlFor="isPinned">📌 تثبيت هذا الإعلان في أعلى صفحة الطلاب</label>
                </div>

                <div className="form-actions">
                  <button type="submit" className="save-notice-btn">
                    {editingId ? 'حفظ التعديلات' : 'نشر الإعلان فوراً 🚀'}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      className="cancel-btn"
                      onClick={() => {
                        setEditingId(null);
                        setFormData(EMPTY_FORM);
                      }}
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

              <div className="notices-admin-list">
                {notices.map((n) => (
                  <div key={n.id} className={`admin-notice-item ${n.isPinned ? 'pinned-item' : ''}`}>
                    {n.isPinned && (
                      <div className="item-header">
                        <span className="pin-badge">📌 مثبت</span>
                      </div>
                    )}

                    <h4>{n.title}</h4>
                    <p className="notice-desc">{n.description}</p>

                    {n.location && <div className="notice-location">📍 {n.location}</div>}

                    {n.link && (
                      <div className="notice-link-preview-wrap">
                        <a
                          href={n.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="notice-link-preview-btn"
                        >
                          🔗 {n.linkText || 'فتح الرابط'}
                        </a>
                      </div>
                    )}

                    <div className="item-actions">
                      <button className="edit-btn" onClick={() => handleEdit(n)}>✏️ تعديل</button>
                      <button className="delete-btn" onClick={() => handleDelete(n.id)}>🗑️ حذف</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      </main>
    </div>
  );
}