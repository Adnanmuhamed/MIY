import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const SIZE = 64;
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password.normalize('NFKC'),
      salt,
      SIZE,
      { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('base64url');
  return `${salt}.${(await derive(password, salt)).toString('base64url')}`;
}
/** Takes as long without an account, so the time does not tell who has one. */
export async function checkPassword(password: string, hash: string | null | undefined) {
  const [salt = '', key = ''] = (hash ?? '.').split('.');
  const given = await derive(password, salt || 'nobody');
  const real = Buffer.from(key, 'base64url');
  return real.length === SIZE && timingSafeEqual(given, real);
}
