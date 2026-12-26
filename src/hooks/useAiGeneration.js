import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api/client';

// كل قديش نسأل السيرفر عن حالة التوليد وهو شغّال
const POLL_MS = 30000;

// حالة توليد الجريدة بالـ AI: GET /admin/gazette/generate/latest
// - بيجيب الحالة أول ما تفتح الصفحة
// - إذا التشغيل RUNNING بيعيد السؤال كل 30 ثانية لحد ما يخلص
// - لما يتحوّل من RUNNING لـ SUCCEEDED أو FAILED بيستدعي onFinished(run)
export function useAiGeneration({ onFinished } = {}) {
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const prevStatusRef = useRef(null);
  const onFinishedRef = useRef(onFinished);

  // نخلي آخر نسخة من onFinished بالـ ref، عشان refresh ما يتغيّر مع كل رسم
  useEffect(() => {
    onFinishedRef.current = onFinished;
  });

  const refresh = useCallback(async () => {
    try {
      const res = await api.get('/admin/gazette/generate/latest');
      const status = res.data?.run?.status ?? null;
      setLatest(res.data);
      setError('');
      setNow(Date.now());
      if (prevStatusRef.current === 'RUNNING' && status && status !== 'RUNNING') {
        onFinishedRef.current?.(res.data.run);
      }
      prevStatusRef.current = status;
    } catch (err) {
      setError(err.message || 'تعذّر قراءة حالة إنشاء الجريدة.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const run = latest?.run ?? null;
  const isRunning = run?.status === 'RUNNING';

  // وهو شغّال: نسأل كل 30 ثانية
  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [isRunning, refresh]);

  return { latest, run, isRunning, loading, error, refresh, now };
}
