import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// بالبيانات الوهمية (VITE_USE_MOCKS=true) بنشغّل MSW قبل ما يرسم الموقع،
// عشان أول طلب (auth/me) يروح عليه. بدونها الموقع بيكلّم الباك الحقيقي،
// وملفات mocks ما بتدخل أصلاً بنسخة الـ build.
async function enableMocks() {
  if (import.meta.env.VITE_USE_MOCKS !== 'true') return
  const { worker } = await import('./mocks/browser')
  await worker.start({ onUnhandledRequest: 'bypass' })
  console.info('[mocks] شغّالة: الطلبات بترد عليها بيانات وهمية، والباك مش مستخدم')
}

enableMocks().then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
