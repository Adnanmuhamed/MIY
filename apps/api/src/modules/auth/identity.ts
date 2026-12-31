import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { env } from '../../config/env';
import { HttpError } from '../../lib/http-error';
import { logger } from '../../lib/logger';

/** Who someone has proven to be. */
export interface Identity {
  googleId?: string;
  /** Only an address or number that is proven to be theirs. */
  email?: string | null;
  phone?: string;
  name?: string | null;
  /** Replaces the password of the account. */
  passwordHash?: string;
}

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export async function googleIdentity(
  idToken: string,
  keys: JWTVerifyGetKey = googleKeys,
): Promise<Identity> {
  if (!env.GOOGLE_CLIENT_IDS.length)
    throw new HttpError(503, 'GOOGLE_NOT_READY', "Google sign-in isn't available right now");
  try {
    const { payload } = await jwtVerify(idToken, keys, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: env.GOOGLE_CLIENT_IDS,
      algorithms: ['RS256'],
      requiredClaims: ['sub', 'exp'],
    });
    const proven = payload.email_verified === true && typeof payload.email === 'string';
    return {
      googleId: payload.sub!,
      email: proven ? (payload.email as string).toLowerCase() : null,
      name: typeof payload.name === 'string' ? payload.name.slice(0, 80) : null,
    };
  } catch (error) {
    logger.warn({ reason: error instanceof Error ? error.message : 'unknown' }, 'Sign-in refused');
    // Not 401: the app would take that to mean its home is gone.
    throw new HttpError(400, 'SIGN_UP_REFUSED', "That didn't work. Try again.");
  }
}
