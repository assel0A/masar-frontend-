import { useState } from 'react';
import './GenerateWizard.css';

// HH:MM من تاريخ ISO بتوقيت الجهاز
const clock = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—';

// الفرق بالدقائق بين تاريخ ووقت معيّن
const minutesBetween = (fromIso, toMs) =>
  fromIso ? Math.max(0, Math.round((toMs - new Date(fromIso).getTime()) / 60000)) : 0;

// بطاقة حالة إنشاء الجريدة بالـ AI (فوق جدول الشعب)
// كل البيانات جاية من useAiGeneration بصفحة الجريدة، والبطاقة بتعرض بس.
// التنسيق من CourseCatalogAdmin.css (admin-card، الأزرار، الجدول)، والإضافات بـ GenerateWizard.css
export default function AiGenerationCard({ ai, semesterLabel, publishLoading, onOpenWizard, onUnpublish }) {
  const [showAllNotOffered, setShowAllNotOffered] = useState(false);
  const { latest, run, loading, error, refresh, now } = ai;

  if (loading && !latest) {
    return (
      <section className="admin-card aic-card">
        <p className="aic-text">جاري قراءة حالة إنشاء الجريدة... ⏳</p>
      </section>
    );
  }

  if (error && !latest) {
    return (
      <section className="admin-card aic-card">
        <div className="cat-modal-error aic-row" role="alert">
          <span>⚠️ {error}</span>
          <button type="button" className="cat-reset-search-link" onClick={refresh}>
            إعادة المحاولة
          </button>
        </div>
      </section>
    );
  }

  const precheck = latest?.precheck;
  const isPublished = latest?.gazetteStatus === 'PUBLISHED';
  const label = semesterLabel || latest?.semester?.label || 'الفصل القادم';

  // ---------- 1) قيد الإنشاء ----------
  if (run?.status === 'RUNNING') {
    return (
      <section className="admin-card aic-card aic-running" aria-live="polite">
        <span className="aic-tag aic-tag-blue">⏳ قيد الإنشاء</span>
        <h3 className="aic-title">جاري إنشاء جريدة {label} بالـ AI...</h3>
        <div className="aic-progress" role="progressbar" aria-label="جاري إنشاء الجريدة">
          <span className="aic-progress-bar" />
        </div>
        <div className="aic-stats">
          <div className="aic-stat">
            <span>بلّش</span>
            <strong dir="ltr">{clock(run.startedAt)}</strong>
          </div>
          <div className="aic-stat">
            <span>صارله</span>
            <strong>{minutesBetween(run.startedAt, now)} دقيقة</strong>
          </div>
          <div className="aic-stat">
            <span>أقصى حد</span>
            <strong>{run.limits?.timeLimitMinutes ?? '—'} دقيقة</strong>
          </div>
        </div>
        <p className="aic-text">
          بتقدر تسكّر الصفحة أو تطلع من الموقع، والإنشاء بيكمّل على السيرفر. ارجع بأي وقت وبتلاقي النتيجة هون.
        </p>
        <div className="cat-status-banner draft aic-banner">🔒 الإضافة والتعديل والحذف والنشر مقفولين لحد ما يخلص.</div>
      </section>
    );
  }

  // ---------- 2) نجح ----------
  if (run?.status === 'SUCCEEDED') {
    const s = run.summary || {};
    const notOffered = Array.isArray(s.notOffered) ? s.notOffered : [];
    const visible = showAllNotOffered ? notOffered : notOffered.slice(0, 5);
    const duration = s.durationMinutes ?? minutesBetween(run.startedAt, new Date(run.finishedAt).getTime());

    return (
      <section className="admin-card aic-card aic-success">
        <div className="aic-row">
          <div className="aic-col">
            <span className="aic-tag aic-tag-green">✅ تم بنجاح</span>
            <h3 className="aic-title">تم إنشاء جريدة {label} بالـ AI</h3>
            <p className="aic-text">
              بلّش <span dir="ltr">{clock(run.startedAt)}</span> وخلص{' '}
              <span dir="ltr">{clock(run.finishedAt)}</span> ({duration} دقيقة)
              {run.startedBy?.name ? ` — بواسطة ${run.startedBy.name}` : ''}. الشعب انضافت كمسودة، والطلاب ما
              بيشوفوها قبل النشر.
            </p>
            <div className="aic-chips">
              <span className="section-badge">{s.sections ?? 0} شعبة من الـ AI</span>
              <span className="section-badge">{s.outsideSections ?? 0} شعب كليات ثانية (ما انلمست)</span>
              <span className="section-badge">{s.instructors ?? 0} دكتور</span>
              {notOffered.length > 0 && (
                <span className="section-badge aic-badge-warn">{notOffered.length} مادة ما انطرحت</span>
              )}
            </div>
          </div>
          <button
            type="button"
            className="btn-cat-cancel"
            onClick={() => onOpenWizard(1)}
            disabled={isPublished}
            title={isPublished ? 'ألغِ نشر الجريدة أول' : undefined}
          >
            🔁 إعادة الإنشاء
          </button>
        </div>

        {notOffered.length > 0 && (
          <div className="aic-notoffered">
            <h4 className="aic-subtitle">📋 مواد ما انطرحلها شعب، وليش</h4>
            <div className="table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>رمز المادة</th>
                    <th>المادة</th>
                    <th>طلاب طلبوها</th>
                    <th>السبب</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((c) => (
                    <tr key={c.code}>
                      <td>
                        <span className="code-tag">{c.code}</span>
                      </td>
                      <td>{c.name}</td>
                      <td>{c.students}</td>
                      <td>
                        <span className={`cat-ss-badge ${c.reason === 'عدد طلبة قليل' ? 'aic-reason-warn' : 'aic-reason'}`}>
                          {c.reason}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {notOffered.length > 5 && (
              <button type="button" className="cat-reset-search-link" onClick={() => setShowAllNotOffered((v) => !v)}>
                {showAllNotOffered ? 'عرض أقل' : `عرض الـ ${notOffered.length} كلها`}
              </button>
            )}
          </div>
        )}
      </section>
    );
  }

  // ---------- 3) فشل ----------
  if (run?.status === 'FAILED') {
    return (
      <section className="admin-card aic-card aic-failed">
        <span className="aic-tag aic-tag-red">❌ فشل الإنشاء</span>
        <h3 className="aic-title">ما زبط إنشاء الجريدة</h3>
        <p className="aic-text">
          بلّش <span dir="ltr">{clock(run.startedAt)}</span> ووقف <span dir="ltr">{clock(run.finishedAt)}</span>.
          الجريدة القديمة ما انلمست.
        </p>
        {run.error && <div className="cat-modal-error aic-error-text">{run.error}</div>}
        <div className="cat-publish-actions">
          <button type="button" className="btn-run-ai" onClick={() => onOpenWizard(1)} disabled={isPublished}>
            🔁 حاول مرة ثانية
          </button>
          <button type="button" className="btn-cat-cancel" onClick={() => onOpenWizard(3)} disabled={isPublished}>
            ⏱️ زيد الوقت
          </button>
        </div>
      </section>
    );
  }

  // ---------- 4) الجريدة منشورة (ما في تشغيل) ----------
  if (isPublished) {
    return (
      <section className="admin-card aic-card">
        <div className="aic-row">
          <div className="aic-col">
            <span className="aic-tag aic-tag-green">🟢 منشورة</span>
            <h3 className="aic-title">جريدة {label} منشورة للطلاب</h3>
            <p className="aic-text">
              الإنشاء من جديد بيمسح شعب الكلية، وممكن طلاب بلّشوا مسوداتهم. ألغِ النشر أول إذا بدك تعيد الإنشاء.
            </p>
          </div>
          <div className="cat-publish-actions">
            <button type="button" className="btn-unpublish-catalog" onClick={onUnpublish} disabled={publishLoading}>
              {publishLoading ? 'جاري الإلغاء... ⏳' : '🔒 إلغاء النشر'}
            </button>
            <button type="button" className="btn-run-ai" disabled>
              🤖 إنشاء الجريدة
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ---------- 5) جاهز (ما في تشغيل) ----------
  const issues = Array.isArray(precheck?.issues) ? precheck.issues : [];
  return (
    <section className="admin-card aic-card">
      <div className="aic-row">
        <div className="aic-col">
          <span className="aic-tag">🤖 جاهز للإنشاء</span>
          <h3 className="aic-title">إنشاء جريدة {label} بالـ AI</h3>
          <ul className="aic-checks">
            <li className="ok">الجريدة مش منشورة</li>
            <li className={issues.length === 0 ? 'ok' : 'bad'}>
              {precheck?.offeredCourses ?? 0} مادة مطروحة
              {issues.length === 0 ? '، وكلها إلها دكتور يقدر يدرّسها' : `، و${issues.length} منها ما إلها دكتور`}
            </li>
            <li className={(precheck?.activeInstructors ?? 0) > 0 ? 'ok' : 'bad'}>
              {precheck?.activeInstructors ?? 0} دكتور فعّال ومتاح
            </li>
          </ul>
          <span className="card-subtitle">
            الشعب الحالية لمواد الكلية رح تنمسح وتنحط مكانها شعب الـ AI. شعب الكليات الثانية بتضل.
          </span>
        </div>
        <button type="button" className="btn-run-ai" onClick={() => onOpenWizard(1)}>
          🤖 تجهيز وإنشاء الجريدة
        </button>
      </div>
    </section>
  );
}
