// Password hashing with scrypt (built into Node). Only the hash is stored, never the password.
import { scrypt as scryptCb, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, o: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const N = 16384, R = 8, P = 1, LEN = 64;
const opts = (n: number, r: number, p: number) => ({ N: n, r, p, maxmem: 64 * 1024 * 1024 });

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize('NFKC'), salt, LEN, opts(N, R, P));
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

// A fixed hash used when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(LEN).toString('base64');

export async function checkPassword(password: string, stored: string | null): Promise<boolean> {
  const [alg, n, r, p, salt, hash] = (stored ?? DUMMY).split('$');
  if (alg !== 'scrypt' || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const key = await scrypt(password.normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length, opts(+n, +r, +p));
  return stored !== null && timingSafeEqual(key, expected);
}

// Very common passwords are refused. Length is the main rule (8+ characters).
const COMMON = new Set(['password', 'password1', '12345678', '123456789', '1234567890', 'qwerty123', 'iloveyou', '11111111', '00000000', 'abcd1234', 'password@123', 'india@123']);
export const isCommonPassword = (p: string) => COMMON.has(p.toLowerCase());
