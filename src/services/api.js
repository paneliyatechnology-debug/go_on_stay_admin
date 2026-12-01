import axios from 'axios';

const getBaseApiUrl = () => {
  const envBaseUrl = import.meta.env.VITE_API_BASE_URL;
  if (envBaseUrl && typeof envBaseUrl === 'string' && envBaseUrl.trim() !== '') {
    return envBaseUrl.replace(/\/$/, '');
  }
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim() !== '') {
    const cleanUrl = envUrl.replace(/\/$/, '');
    return cleanUrl.endsWith('/api') ? cleanUrl : `${cleanUrl}/api`;
  }
  if (typeof window !== 'undefined' && window.location.hostname) {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://127.0.0.1:8000/api';
    }
    return `http://${host}:8000/api`;
  }
  return 'http://127.0.0.1:8000/api';
};

const API_BASE_URL = getBaseApiUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to attach Authorization header
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Lightweight TTL cache for static metadata endpoints
const staticTtlCache = new Map();
const CACHEABLE_ENDPOINTS = [
  '/hotels/cities/',
  '/coupons/',
  '/payments/settings/',
  '/platform-settings/',
  '/api/staff/departments/',
  '/api/staff/dashboard-metrics/',
  '/notifications/unread-count/'
];
const DEFAULT_TTL_MS = 25000; // 25 seconds

export const clearApiCache = (pattern) => {
  if (!pattern) {
    staticTtlCache.clear();
    return;
  }
  for (const key of staticTtlCache.keys()) {
    if (key.includes(pattern)) {
      staticTtlCache.delete(key);
    }
  }
};

// Interceptor to handle token refresh on 401, Server Offline, and cache invalidation on mutations
api.interceptors.response.use(
  (response) => {
    // Invalidate static metadata cache on successful state mutations
    const method = response.config?.method?.toLowerCase();
    if (['post', 'put', 'patch', 'delete'].includes(method)) {
      clearApiCache();
    }
    return response;
  },
  async (error) => {
    // Detect if Backend Server is completely OFF / Unreachable (Network Error / Connection Refused)
    const isNetworkError = !error.response && (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error'));
    if (isNetworkError) {
      const hasStoredToken = localStorage.getItem('accessToken') || localStorage.getItem('user');
      if (hasStoredToken) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        sessionStorage.clear();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('auth:server-disconnected'));
        }
      }
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const res = await axios.post(`${API_BASE_URL}/users/token/refresh/`, {
            refresh: refreshToken,
          });
          const newAccessToken = res.data.access;
          localStorage.setItem('accessToken', newAccessToken);
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        } catch (refreshErr) {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// In-flight GET request deduplication map
const inFlightGetRequests = new Map();
const originalGet = api.get.bind(api);

/**
 * Enhanced GET with in-flight deduplication and lightweight TTL caching
 */
api.get = function (url, config = {}) {
  if (config.signal?.aborted) {
    return Promise.reject(new axios.CanceledError('canceled'));
  }

  // Bypass deduplication when caller supplies an AbortSignal or explicit skipDedupe
  // so one caller's abort cannot cancel or poison another caller's request.
  if (config.skipDedupe || config.signal) {
    return originalGet(url, config);
  }

  const serializedParams = config.params ? JSON.stringify(config.params) : '';
  const requestKey = `${url}::${serializedParams}`;

  // Check TTL cache for static metadata endpoints
  const isCacheable = !config.skipCache && CACHEABLE_ENDPOINTS.some(ep => url.includes(ep));
  if (isCacheable) {
    const cached = staticTtlCache.get(requestKey);
    if (cached && (Date.now() - cached.timestamp < DEFAULT_TTL_MS)) {
      return Promise.resolve({ ...cached.response, data: JSON.parse(JSON.stringify(cached.response.data)) });
    }
  }

  if (inFlightGetRequests.has(requestKey)) {
    return inFlightGetRequests.get(requestKey);
  }

  const promise = originalGet(url, config)
    .then((res) => {
      if (isCacheable && res && res.status >= 200 && res.status < 300) {
        staticTtlCache.set(requestKey, {
          timestamp: Date.now(),
          response: res
        });
      }
      setTimeout(() => {
        inFlightGetRequests.delete(requestKey);
      }, 1200);
      return res;
    })
    .catch((err) => {
      // Never retain failed or canceled requests in the dedupe map
      inFlightGetRequests.delete(requestKey);
      throw err;
    });

  inFlightGetRequests.set(requestKey, promise);
  return promise;
};

export default api;

