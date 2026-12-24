import axios from 'axios';

const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(
  /\/+$/,
  ''
);

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true, // ضروري عشان المتصفح يبعث كوكي الجلسة (HttpOnly) مع كل طلب
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// توحيد رسائل الخطأ القادمة من الباك ومعالجة انتهاء الجلسة (401)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthRequest = requestUrl.startsWith('/auth/');

    if (
      status === 401 &&
      !isAuthRequest &&
      window.location.pathname !== '/login'
    ) {
      window.location.href = '/login';
    }

    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      'حدث خطأ أثناء الاتصال بالخادم.';

    const err = new Error(message);
    err.status = status;
    err.data = error.response?.data;
    return Promise.reject(err);
  }
);

export default api;