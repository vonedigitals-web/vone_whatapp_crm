import axios, { AxiosInstance } from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE || '';

export function createApiClient(baseURL: string, tokenKey = 'token', loginPath = '/login'): AxiosInstance {
  const client = axios.create({
    baseURL: API_BASE + baseURL,
    headers: { Accept: 'application/json' },
  });

  client.interceptors.request.use((config) => {
    const token = localStorage.getItem(tokenKey);
    if (token) {
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data instanceof FormData) {
      if (config.headers) {
        delete config.headers['Content-Type'];
        delete config.headers['content-type'];
        if (typeof (config.headers as any).delete === 'function') {
          (config.headers as any).delete('Content-Type');
          (config.headers as any).delete('content-type');
        }
      }
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        localStorage.removeItem(tokenKey);
        window.location.href = loginPath;
      }
      return Promise.reject(error);
    }
  );

  return client;
}

export const adminApi = createApiClient('/api/admin', 'admin_token', '/admin/login');

export const tenantApi = createApiClient('/api/tenant', 'token', '/login');

export const tenantWebApi = createApiClient('/api', 'token', '/login');