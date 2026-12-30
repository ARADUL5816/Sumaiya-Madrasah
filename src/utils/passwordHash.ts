import type { HashedCredentialsMap, HashedRoleCredential, UserRole } from '../types';

export const DEFAULT_PBKDF2_ITERATIONS = 100_000;
const HEX_RE = /^[0-9a-f]+$/;
const ROLES: UserRole[] = ['admin', 'accountant', 'teacher'];

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const aa = a.toLowerCase();
  const bb = b.toLowerCase();
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i += 1) {
    diff |= aa.charCodeAt(i) ^ bb.charCodeAt(i);
  }
  return diff === 0;
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WEB_CRYPTO_UNAVAILABLE');
  }
  return subtle;
}

export function generateSaltHex(byteLength = 16): string {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error('WEB_CRYPTO_UNAVAILABLE');
  }
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPassword(
  password: string,
  saltHex: string,
  iterations = DEFAULT_PBKDF2_ITERATIONS,
): Promise<string> {
  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBytes = hexToBytes(saltHex);
  const saltBuffer = saltBytes.buffer.slice(
    saltBytes.byteOffset,
    saltBytes.byteOffset + saltBytes.byteLength,
  ) as ArrayBuffer;
  const bits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function createHashedCredential(
  username: string,
  password: string,
): Promise<HashedRoleCredential> {
  const cleanUser = username.trim().slice(0, 80);
  const salt = generateSaltHex(16);
  const hash = await hashPassword(password, salt, DEFAULT_PBKDF2_ITERATIONS);
  return {
    username: cleanUser,
    salt,
    hash,
    iterations: DEFAULT_PBKDF2_ITERATIONS,
    updatedAt: new Date().toISOString().slice(0, 40),
  };
}

export async function verifyPassword(
  password: string,
  cred: HashedRoleCredential,
): Promise<boolean> {
  if (!cred || !HEX_RE.test(cred.salt) || !HEX_RE.test(cred.hash)) {
    return false;
  }
  const derived = await hashPassword(password, cred.salt, cred.iterations);
  return timingSafeEqualHex(derived, cred.hash);
}

export function normalizeHashedRoleCredential(raw: unknown): HashedRoleCredential | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if ('password' in obj) return null;

  const username = typeof obj.username === 'string' ? obj.username.trim() : '';
  const salt = typeof obj.salt === 'string' ? obj.salt.trim().toLowerCase() : '';
  const hash = typeof obj.hash === 'string' ? obj.hash.trim().toLowerCase() : '';
  const iterations = obj.iterations;
  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt.trim() : '';

  if (username.length < 1 || username.length > 80) return null;
  if (salt.length < 16 || salt.length > 64 || !HEX_RE.test(salt)) return null;
  if (hash.length < 64 || hash.length > 128 || !HEX_RE.test(hash)) return null;
  if (
    typeof iterations !== 'number' ||
    !Number.isInteger(iterations) ||
    iterations < 1000 ||
    iterations > 500_000
  ) {
    return null;
  }
  if (updatedAt.length > 40) return null;

  return {
    username,
    salt,
    hash,
    iterations,
    updatedAt: updatedAt || new Date().toISOString().slice(0, 40),
  };
}

export function normalizeHashedCredentials(raw: unknown): Partial<HashedCredentialsMap> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if ('password' in obj) return null;

  const out: Partial<HashedCredentialsMap> = {};
  let count = 0;
  for (const role of ROLES) {
    if (obj[role] !== undefined) {
      const normalized = normalizeHashedRoleCredential(obj[role]);
      if (!normalized) return null;
      out[role] = normalized;
      count += 1;
    }
  }
  return count > 0 ? out : null;
}

export function isFullHashedCredentialsMap(
  value: Partial<HashedCredentialsMap> | null | undefined,
): value is HashedCredentialsMap {
  return Boolean(value?.admin && value?.accountant && value?.teacher);
}
