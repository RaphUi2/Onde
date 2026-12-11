/**
 * Validation & sanitization synchronized with firebase-blueprint.json
 */
export const SCHEMA_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  USERNAME_MIN: 2,
  USERNAME_MAX: 32,
  USERNAME_PATTERN: /^[a-zA-Z0-9_.-]+$/,
  DISPLAY_NAME_MAX: 48,
  BIO_MAX: 240,
  STATUS_TEXT_MAX: 80,
  SERVER_NAME_MIN: 2,
  SERVER_NAME_MAX: 60,
  SERVER_DESC_MAX: 300,
  INVITE_CODE_MIN: 6,
  INVITE_CODE_MAX: 16,
  INVITE_CODE_PATTERN: /^[A-Z0-9-]+$/,
  CHANNEL_NAME_MAX: 50,
  CHANNEL_TOPIC_MAX: 200,
  CHANNEL_CATEGORY_MAX: 40,
  MESSAGE_CONTENT_MAX: 2000,
  DM_PREVIEW_MAX: 200,
  URL_MAX: 500,
  NICKNAME_MAX: 40,
} as const;

export function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizeUsername(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, SCHEMA_LIMITS.USERNAME_MAX);
  return cleaned.length >= SCHEMA_LIMITS.USERNAME_MIN ? cleaned : `onde_${Math.random().toString(36).slice(2, 6)}`;
}

export function normalizeChannelSlug(raw: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9àâäéèêëîïôöùûüç_-]/g, '')
    .slice(0, SCHEMA_LIMITS.CHANNEL_NAME_MAX);
  return slug || 'salon';
}

export function generateId(prefix = ''): string {
  const rand = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const full = prefix ? `${prefix}_${rand}` : rand;
  return full.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, SCHEMA_LIMITS.ID_MAX);
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i += 1) {
    part += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ONDE-${part}`;
}

export function makeDmThreadId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}
