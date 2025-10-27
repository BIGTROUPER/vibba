import * as crypto from 'crypto';

export function generateId(): string {
  return crypto.randomBytes(16).toString('base64url');
}
