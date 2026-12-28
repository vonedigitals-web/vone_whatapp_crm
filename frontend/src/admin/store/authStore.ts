import { create } from 'zustand';
import { adminApi } from '@/shared/utils/api';
import type { AdminSession } from '../types';

interface AdminAuthState {
  admin: AdminSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  loadSession: () => void;
}

export const useAdminAuth = create<AdminAuthState>((set, get) => ({
  admin: null,
  isAuthenticated: Boolean(localStorage.getItem('admin_token')),
  isLoading: false,

  loadSession: () => {
    set({ isAuthenticated: Boolean(localStorage.getItem('admin_token')) });
  },

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const { data } = await adminApi.post('/login', { email, password });
      localStorage.setItem('admin_token', data.token);
      set({ admin: data.admin, isAuthenticated: true, isLoading: false });
    } catch (e) {
      set({ isLoading: false });
      throw e;
    }
  },

  logout: async () => {
    try {
      await adminApi.post('/logout');
    } finally {
      localStorage.removeItem('admin_token');
      set({ admin: null, isAuthenticated: false });
    }
  },
}));