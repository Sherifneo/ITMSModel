// Pure auth primitives — no DB, unit-testable.
import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const PARAMS = { N: 16384, r: 8, p: 1, keylen: 64 };

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scryptAsync(password, salt, PARAMS.keylen, PARAMS);
  return `${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt}$${key.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  if (!stored) return false;
  const [N, r, p, salt, hex] = stored.split('$');
  const key = await scryptAsync(password, salt, Buffer.from(hex, 'hex').length,
    { N: Number(N), r: Number(r), p: Number(p) });
  const expected = Buffer.from(hex, 'hex');
  return key.length === expected.length && timingSafeEqual(key, expected);
}

export function newToken() {
  return randomBytes(32).toString('hex');
}

export function hashToken(token, pepper) {
  return createHash('sha256').update(token + pepper).digest('hex');
}
