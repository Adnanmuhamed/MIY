// EXPO_PUBLIC_ variables are inlined at build time and must be read with static dot access.
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

if (!apiUrl) {
  throw new Error('EXPO_PUBLIC_API_URL is not set. Copy apps/mobile/.env.example to .env.');
}

export const env = {
  apiUrl,
} as const;
