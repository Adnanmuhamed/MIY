import axios, { isAxiosError } from 'axios';
import type { ApiError } from '@miy/shared';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth-store';

export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 15_000,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // TODO: once the refresh endpoint exists, try a token refresh here before signing out.
    if (isAxiosError(error) && error.response?.status === 401) {
      await useAuthStore.getState().signOut();
    }
    return Promise.reject(error);
  },
);

/** Readable message from any API or network error. */
export function getErrorMessage(error: unknown): string {
  if (isAxiosError<ApiError>(error)) {
    if (error.response?.data?.error?.message) return error.response.data.error.message;
    if (!error.response) return 'No internet connection or the server is unreachable';
  }
  return 'Something went wrong';
}
