import { randomBytes, randomUUID } from 'node:crypto';

export const createId = () => randomUUID();

const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function createGroupCode(): string {
  const bytes = randomBytes(4);
  return Array.from(bytes, (byte) => codeAlphabet[byte % codeAlphabet.length]).join('');
}

export const nowIso = () => new Date().toISOString();
