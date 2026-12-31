import axios, { isAxiosError } from 'axios';
import type { ApiError } from '@miy/shared';
import { env } from '@/config/env';
import i18n from '@/i18n';
import { useHome } from '@/stores/home-store';

export const api = axios.create({
  baseURL: `${env.apiUrl}/v1`,
  timeout: 20_000,
});

/** Planning asks AI, which can take a while. */
export const SLOW = { timeout: 150_000 };

api.interceptors.request.use(async (config) => {
  config.headers.Authorization = `Bearer ${await useHome.getState().start()}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // The home no longer exists on the server, so the app starts from the beginning.
    if (isAxiosError(error) && error.response?.status === 401) await useHome.getState().forget();
    return Promise.reject(error);
  },
);

export const errorCode = (error: unknown) =>
  isAxiosError<ApiError>(error) ? (error.response?.data?.error?.code ?? null) : null;
export const errorDetails = (error: unknown) =>
  isAxiosError<ApiError>(error) ? error.response?.data?.error?.details : undefined;

/** Readable message from any API or network error. */
export function getErrorMessage(error: unknown): string {
  if (isAxiosError<ApiError>(error)) {
    if (error.response?.data?.error?.message) return error.response.data.error.message;
    if (error.code === 'ECONNABORTED') return i18n.t('common.slow');
    if (!error.response) return i18n.t('common.offline');
  }
  return i18n.t('common.wrong');
}
