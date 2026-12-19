import { jwtVerify, SignJWT } from 'jose';
import { env } from '../config/env';

const accessSecret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const refreshSecret = new TextEncoder().encode(env.JWT_REFRESH_SECRET);
const ISSUER = 'miy-api';

type TokenType = 'access' | 'refresh';

export interface TokenPayload {
  userId: string;
  type: TokenType;
}

function sign(userId: string, type: TokenType) {
  return new SignJWT({ type })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(type === 'access' ? env.JWT_ACCESS_TTL : env.JWT_REFRESH_TTL)
    .sign(type === 'access' ? accessSecret : refreshSecret);
}

async function verify(token: string, type: TokenType): Promise<TokenPayload> {
  const { payload } = await jwtVerify(token, type === 'access' ? accessSecret : refreshSecret, {
    issuer: ISSUER,
    algorithms: ['HS256'],
  });
  if (payload.type !== type || !payload.sub) {
    throw new Error('Invalid token type');
  }
  return { userId: payload.sub, type };
}

export const signAccessToken = (userId: string) => sign(userId, 'access');
export const signRefreshToken = (userId: string) => sign(userId, 'refresh');
export const verifyAccessToken = (token: string) => verify(token, 'access');
export const verifyRefreshToken = (token: string) => verify(token, 'refresh');
