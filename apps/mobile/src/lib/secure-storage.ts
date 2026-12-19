import * as SecureStore from 'expo-secure-store';

/** Encrypted on-device storage (Keychain / Keystore). Use for tokens, not for large data. */
export const secureStorage = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};

export const StorageKeys = {
  accessToken: 'miy.accessToken',
  refreshToken: 'miy.refreshToken',
} as const;
