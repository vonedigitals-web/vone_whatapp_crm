import { create } from 'zustand';
import { tenantWebApi } from '@/shared/utils/api';
import type { TenantUser } from '../types';

interface TenantAuthState {
  user: TenantUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  loadSession: () => void;
  setAuth: (user: TenantUser, token: string) => void;
  fetchProfile: () => Promise<void>;
}

export const useTenantAuth = create<TenantAuthState>((set, get) => ({
  user: null,
  isAuthenticated: Boolean(localStorage.getItem('token')),
  isLoading: false,

  loadSession: () => {
    const token = localStorage.getItem('token');
    const isAuth = Boolean(token);
    set({ isAuthenticated: isAuth });
    if (isAuth && !get().user) {
      get().fetchProfile();
    }
  },

  fetchProfile: async () => {
    if (!localStorage.getItem('token')) return;
    try {
      const res = await tenantWebApi.get('/me');
      set({ user: res.data, isAuthenticated: true });
    } catch (err: any) {
      if (err.response?.status === 401) {
        localStorage.removeItem('token');
        set({ user: null, isAuthenticated: false });
      }
    }
  },

  login: async (email: string, password: string) => {
    set({ isLoading: true });
    try {
      const { data } = await tenantWebApi.post('/login', { email, password });
      const token = data.token || data.data?.token;
      const user = data.user || data.data?.user;
      if (token) {
        localStorage.setItem('token', token);
      }
      set({ user, isAuthenticated: true, isLoading: false });
    } catch (e) {
      set({ isLoading: false });
      throw e;
    }
  },

  logout: async () => {
    try {
      await tenantWebApi.post('/logout', {}, { timeout: 2000 }).catch(() => {});
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('tenant_is_paid');
      localStorage.removeItem('tenant_plan_slug');
      sessionStorage.clear();
      set({ user: null, isAuthenticated: false, isLoading: false });
      window.location.href = '/login';
    }
  },

  setAuth: (newUser: TenantUser, token: string) => {
    localStorage.setItem('token', token);
    set({ user: newUser, isAuthenticated: true });
  },
}));

// Initialize profile fetch on startup if token exists
if (typeof window !== 'undefined' && localStorage.getItem('token')) {
  useTenantAuth.getState().fetchProfile();
}