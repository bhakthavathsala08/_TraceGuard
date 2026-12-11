import { apiRequest } from './api';
import type { NotificationItem, User, UserRole } from '../types';

export const authService = {
  login: (email: string, password: string) =>
    apiRequest<{ access_token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: { name: string; email: string; password: string; role: UserRole; institution?: string }) =>
    apiRequest<{ access_token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getMe: () => apiRequest<{ user: User }>('/api/auth/me'),

  updateProfile: (name: string, institution: string) =>
    apiRequest<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name, institution }),
    }),

  getNotifications: () => apiRequest<{ notifications: NotificationItem[] }>('/api/auth/notifications'),

  markNotificationRead: (id: number) =>
    apiRequest<{ ok: boolean }>(`/api/auth/notifications/${id}/read`, { method: 'POST' }),
};
