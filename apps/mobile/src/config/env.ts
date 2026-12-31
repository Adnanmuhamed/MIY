import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { devApiUrl } from './dev-api-url';

// EXPO_PUBLIC_ variables are inlined at build time and must be read with static dot access.
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

if (!apiUrl) {
  throw new Error('EXPO_PUBLIC_API_URL is not set. Copy apps/mobile/.env.example to .env.');
}

export const env = {
  apiUrl:
    __DEV__ && Platform.OS !== 'web' ? devApiUrl(apiUrl, Constants.expoConfig?.hostUri) : apiUrl,
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
} as const;
