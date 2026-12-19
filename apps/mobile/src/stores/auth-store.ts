import { create } from 'zustand';
import type { AuthTokens } from '@miy/shared';
import { secureStorage, StorageKeys } from '@/lib/secure-storage';

type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

interface AuthState {
  status: AuthStatus;
  accessToken: string | null;
  refreshToken: string | null;
  /** Load saved tokens on app start. */
  hydrate: () => Promise<void>;
  signIn: (tokens: AuthTokens) => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  accessToken: null,
  refreshToken: null,

  hydrate: async () => {
    const [accessToken, refreshToken] = await Promise.all([
      secureStorage.get(StorageKeys.accessToken),
      secureStorage.get(StorageKeys.refreshToken),
    ]);
    set({ accessToken, refreshToken, status: accessToken ? 'signedIn' : 'signedOut' });
  },

  signIn: async ({ accessToken, refreshToken }) => {
    await Promise.all([
      secureStorage.set(StorageKeys.accessToken, accessToken),
      secureStorage.set(StorageKeys.refreshToken, refreshToken),
    ]);
    set({ accessToken, refreshToken, status: 'signedIn' });
  },

  signOut: async () => {
    await Promise.all([
      secureStorage.remove(StorageKeys.accessToken),
      secureStorage.remove(StorageKeys.refreshToken),
    ]);
    set({ accessToken: null, refreshToken: null, status: 'signedOut' });
  },
}));
