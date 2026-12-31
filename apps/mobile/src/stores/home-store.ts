import type { SessionResult } from '@miy/shared';
import axios from 'axios';
import { create } from 'zustand';
import { env } from '@/config/env';
import { secureStorage, StorageKeys } from '@/lib/secure-storage';

interface HomeState {
  ready: boolean;
  token: string | null;
  hydrate: () => Promise<void>;
  /** The first request makes an anonymous home and keeps its token. Signing up keeps the same token. */
  start: () => Promise<string>;
  forget: () => Promise<void>;
}
let starting: Promise<string> | null = null;

export const useHome = create<HomeState>((set, get) => ({
  ready: false,
  token: null,
  hydrate: async () => {
    const token = await secureStorage.get(StorageKeys.homeToken).catch(() => null);
    set({ token, ready: true });
  },
  start: () => {
    const { token } = get();
    if (token) return Promise.resolve(token);
    starting ??= axios
      .post<SessionResult>(`${env.apiUrl}/v1/session`, undefined, { timeout: 15_000 })
      .then(async ({ data }) => {
        await secureStorage.set(StorageKeys.homeToken, data.token);
        set({ token: data.token });
        return data.token;
      })
      .finally(() => {
        starting = null;
      });
    return starting;
  },
  forget: async () => {
    await secureStorage.remove(StorageKeys.homeToken);
    set({ token: null });
  },
}));
