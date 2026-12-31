import i18n from '@/i18n';
import { env } from '@/config/env';

/** What the server checks. It never trusts a name or email the app reads by itself. */
export interface Proof {
  idToken: string;
}

export class SignUpError extends Error {}

/** Null when they closed Google's window. */
export async function googleProof(): Promise<Proof | null> {
  if (!env.googleWebClientId) throw new SignUpError(i18n.t('signUp.googleSoon'));
  // Loaded only now: Expo Go and the browser do not have it, and would stop at the import.
  const google = await import('@react-native-google-signin/google-signin').catch(() => null);
  if (!google) throw new SignUpError(i18n.t('signUp.needsBuild'));
  try {
    google.GoogleSignin.configure({
      webClientId: env.googleWebClientId,
      iosClientId: env.googleIosClientId,
    });
    await google.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const answer = await google.GoogleSignin.signIn();
    if (answer.type !== 'success') return null;
    if (!answer.data.idToken) throw new Error('No token');
    return { idToken: answer.data.idToken };
  } catch {
    throw new SignUpError(i18n.t('signUp.failed'));
  }
}
