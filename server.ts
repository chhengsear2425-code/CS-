import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadFirebaseWebApiKey(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return '';
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      apiKey?: unknown;
    };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
  } catch {
    return '';
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseWebApiKey();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral fallback signing key when SESSION_SECRET is unset
const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const MAX_BEARER_TOKEN_LENGTH = 2048;
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,50}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ACCOUNT_ID_PATTERN = /^emp_[a-f0-9]{12}$/;
const SAFE_AVATAR_PATTERN =
  /^(https:\/\/[^\s"'<>]{1,2040}|\/src\/assets\/images\/[a-zA-Z0-9._-]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/;
const MAX_AVATAR_LENGTH = 120_000;
const VALID_DEPARTMENTS = new Set([
  'ផ្នែក Owner / Founder',
  'ផ្នែកធនធានមនុស្ស',
  'ផ្នែកបច្ចេកវិទ្យា',
  'ផ្នែកលក់',
  'ផ្នែកគណនេយ្យ',
]);
const WORK_REPORT_ID_PATTERN = /^wr_[a-f0-9]{12}$/;
const VALID_REPORT_TYPES = new Set([
  'របាយការណ៍ប្រចាំថ្ងៃ',
  'របាយការណ៍ប្រចាំសប្តាហ៍',
  'របាយការណ៍ប្រចាំខែ',
  'របាយការណ៍បន្ទាន់ / បញ្ហាការងារ',
]);
const VALID_REPORT_PRIORITIES = new Set(['ធម្មតា', 'សំខាន់', 'បន្ទាន់']);
const VALID_REPORT_STATUSES = new Set([
  'កំពុងរង់ចាំពិនិត្យ',
  'ថ្នាក់លើបានពិនិត្យ',
  'ត្រូវកែសម្រួលបន្ថែម',
]);
const SAFE_REPORT_IMAGE_DATA_URL_PATTERN =
  /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_REPORT_ATTACHMENT_DATA_LENGTH = 220_000;

function sanitizeReportAttachmentUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_REPORT_ATTACHMENT_DATA_LENGTH) {
    return undefined;
  }
  return SAFE_REPORT_IMAGE_DATA_URL_PATTERN.test(trimmed) ? trimmed : undefined;
}

function sanitizeAvatarUrl(raw: unknown): string | undefined | null {
  if (raw === null || raw === '') return null;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_AVATAR_LENGTH || !SAFE_AVATAR_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

interface ClaimedAdminRecord {
  username: string;
  salt: string;
  hashHex: string;
}

interface StoredEmployeeAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  department: string;
  avatarUrl?: string;
  status: 'active' | 'disabled';
  salt: string;
  hashHex: string;
  createdAt: string;
}

interface AdminProfileOverrides {
  displayName?: string;
  role?: string;
  department?: string;
  email?: string;
  phone?: string;
}

interface StoredWorkReport {
  id: string;
  reportCode: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  department: string;
  recipientManager: string;
  reportType: string;
  priority: string;
  reportDate: string;
  submittedAt: string;
  title: string;
  completedTasks: string;
  challenges?: string;
  nextPlan?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSize?: number;
  status: 'កំពុងរង់ចាំពិនិត្យ' | 'ថ្នាក់លើបានពិនិត្យ' | 'ត្រូវកែសម្រួលបន្ថែម';
  managerFeedback?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

interface PersistedServerStore {
  version: 1;
  fallbackSessionSecret?: string;
  claimedAdmin: ClaimedAdminRecord | null;
  adminAvatarUrl?: string;
  adminProfileOverrides: AdminProfileOverrides;
  employeeAccounts: StoredEmployeeAccount[];
  revokedAccountIds: string[];
  workReports?: StoredWorkReport[];
}

interface SessionPayload {
  sub: string;
  accountId: string;
  role: 'admin' | 'employee';
  jti: string;
  exp: number;
}

const DATA_DIR = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.resolve(__dirname, '.data');
const STORE_FILE = path.join(DATA_DIR, 'hr-server-store.json');

// One-time claimed fallback credential (overridden whenever process.env.ADMIN_PASSWORD is set)
let claimedAdmin: ClaimedAdminRecord | null = null;
let adminAvatarUrl: string | undefined;
let adminProfileOverrides: AdminProfileOverrides = {};
let persistedFallbackSecret: string | undefined;
const employeeAccounts = new Map<string, StoredEmployeeAccount>();
// Map token jti -> expiration timestamp (ms) so expired entries are automatically pruned
const revokedTokenJtis = new Map<string, number>();
const revokedAccountIds = new Set<string>();
const workReportsStore: StoredWorkReport[] = [];

function loadServerStore(): void {
  try {
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedServerStore>;
    if (!parsed || typeof parsed !== 'object') return;

    if (
      typeof parsed.fallbackSessionSecret === 'string' &&
      parsed.fallbackSessionSecret.length >= 32
    ) {
      persistedFallbackSecret = parsed.fallbackSessionSecret;
    }

    if (
      parsed.claimedAdmin &&
      typeof parsed.claimedAdmin.username === 'string' &&
      typeof parsed.claimedAdmin.salt === 'string' &&
      typeof parsed.claimedAdmin.hashHex === 'string'
    ) {
      claimedAdmin = {
        username: parsed.claimedAdmin.username,
        salt: parsed.claimedAdmin.salt,
        hashHex: parsed.claimedAdmin.hashHex,
      };
    }

    if (typeof parsed.adminAvatarUrl === 'string') {
      const safe = sanitizeAvatarUrl(parsed.adminAvatarUrl);
      adminAvatarUrl = safe || undefined;
    }

    if (parsed.adminProfileOverrides && typeof parsed.adminProfileOverrides === 'object') {
      adminProfileOverrides = {
        displayName:
          typeof parsed.adminProfileOverrides.displayName === 'string'
            ? parsed.adminProfileOverrides.displayName.slice(0, 100)
            : undefined,
        role:
          typeof parsed.adminProfileOverrides.role === 'string'
            ? parsed.adminProfileOverrides.role.slice(0, 100)
            : undefined,
        department:
          typeof parsed.adminProfileOverrides.department === 'string' &&
          VALID_DEPARTMENTS.has(parsed.adminProfileOverrides.department)
            ? parsed.adminProfileOverrides.department
            : undefined,
        email:
          typeof parsed.adminProfileOverrides.email === 'string'
            ? parsed.adminProfileOverrides.email.slice(0, 160)
            : undefined,
        phone:
          typeof parsed.adminProfileOverrides.phone === 'string'
            ? parsed.adminProfileOverrides.phone.slice(0, 40)
            : undefined,
      };
    }

    if (Array.isArray(parsed.employeeAccounts)) {
      for (const item of parsed.employeeAccounts) {
        if (
          item &&
          typeof item.id === 'string' &&
          ACCOUNT_ID_PATTERN.test(item.id) &&
          typeof item.username === 'string' &&
          typeof item.name === 'string' &&
          typeof item.salt === 'string' &&
          typeof item.hashHex === 'string' &&
          (item.status === 'active' || item.status === 'disabled')
        ) {
          employeeAccounts.set(item.id, {
            id: item.id,
            username: item.username,
            name: item.name.slice(0, 100),
            email: typeof item.email === 'string' ? item.email.slice(0, 160) : '',
            phone: typeof item.phone === 'string' ? item.phone.slice(0, 40) : '012 000 000',
            role: typeof item.role === 'string' ? item.role.slice(0, 100) : 'បុគ្គលិក',
            department:
              typeof item.department === 'string' && VALID_DEPARTMENTS.has(item.department)
                ? item.department
                : 'ផ្នែកធនធានមនុស្ស',
            avatarUrl:
              typeof item.avatarUrl === 'string'
                ? sanitizeAvatarUrl(item.avatarUrl) || undefined
                : undefined,
            status: item.status,
            salt: item.salt,
            hashHex: item.hashHex,
            createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
          });
        }
      }
    }

    if (Array.isArray(parsed.revokedAccountIds)) {
      for (const id of parsed.revokedAccountIds) {
        if (typeof id === 'string' && ACCOUNT_ID_PATTERN.test(id)) {
          revokedAccountIds.add(id);
        }
      }
    }

    if (Array.isArray(parsed.workReports)) {
      for (const r of parsed.workReports) {
        if (
          r &&
          typeof r.id === 'string' &&
          WORK_REPORT_ID_PATTERN.test(r.id) &&
          typeof r.reportCode === 'string' &&
          typeof r.authorId === 'string' &&
          typeof r.authorName === 'string' &&
          typeof r.title === 'string' &&
          typeof r.completedTasks === 'string' &&
          VALID_REPORT_TYPES.has(r.reportType) &&
          VALID_REPORT_PRIORITIES.has(r.priority) &&
          VALID_REPORT_STATUSES.has(r.status)
        ) {
          workReportsStore.push({
            id: r.id,
            reportCode: r.reportCode.slice(0, 40),
            authorId: r.authorId.slice(0, 128),
            authorName: r.authorName.slice(0, 100),
            authorRole: typeof r.authorRole === 'string' ? r.authorRole.slice(0, 100) : 'បុគ្គលិក',
            department:
              typeof r.department === 'string' && VALID_DEPARTMENTS.has(r.department)
                ? r.department
                : 'ផ្នែកធនធានមនុស្ស',
            recipientManager:
              typeof r.recipientManager === 'string'
                ? r.recipientManager.slice(0, 120)
                : 'ប្រធានផ្នែកធនធានមនុស្ស (HR)',
            reportType: r.reportType,
            priority: r.priority,
            reportDate:
              typeof r.reportDate === 'string'
                ? r.reportDate.slice(0, 20)
                : new Date().toISOString().slice(0, 10),
            submittedAt:
              typeof r.submittedAt === 'string' ? r.submittedAt.slice(0, 60) : '',
            title: r.title.slice(0, 160),
            completedTasks: r.completedTasks.slice(0, 2000),
            challenges:
              typeof r.challenges === 'string' && r.challenges
                ? r.challenges.slice(0, 1000)
                : undefined,
            nextPlan:
              typeof r.nextPlan === 'string' && r.nextPlan
                ? r.nextPlan.slice(0, 1000)
                : undefined,
            attachmentUrl: sanitizeReportAttachmentUrl(r.attachmentUrl),
            attachmentName:
              typeof r.attachmentName === 'string'
                ? r.attachmentName.slice(0, 160)
                : undefined,
            attachmentMimeType:
              typeof r.attachmentMimeType === 'string'
                ? r.attachmentMimeType.slice(0, 100)
                : undefined,
            attachmentSize:
              typeof r.attachmentSize === 'number' && Number.isFinite(r.attachmentSize)
                ? r.attachmentSize
                : undefined,
            status: r.status,
            managerFeedback:
              typeof r.managerFeedback === 'string' && r.managerFeedback
                ? r.managerFeedback.slice(0, 1000)
                : undefined,
            reviewedBy:
              typeof r.reviewedBy === 'string' && r.reviewedBy
                ? r.reviewedBy.slice(0, 100)
                : undefined,
            reviewedAt:
              typeof r.reviewedAt === 'string' && r.reviewedAt
                ? r.reviewedAt.slice(0, 40)
                : undefined,
          });
        }
      }
    }
  } catch (err) {
    console.error('Failed to load persisted HR store; starting with clean state:', err);
  }
}

function persistServerStore(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    const payload: PersistedServerStore = {
      version: 1,
      fallbackSessionSecret: persistedFallbackSecret,
      claimedAdmin,
      adminAvatarUrl,
      adminProfileOverrides,
      employeeAccounts: Array.from(employeeAccounts.values()),
      revokedAccountIds: Array.from(revokedAccountIds),
      workReports: workReportsStore,
    };
    const tmpFile = `${STORE_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('Failed to persist HR store atomically:', err);
  }
}

loadServerStore();

if (!persistedFallbackSecret) {
  persistedFallbackSecret = crypto.randomBytes(32).toString('hex');
  persistServerStore();
}

// Prefer SESSION_SECRET env var; fall back to persisted per-instance random key so sessions survive restarts
const EFFECTIVE_SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : persistedFallbackSecret || SESSION_SIGNING_KEY;

// Simple per-IP rate limiting for auth & account mutation endpoints (bounded memory)
const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS_PER_WINDOW = 20;
const MAX_RATE_BUCKETS = 5_000;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function pruneRateBuckets(now: number): void {
  for (const [key, value] of loginAttempts.entries()) {
    if (value.resetAt <= now) {
      loginAttempts.delete(key);
    }
  }
  if (loginAttempts.size > MAX_RATE_BUCKETS) {
    const excess = loginAttempts.size - MAX_RATE_BUCKETS;
    let removed = 0;
    for (const key of loginAttempts.keys()) {
      loginAttempts.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

function checkRateLimit(ip: string, maxAttempts = MAX_ATTEMPTS_PER_WINDOW): boolean {
  const now = Date.now();
  if (loginAttempts.size > 500) {
    pruneRateBuckets(now);
  }
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

function pruneRevokedTokens(now: number): void {
  for (const [jti, exp] of revokedTokenJtis.entries()) {
    if (exp <= now) {
      revokedTokenJtis.delete(jti);
    }
  }
}

function getEnvAdminConfig(): { username: string; password: string } | null {
  const envPassword = process.env.ADMIN_PASSWORD?.trim() || '';
  if (!envPassword) return null;
  const envUsername = process.env.ADMIN_USERNAME?.trim() || 'chhengsear';
  return { username: envUsername, password: envPassword };
}

function hashPasswordScrypt(password: string, salt: string): Buffer {
  return crypto.scryptSync(password, salt, 64);
}

function verifyScryptPassword(password: string, salt: string, hashHex: string): boolean {
  const derived = hashPasswordScrypt(password, salt);
  const expected = Buffer.from(hashHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function generateCryptoTempPassword(length = 10): string {
  const alphaNum = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const charset = `${alphaNum}#$!`;
  let out = alphaNum[crypto.randomInt(0, alphaNum.length)];
  for (let i = 1; i < length; i += 1) {
    out += charset[crypto.randomInt(0, charset.length)];
  }
  return out;
}

function buildUniqueEmployeeUsername(
  preferredSources: string[],
  adminUsername: string | undefined,
  excludeAccountId?: string
): string {
  let base = '';
  for (const src of preferredSources) {
    const cleaned = src
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '.')
      .replace(/\.{2,}/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 32);
    if (cleaned.length >= 3) {
      base = cleaned;
      break;
    }
  }
  if (!base) {
    base = `emp.${crypto.randomBytes(3).toString('hex')}`;
  }

  const isTaken = (candidate: string): boolean => {
    if (adminUsername && candidate === adminUsername) return true;
    for (const acc of employeeAccounts.values()) {
      if (acc.id !== excludeAccountId && acc.username === candidate) return true;
    }
    return false;
  };

  if (!isTaken(base)) return base;
  for (let suffix = 2; suffix < 999; suffix += 1) {
    const candidate = `${base.slice(0, 42)}.${suffix}`;
    if (!isTaken(candidate)) return candidate;
  }
  return `emp.${crypto.randomBytes(4).toString('hex')}`;
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signSessionToken(
  username: string,
  role: 'admin' | 'employee',
  accountId: string
): string {
  const payload: SessionPayload = {
    sub: username,
    accountId,
    role,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', EFFECTIVE_SESSION_SIGNING_KEY)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  if (!token || token.length > MAX_BEARER_TOKEN_LENGTH) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', EFFECTIVE_SESSION_SIGNING_KEY)
    .update(encodedPayload)
    .digest('base64url');

  if (!timingSafeCompareStrings(signature, expectedSig)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    const now = Date.now();
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.accountId !== 'string' ||
      (payload.role !== 'admin' && payload.role !== 'employee') ||
      typeof payload.jti !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      return null;
    }
    if (revokedTokenJtis.size > 500) {
      pruneRevokedTokens(now);
    }
    if (revokedTokenJtis.has(payload.jti)) {
      return null;
    }
    if (payload.role === 'employee' && revokedAccountIds.has(payload.accountId)) {
      return null;
    }
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token || token.length > MAX_BEARER_TOKEN_LENGTH) return null;
  return token;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const verified = token ? verifySessionToken(token) : null;
  if (!verified || verified.role !== 'admin') {
    res.status(401).json({
      error: 'តម្រូវឱ្យចូលប្រើប្រាស់ដោយគណនី Admin ដើម្បីគ្រប់គ្រងគណនីបុគ្គលិក។',
    });
    return;
  }
  next();
}

interface AuthenticatedActor {
  verified: SessionPayload;
  accountId: string;
  name: string;
  role: string;
  department: string;
  isAdmin: boolean;
  canReviewAll: boolean;
}

function resolveAuthenticatedActor(req: Request): AuthenticatedActor | null {
  const token = extractBearerToken(req);
  const verified = token ? verifySessionToken(token) : null;
  if (!verified) return null;

  if (verified.role === 'admin') {
    const profile = buildAdminProfile(verified.sub);
    return {
      verified,
      accountId: profile.id,
      name: profile.displayName,
      role: profile.role,
      department: profile.department,
      isAdmin: true,
      canReviewAll: true,
    };
  }

  const emp = employeeAccounts.get(verified.accountId);
  if (!emp || emp.status !== 'active') return null;

  const isOwnerRole =
    emp.department === 'ផ្នែក Owner / Founder' ||
    /owner|founder|ceo|ម្ចាស់|អគ្គនាយក/i.test(emp.role);
  const isHrRole = emp.department === 'ផ្នែកធនធានមនុស្ស';

  return {
    verified,
    accountId: emp.id,
    name: emp.name,
    role: emp.role,
    department: emp.department,
    isAdmin: false,
    canReviewAll: isHrRole || isOwnerRole,
  };
}

function buildAdminProfile(username: string) {
  return {
    id: `admin_${username}`,
    username,
    displayName:
      adminProfileOverrides.displayName ||
      (username === 'chhengsear' ? 'Chheng Sear (Admin)' : `${username} (Admin)`),
    role: adminProfileOverrides.role || 'អ្នកគ្រប់គ្រងប្រព័ន្ធ (System Admin)',
    department: adminProfileOverrides.department || 'ផ្នែកធនធានមនុស្ស',
    email: adminProfileOverrides.email || `${username}@hrconnect.com.kh`,
    phone: adminProfileOverrides.phone || '012 888 999',
    avatarUrl: adminAvatarUrl,
  };
}

function toSafeEmployeeAccount(acc: StoredEmployeeAccount) {
  return {
    id: acc.id,
    username: acc.username,
    name: acc.name,
    email: acc.email,
    phone: acc.phone,
    role: acc.role,
    department: acc.department,
    avatarUrl: acc.avatarUrl,
    status: acc.status,
    createdAt: acc.createdAt,
  };
}

function verifyAdminCredentials(rawUsername: string, rawPassword: string): string | null {
  const envCfg = getEnvAdminConfig();
  if (envCfg) {
    const usernameMatches = timingSafeCompareStrings(
      rawUsername,
      envCfg.username.toLowerCase()
    );
    const passwordMatches = timingSafeCompareStrings(rawPassword, envCfg.password);
    return usernameMatches && passwordMatches ? envCfg.username.toLowerCase() : null;
  }
  if (claimedAdmin) {
    const usernameMatches = timingSafeCompareStrings(rawUsername, claimedAdmin.username);
    const passwordMatches = verifyScryptPassword(
      rawPassword,
      claimedAdmin.salt,
      claimedAdmin.hashHex
    );
    return usernameMatches && passwordMatches ? claimedAdmin.username : null;
  }
  return null;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (intentionally omits X-Frame-Options so preview iframe remains functional)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Never cache API responses containing tokens, PII, or temporary credentials
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.use(express.json({ limit: '400kb' }));

  // Lightweight health probe (exposes zero sensitive internals)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Check whether Admin credentials are configured via Secrets or claimed
  // Avoid leaking configured admin username or account counts to unauthenticated callers
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envCfg = getEnvAdminConfig();
    if (envCfg) {
      res.json({
        configured: true,
        mode: 'env',
      });
      return;
    }
    if (claimedAdmin) {
      res.json({
        configured: true,
        mode: 'claimed',
      });
      return;
    }
    res.json({
      configured: false,
      mode: 'unclaimed',
      usernameHint: 'chhengsear',
    });
  });

  // First-run one-time Admin bootstrap route (locked once claimed or when env secret is set)
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'ការព្យាយាមច្រើនដងពេក។ សូមរង់ចាំបន្តិចរួចសាកល្បងម្តងទៀត។',
      });
      return;
    }

    if (getEnvAdminConfig() || claimedAdmin) {
      res.status(409).json({
        error: 'គណនី Admin ត្រូវបានកំណត់រួចរាល់ហើយ។ សូមប្រើផ្ទាំងចូលប្រើប្រាស់។',
      });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!USERNAME_PATTERN.test(rawUsername)) {
      res.status(400).json({
        error: 'ឈ្មោះគណនី (Username) ត្រូវមានពី ៣ ដល់ ៥០ តួអក្សរ (អក្សរឡាតាំង លេខ . _ -)។',
      });
      return;
    }

    if (rawPassword.length < 8 || rawPassword.length > 128) {
      res.status(400).json({
        error: 'ពាក្យសម្ងាត់ Admin ត្រូវមានយ៉ាងតិច ៨ តួអក្សរ។',
      });
      return;
    }

    const normalizedUsername = rawUsername.toLowerCase();
    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPasswordScrypt(rawPassword, salt).toString('hex');
    claimedAdmin = {
      username: normalizedUsername,
      salt,
      hashHex,
    };
    persistServerStore();

    const profile = buildAdminProfile(normalizedUsername);
    const token = signSessionToken(normalizedUsername, 'admin', profile.id);
    res.status(201).json({
      token,
      accountType: 'admin',
      admin: profile,
      user: profile,
    });
  });

  // Unified login for Admin OR Admin-created Employee accounts
  const handlePasswordLogin = (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'ការព្យាយាមចូលច្រើនដងពេក។ សូមរង់ចាំបន្តិចរួចសាកល្បងម្តងទៀត។',
      });
      return;
    }

    const rawIdentifier =
      typeof req.body?.username === 'string'
        ? req.body.username.trim().toLowerCase()
        : typeof req.body?.identifier === 'string'
          ? req.body.identifier.trim().toLowerCase()
          : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawIdentifier || !rawPassword) {
      res.status(400).json({
        error: 'សូមបញ្ចូល Username (ឬ Email) និង Password។',
      });
      return;
    }

    // 1. Check Admin credentials first
    const matchedAdminUsername = verifyAdminCredentials(rawIdentifier, rawPassword);
    if (matchedAdminUsername) {
      const profile = buildAdminProfile(matchedAdminUsername);
      const token = signSessionToken(matchedAdminUsername, 'admin', profile.id);
      res.json({
        token,
        accountType: 'admin',
        admin: profile,
        user: profile,
      });
      return;
    }

    // 2. Check Admin-created Employee accounts (match by username or email)
    for (const acc of employeeAccounts.values()) {
      const idMatches =
        timingSafeCompareStrings(rawIdentifier, acc.username) ||
        (acc.email && timingSafeCompareStrings(rawIdentifier, acc.email.toLowerCase()));

      if (idMatches) {
        // Verify password BEFORE revealing disabled status to prevent unauthenticated account enumeration
        if (verifyScryptPassword(rawPassword, acc.salt, acc.hashHex)) {
          if (acc.status !== 'active') {
            res.status(403).json({
              error: 'គណនីបុគ្គលិកនេះត្រូវបានផ្អាកជាបណ្តោះអាសន្ន។ សូមទាក់ទងផ្នែក HR។',
            });
            return;
          }
          const safeEmp = toSafeEmployeeAccount(acc);
          const token = signSessionToken(acc.username, 'employee', acc.id);
          res.json({
            token,
            accountType: 'employee',
            user: {
              id: safeEmp.id,
              username: safeEmp.username,
              displayName: safeEmp.name,
              role: safeEmp.role,
              department: safeEmp.department,
              email: safeEmp.email,
              phone: safeEmp.phone,
              avatarUrl: safeEmp.avatarUrl,
            },
          });
          return;
        }
        break;
      }
    }

    res.status(401).json({
      error: 'Username ឬ Password មិនត្រឹមត្រូវទេ។ សូមពិនិត្យម្តងទៀត។',
    });
  };

  app.post('/api/admin/login', handlePasswordLogin);
  app.post('/api/auth/login', handlePasswordLogin);

  // Verify Google/Gmail Firebase ID token against Admin-created employee accounts
  app.post('/api/auth/gmail-verify', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'ការព្យាយាមចូលច្រើនដងពេក។ សូមរង់ចាំបន្តិចរួចសាកល្បងម្តងទៀត។',
      });
      return;
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken || idToken.length > 8192) {
      res.status(400).json({ error: 'Token ផ្ទៀងផ្ទាត់ Gmail មិនត្រឹមត្រូវទេ។' });
      return;
    }

    if (!FIREBASE_WEB_API_KEY) {
      res.status(503).json({
        error: 'ប្រព័ន្ធផ្ទៀងផ្ទាត់ Gmail មិនទាន់បានកំណត់រចនាសម្ព័ន្ធទេ។',
      });
      return;
    }

    try {
      const lookupRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );

      if (!lookupRes.ok) {
        res.status(401).json({
          error: 'មិនអាចផ្ទៀងផ្ទាត់គណនី Google / Gmail បានទេ។ សូមព្យាយាមម្តងទៀត។',
        });
        return;
      }

      const lookupData = (await lookupRes.json()) as {
        users?: Array<{ email?: string; emailVerified?: boolean }>;
      };
      const verifiedUser = lookupData.users?.[0];
      const verifiedEmail = verifiedUser?.email?.trim().toLowerCase() || '';

      if (!verifiedEmail || verifiedUser?.emailVerified !== true) {
        res.status(403).json({
          error: 'គណនី Gmail នេះមិនទាន់បានផ្ទៀងផ្ទាត់អ៊ីមែលត្រឹមត្រូវទេ។',
        });
        return;
      }

      for (const acc of employeeAccounts.values()) {
        if (acc.email && timingSafeCompareStrings(verifiedEmail, acc.email.toLowerCase())) {
          if (acc.status !== 'active') {
            res.status(403).json({
              error: 'គណនីបុគ្គលិកនេះត្រូវបានផ្អាកជាបណ្តោះអាសន្ន។ សូមទាក់ទងផ្នែក HR។',
            });
            return;
          }
          res.json({
            authorized: true,
            account: toSafeEmployeeAccount(acc),
          });
          return;
        }
      }

      res.status(403).json({
        error:
          'គណនី Gmail នេះមិនទាន់ត្រូវបានបង្កើតដោយ Admin នៅឡើយទេ។ សូមទាក់ទងអ្នកគ្រប់គ្រងប្រព័ន្ធ (Admin) ដើម្បីបង្កើតគណនីឱ្យអ្នកជាមុនសិន។',
      });
    } catch {
      res.status(502).json({
        error: 'មិនអាចភ្ជាប់ទៅសេវាផ្ទៀងផ្ទាត់ Gmail បានទេ។ សូមព្យាយាមម្តងទៀត។',
      });
    }
  });

  // Issue a server session token for verified Google/Firebase users (bootstrapped admin or active employee)
  app.post('/api/auth/firebase-session', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'ការព្យាយាមចូលច្រើនដងពេក។ សូមរង់ចាំបន្តិចរួចសាកល្បងម្តងទៀត។',
      });
      return;
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken || idToken.length > 8192) {
      res.status(400).json({ error: 'Token ផ្ទៀងផ្ទាត់ Google មិនត្រឹមត្រូវទេ។' });
      return;
    }
    if (!FIREBASE_WEB_API_KEY) {
      res.status(503).json({ error: 'ប្រព័ន្ធផ្ទៀងផ្ទាត់ Gmail មិនទាន់បានកំណត់រចនាសម្ព័ន្ធទេ។' });
      return;
    }

    try {
      const lookupRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!lookupRes.ok) {
        res.status(401).json({ error: 'មិនអាចផ្ទៀងផ្ទាត់គណនី Google បានទេ។' });
        return;
      }
      const lookupData = (await lookupRes.json()) as {
        users?: Array<{ email?: string; emailVerified?: boolean; localId?: string }>;
      };
      const verifiedUser = lookupData.users?.[0];
      const verifiedEmail = verifiedUser?.email?.trim().toLowerCase() || '';
      if (!verifiedEmail || verifiedUser?.emailVerified !== true) {
        res.status(403).json({ error: 'គណនី Google នេះមិនទាន់បានផ្ទៀងផ្ទាត់អ៊ីមែលទេ។' });
        return;
      }

      if (verifiedEmail === 'chhengsear2425@gmail.com') {
        const username = (getEnvAdminConfig()?.username || claimedAdmin?.username || 'chhengsear').toLowerCase();
        const profile = buildAdminProfile(username);
        const token = signSessionToken(username, 'admin', profile.id);
        res.json({ token, accountType: 'admin' });
        return;
      }

      for (const acc of employeeAccounts.values()) {
        if (acc.email && timingSafeCompareStrings(verifiedEmail, acc.email.toLowerCase())) {
          if (acc.status !== 'active') {
            res.status(403).json({ error: 'គណនីបុគ្គលិកនេះត្រូវបានផ្អាកជាបណ្តោះអាសន្ន។' });
            return;
          }
          const token = signSessionToken(acc.username, 'employee', acc.id);
          res.json({ token, accountType: 'employee' });
          return;
        }
      }

      res.status(403).json({
        error: 'គណនី Gmail នេះមិនទាន់ត្រូវបានបង្កើតដោយ Admin នៅឡើយទេ។',
      });
    } catch {
      res.status(502).json({ error: 'មិនអាចភ្ជាប់ទៅសេវាផ្ទៀងផ្ទាត់ Google បានទេ។' });
    }
  });

  // Verify Bearer token
  app.get('/api/admin/me', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const verified = token ? verifySessionToken(token) : null;
    if (!verified) {
      res.status(401).json({ error: 'សម័យប្រើប្រាស់ផុតកំណត់ ឬមិនត្រឹមត្រូវ។' });
      return;
    }
    if (verified.role === 'admin') {
      res.json({ accountType: 'admin', admin: buildAdminProfile(verified.sub) });
      return;
    }
    const emp = employeeAccounts.get(verified.accountId);
    if (!emp || emp.status !== 'active') {
      res.status(401).json({ error: 'គណនីមិនសកម្ម ឬត្រូវបានលុប។' });
      return;
    }
    res.json({ accountType: 'employee', user: toSafeEmployeeAccount(emp) });
  });

  // Update own avatar for any authenticated server user (Admin or Employee)
  app.patch('/api/auth/me/avatar', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`profile:${clientIp}`, 60)) {
      res.status(429).json({
        error: 'ការស្នើសុំច្រើនដងពេក។ សូមរង់ចាំបន្តិចរួចសាកល្បងម្តងទៀត។',
      });
      return;
    }

    const token = extractBearerToken(req);
    const verified = token ? verifySessionToken(token) : null;
    if (!verified) {
      res.status(401).json({ error: 'សម័យប្រើប្រាស់ផុតកំណត់ ឬមិនត្រឹមត្រូវ។' });
      return;
    }

    const sanitized = sanitizeAvatarUrl(req.body?.avatarUrl);
    if (sanitized === undefined) {
      res.status(400).json({ error: 'ទម្រង់រូបភាព Profile មិនត្រឹមត្រូវ ឬមានទំហំធំពេក។' });
      return;
    }

    if (verified.role === 'admin') {
      adminAvatarUrl = sanitized || undefined;
      persistServerStore();
      res.json({ avatarUrl: adminAvatarUrl || null });
      return;
    }

    const emp = employeeAccounts.get(verified.accountId);
    if (!emp || emp.status !== 'active') {
      res.status(404).json({ error: 'រកមិនឃើញគណនីបុគ្គលិកនេះទេ។' });
      return;
    }
    emp.avatarUrl = sanitized || undefined;
    persistServerStore();
    res.json({ avatarUrl: emp.avatarUrl || null });
  });

  // Update own profile for any authenticated server user (Admin or Employee)
  app.patch('/api/auth/me/profile', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`profile:${clientIp}`, 60)) {
      res.status(429).json({
        error: 'ការស្នើសុំច្រើនដងពេក។ សូមរង់ចាំបន្តិចរួចសាកល្បងម្តងទៀត។',
      });
      return;
    }

    const token = extractBearerToken(req);
    const verified = token ? verifySessionToken(token) : null;
    if (!verified) {
      res.status(401).json({ error: 'សម័យប្រើប្រាស់ផុតកំណត់ ឬមិនត្រឹមត្រូវ។' });
      return;
    }

    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawRole = typeof req.body?.role === 'string' ? req.body.role.trim() : '';
    const rawDepartment =
      typeof req.body?.department === 'string' ? req.body.department.trim() : '';
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!rawName || rawName.length > 100) {
      res.status(400).json({ error: 'សូមបញ្ចូលឈ្មោះឱ្យត្រឹមត្រូវ (មិនលើស ១០០ តួអក្សរ)។' });
      return;
    }
    if (rawDepartment && !VALID_DEPARTMENTS.has(rawDepartment)) {
      res.status(400).json({ error: 'សូមជ្រើសរើសផ្នែកការងារឱ្យត្រឹមត្រូវ។' });
      return;
    }
    if (rawEmail && (!EMAIL_PATTERN.test(rawEmail) || rawEmail.length > 160)) {
      res.status(400).json({ error: 'ទម្រង់អ៊ីមែលមិនត្រឹមត្រូវទេ។' });
      return;
    }

    if (verified.role === 'admin') {
      adminProfileOverrides = {
        ...adminProfileOverrides,
        displayName: rawName,
        role: rawRole ? rawRole.slice(0, 100) : adminProfileOverrides.role,
        department: rawDepartment || adminProfileOverrides.department,
        phone: rawPhone ? rawPhone.slice(0, 40) : adminProfileOverrides.phone,
        email: rawEmail || adminProfileOverrides.email,
      };
      persistServerStore();
      res.json({ profile: buildAdminProfile(verified.sub) });
      return;
    }

    const emp = employeeAccounts.get(verified.accountId);
    if (!emp || emp.status !== 'active') {
      res.status(404).json({ error: 'រកមិនឃើញគណនីបុគ្គលិកនេះទេ។' });
      return;
    }
    emp.name = rawName;
    if (rawRole) emp.role = rawRole.slice(0, 100);
    if (rawPhone) emp.phone = rawPhone.slice(0, 40);
    persistServerStore();
    res.json({ account: toSafeEmployeeAccount(emp) });
  });

  // Revoke Bearer token JTI on logout (bounded memory; expires automatically with token TTL)
  const handleLogout = (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const verified = token ? verifySessionToken(token) : null;
    if (verified) {
      revokedTokenJtis.set(verified.jti, verified.exp);
    }
    res.json({ ok: true });
  };
  app.post('/api/admin/logout', handleLogout);
  app.post('/api/auth/logout', handleLogout);

  // ---------------------------------------------------------
  // Admin-Protected Employee Account Management Routes
  // ---------------------------------------------------------

  app.get('/api/accounts', requireAdminAuth, (_req: Request, res: Response) => {
    const list = Array.from(employeeAccounts.values())
      .map(toSafeEmployeeAccount)
      .reverse();
    res.json({ accounts: list });
  });

  app.post('/api/accounts', requireAdminAuth, (req: Request, res: Response) => {
    const rawUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawDepartment =
      typeof req.body?.department === 'string' ? req.body.department.trim() : '';
    const rawRole = typeof req.body?.role === 'string' ? req.body.role.trim() : '';
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const hasAvatarField = req.body && 'avatarUrl' in req.body && req.body.avatarUrl !== undefined;
    const sanitizedAvatar = hasAvatarField ? sanitizeAvatarUrl(req.body.avatarUrl) : null;
    if (hasAvatarField && sanitizedAvatar === undefined) {
      res.status(400).json({ error: 'ទម្រង់រូបភាព Profile មិនត្រឹមត្រូវ ឬមានទំហំធំពេក។' });
      return;
    }

    if (!rawName || rawName.length > 100) {
      res.status(400).json({ error: 'សូមបញ្ចូលឈ្មោះបុគ្គលិកឱ្យត្រឹមត្រូវ (មិនលើស ១០០ តួអក្សរ)។' });
      return;
    }

    if (!USERNAME_PATTERN.test(rawUsername)) {
      res.status(400).json({
        error: 'Username ត្រូវមានពី ៣ ដល់ ៥០ តួអក្សរ (អក្សរឡាតាំង លេខ . _ -)។',
      });
      return;
    }

    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({
        error: 'ពាក្យសម្ងាត់សម្រាប់បុគ្គលិកត្រូវមានយ៉ាងតិច ៦ តួអក្សរ។',
      });
      return;
    }

    if (!VALID_DEPARTMENTS.has(rawDepartment)) {
      res.status(400).json({ error: 'សូមជ្រើសរើសផ្នែកការងារឱ្យត្រឹមត្រូវ។' });
      return;
    }

    if (rawEmail && (!EMAIL_PATTERN.test(rawEmail) || rawEmail.length > 160)) {
      res.status(400).json({ error: 'ទម្រង់អ៊ីមែលមិនត្រឹមត្រូវទេ។' });
      return;
    }

    const envCfg = getEnvAdminConfig();
    const adminUsername = envCfg?.username.toLowerCase() || claimedAdmin?.username;
    if (adminUsername && rawUsername === adminUsername) {
      res.status(409).json({ error: 'Username នេះត្រូវបានប្រើដោយគណនី Admin រួចហើយ។' });
      return;
    }

    for (const existing of employeeAccounts.values()) {
      if (existing.username === rawUsername) {
        res.status(409).json({
          error: `Username «${rawUsername}» មានគណនីរួចហើយ។ សូមជ្រើសរើស Username ផ្សេង។`,
        });
        return;
      }
      if (rawEmail && existing.email && existing.email.toLowerCase() === rawEmail) {
        res.status(409).json({
          error: `អ៊ីមែល «${rawEmail}» ត្រូវបានប្រើសម្រាប់គណនីផ្សេងរួចហើយ។`,
        });
        return;
      }
    }

    const id = `emp_${crypto.randomBytes(6).toString('hex')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPasswordScrypt(rawPassword, salt).toString('hex');

    const record: StoredEmployeeAccount = {
      id,
      username: rawUsername,
      name: rawName,
      email: rawEmail || `${rawUsername}@hrconnect.com.kh`,
      phone: rawPhone.slice(0, 40) || '012 000 000',
      role: rawRole.slice(0, 100) || 'បុគ្គលិក',
      department: rawDepartment,
      avatarUrl: sanitizedAvatar || undefined,
      status: 'active',
      salt,
      hashHex,
      createdAt: new Date().toLocaleDateString('en-GB'),
    };

    employeeAccounts.set(id, record);
    revokedAccountIds.delete(id);
    persistServerStore();

    res.status(201).json({ account: toSafeEmployeeAccount(record) });
  });

  interface IssueStaffInput {
    id?: unknown;
    employeeCode?: unknown;
    name?: unknown;
    latinName?: unknown;
    email?: unknown;
    phone?: unknown;
    role?: unknown;
    department?: unknown;
    avatarUrl?: unknown;
  }

  function issueOneEmployeeCredential(input: IssueStaffInput): {
    account: ReturnType<typeof toSafeEmployeeAccount>;
    username: string;
    password: string;
    action: 'created' | 'reset';
    employeeCode: string;
  } | { error: string; statusCode: number } {
    const rawId = typeof input.id === 'string' ? input.id.trim() : '';
    if (rawId.startsWith('admin_')) {
      return {
        error: 'មិនអាចកំណត់ពាក្យសម្ងាត់គណនី Admin តាមផ្លូវនេះបានទេ។',
        statusCode: 400,
      };
    }

    const rawName = typeof input.name === 'string' ? input.name.trim() : '';
    if (!rawName || rawName.length > 100) {
      return { error: 'ឈ្មោះបុគ្គលិកមិនត្រឹមត្រូវទេ។', statusCode: 400 };
    }

    const rawDepartment =
      typeof input.department === 'string' && VALID_DEPARTMENTS.has(input.department.trim())
        ? input.department.trim()
        : 'ផ្នែកធនធានមនុស្ស';
    const rawRole =
      typeof input.role === 'string' && input.role.trim()
        ? input.role.trim().slice(0, 100)
        : 'បុគ្គលិក';
    const rawEmail =
      typeof input.email === 'string' && EMAIL_PATTERN.test(input.email.trim().toLowerCase())
        ? input.email.trim().toLowerCase().slice(0, 160)
        : '';
    const rawPhone =
      typeof input.phone === 'string' && input.phone.trim()
        ? input.phone.trim().slice(0, 40)
        : '012 000 000';
    const rawLatin = typeof input.latinName === 'string' ? input.latinName.trim() : '';
    const rawCode = typeof input.employeeCode === 'string' ? input.employeeCode.trim() : '';
    const sanitizedAvatar = sanitizeAvatarUrl(input.avatarUrl);

    const envCfg = getEnvAdminConfig();
    const adminUsername = envCfg?.username.toLowerCase() || claimedAdmin?.username;

    // Locate existing employee account by id or email
    let existing: StoredEmployeeAccount | undefined = rawId
      ? employeeAccounts.get(rawId)
      : undefined;
    if (!existing && rawEmail) {
      for (const acc of employeeAccounts.values()) {
        if (acc.email && acc.email.toLowerCase() === rawEmail) {
          existing = acc;
          break;
        }
      }
    }

    const tempPassword = generateCryptoTempPassword(10);
    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPasswordScrypt(tempPassword, salt).toString('hex');

    if (existing) {
      existing.salt = salt;
      existing.hashHex = hashHex;
      existing.status = 'active';
      existing.name = rawName;
      existing.role = rawRole;
      existing.department = rawDepartment;
      existing.phone = rawPhone;
      if (sanitizedAvatar) existing.avatarUrl = sanitizedAvatar;
      revokedAccountIds.delete(existing.id);

      return {
        account: toSafeEmployeeAccount(existing),
        username: existing.username,
        password: tempPassword,
        action: 'reset',
        employeeCode: rawCode,
      };
    }

    const emailPrefix = rawEmail ? rawEmail.split('@')[0] : '';
    const username = buildUniqueEmployeeUsername(
      [emailPrefix, rawLatin, rawCode],
      adminUsername
    );
    const id = `emp_${crypto.randomBytes(6).toString('hex')}`;
    const record: StoredEmployeeAccount = {
      id,
      username,
      name: rawName,
      email: rawEmail || `${username}@hrconnect.com.kh`,
      phone: rawPhone,
      role: rawRole,
      department: rawDepartment,
      avatarUrl: sanitizedAvatar || undefined,
      status: 'active',
      salt,
      hashHex,
      createdAt: new Date().toLocaleDateString('en-GB'),
    };

    employeeAccounts.set(id, record);
    revokedAccountIds.delete(id);

    return {
      account: toSafeEmployeeAccount(record),
      username: record.username,
      password: tempPassword,
      action: 'created',
      employeeCode: rawCode,
    };
  }

  // Admin-only: Issue or reset one-time temporary credentials for a single employee
  app.post('/api/accounts/issue-credentials', requireAdminAuth, (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'ការស្នើសុំច្រើនដងពេក។ សូមរង់ចាំបន្តិចរួចសាកល្បងម្តងទៀត។',
      });
      return;
    }

    const result = issueOneEmployeeCredential((req.body || {}) as IssueStaffInput);
    if ('error' in result) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }

    persistServerStore();
    res.json({
      account: result.account,
      username: result.username,
      password: result.password,
      action: result.action,
    });
  });

  // Admin-only: Bulk issue/reset one-time temporary credentials for a list of employees
  app.post(
    '/api/accounts/bulk-issue-credentials',
    requireAdminAuth,
    (req: Request, res: Response) => {
      const clientIp = req.ip || 'unknown';
      if (!checkRateLimit(clientIp)) {
        res.status(429).json({
          error: 'ការស្នើសុំច្រើនដងពេក។ សូមរង់ចាំបន្តិចរួចសាកល្បងម្តងទៀត។',
        });
        return;
      }

      const rawStaff = Array.isArray(req.body?.staff) ? req.body.staff : [];
      if (rawStaff.length === 0 || rawStaff.length > 100) {
        res.status(400).json({
          error: 'បញ្ជីបុគ្គលិកត្រូវមានយ៉ាងតិច ១ នាក់ និងមិនលើស ១០០ នាក់។',
        });
        return;
      }

      const credentials: Array<{
        employeeCode: string;
        name: string;
        role: string;
        department: string;
        email: string;
        phone: string;
        username: string;
        password: string;
        action: 'created' | 'reset';
      }> = [];

      for (const item of rawStaff as IssueStaffInput[]) {
        const result = issueOneEmployeeCredential(item || {});
        if (!('error' in result)) {
          credentials.push({
            employeeCode: result.employeeCode,
            name: result.account.name,
            role: result.account.role,
            department: result.account.department,
            email: result.account.email,
            phone: result.account.phone,
            username: result.username,
            password: result.password,
            action: result.action,
          });
        }
      }

      if (credentials.length === 0) {
        res.status(400).json({
          error: 'មិនមានគណនីបុគ្គលិកដែលអាចបង្កើត ឬទាញយកបានទេ។',
        });
        return;
      }

      persistServerStore();
      res.json({ credentials });
    }
  );

  app.patch('/api/accounts/:id/avatar', requireAdminAuth, (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!ACCOUNT_ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'លេខសម្គាល់គណនីមិនត្រឹមត្រូវទេ។' });
      return;
    }
    const acc = employeeAccounts.get(id);
    if (!acc) {
      res.status(404).json({ error: 'រកមិនឃើញគណនីបុគ្គលិកនេះទេ។' });
      return;
    }

    const sanitized = sanitizeAvatarUrl(req.body?.avatarUrl);
    if (sanitized === undefined) {
      res.status(400).json({ error: 'ទម្រង់រូបភាព Profile មិនត្រឹមត្រូវ ឬមានទំហំធំពេក។' });
      return;
    }

    acc.avatarUrl = sanitized || undefined;
    persistServerStore();
    res.json({ account: toSafeEmployeeAccount(acc) });
  });

  app.patch('/api/accounts/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!ACCOUNT_ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'លេខសម្គាល់គណនីមិនត្រឹមត្រូវទេ។' });
      return;
    }
    const acc = employeeAccounts.get(id);
    if (!acc) {
      res.status(404).json({ error: 'រកមិនឃើញគណនីបុគ្គលិកនេះទេ។' });
      return;
    }

    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawRole = typeof req.body?.role === 'string' ? req.body.role.trim() : '';
    const rawDepartment =
      typeof req.body?.department === 'string' ? req.body.department.trim() : '';
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!rawName || rawName.length > 100) {
      res.status(400).json({ error: 'សូមបញ្ចូលឈ្មោះបុគ្គលិកឱ្យត្រឹមត្រូវ (មិនលើស ១០០ តួអក្សរ)។' });
      return;
    }
    if (rawDepartment && !VALID_DEPARTMENTS.has(rawDepartment)) {
      res.status(400).json({ error: 'សូមជ្រើសរើសផ្នែកការងារឱ្យត្រឹមត្រូវ។' });
      return;
    }
    if (rawEmail && (!EMAIL_PATTERN.test(rawEmail) || rawEmail.length > 160)) {
      res.status(400).json({ error: 'ទម្រង់អ៊ីមែលមិនត្រឹមត្រូវទេ។' });
      return;
    }
    if (rawEmail) {
      for (const existing of employeeAccounts.values()) {
        if (existing.id !== id && existing.email.toLowerCase() === rawEmail) {
          res.status(409).json({
            error: `អ៊ីមែល «${rawEmail}» ត្រូវបានប្រើសម្រាប់គណនីផ្សេងរួចហើយ។`,
          });
          return;
        }
      }
    }

    acc.name = rawName;
    if (rawRole) acc.role = rawRole.slice(0, 100);
    if (rawDepartment) acc.department = rawDepartment;
    if (rawPhone) acc.phone = rawPhone.slice(0, 40);
    if (rawEmail) acc.email = rawEmail;

    persistServerStore();
    res.json({ account: toSafeEmployeeAccount(acc) });
  });

  app.patch('/api/accounts/:id/status', requireAdminAuth, (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!ACCOUNT_ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'លេខសម្គាល់គណនីមិនត្រឹមត្រូវទេ។' });
      return;
    }
    const acc = employeeAccounts.get(id);
    if (!acc) {
      res.status(404).json({ error: 'រកមិនឃើញគណនីបុគ្គលិកនេះទេ។' });
      return;
    }

    const nextStatus = req.body?.status;
    if (nextStatus !== 'active' && nextStatus !== 'disabled') {
      res.status(400).json({ error: 'ស្ថានភាពគណនីមិនត្រឹមត្រូវទេ។' });
      return;
    }

    acc.status = nextStatus;
    if (nextStatus === 'disabled') {
      revokedAccountIds.add(id);
    } else {
      revokedAccountIds.delete(id);
    }

    persistServerStore();
    res.json({ account: toSafeEmployeeAccount(acc) });
  });

  app.delete('/api/accounts/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!ACCOUNT_ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'លេខសម្គាល់គណនីមិនត្រឹមត្រូវទេ។' });
      return;
    }
    if (!employeeAccounts.has(id)) {
      res.status(404).json({ error: 'រកមិនឃើញគណនីបុគ្គលិកនេះទេ។' });
      return;
    }
    employeeAccounts.delete(id);
    revokedAccountIds.add(id);
    persistServerStore();
    res.json({ ok: true });
  });

  // ---------------------------------------------------------
  // Shared Employee Work Reports Routes (Cross-Device Sync)
  // ---------------------------------------------------------

  app.get('/api/work-reports', (req: Request, res: Response) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'សូមចូលប្រើប្រាស់ប្រព័ន្ធជាមុនសិន។' });
      return;
    }

    const visible = actor.canReviewAll
      ? workReportsStore
      : workReportsStore.filter(
          (r) => r.authorId === actor.accountId || r.authorName === actor.name
        );

    res.json({ reports: visible });
  });

  app.post('/api/work-reports', (req: Request, res: Response) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'សូមចូលប្រើប្រាស់ប្រព័ន្ធជាមុនសិន។' });
      return;
    }

    const reportType =
      typeof req.body?.reportType === 'string' ? req.body.reportType.trim() : '';
    const priority =
      typeof req.body?.priority === 'string' ? req.body.priority.trim() : 'ធម្មតា';
    const recipientManager =
      typeof req.body?.recipientManager === 'string'
        ? req.body.recipientManager.trim()
        : '';
    const reportDate =
      typeof req.body?.reportDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.reportDate.trim())
        ? req.body.reportDate.trim()
        : new Date().toISOString().slice(0, 10);
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const completedTasks =
      typeof req.body?.completedTasks === 'string' ? req.body.completedTasks.trim() : '';
    const challenges =
      typeof req.body?.challenges === 'string' ? req.body.challenges.trim() : '';
    const nextPlan =
      typeof req.body?.nextPlan === 'string' ? req.body.nextPlan.trim() : '';

    if (!VALID_REPORT_TYPES.has(reportType)) {
      res.status(400).json({ error: 'ប្រភេទរបាយការណ៍មិនត្រឹមត្រូវទេ។' });
      return;
    }
    if (!VALID_REPORT_PRIORITIES.has(priority)) {
      res.status(400).json({ error: 'កម្រិតអាទិភាពមិនត្រឹមត្រូវទេ។' });
      return;
    }
    if (!title || title.length > 160) {
      res.status(400).json({ error: 'សូមបញ្ចូលប្រធានបទរបាយការណ៍ (មិនលើស ១៦០ តួអក្សរ)។' });
      return;
    }
    if (!completedTasks || completedTasks.length > 2000) {
      res.status(400).json({ error: 'សូមបញ្ចូលលទ្ធផលការងារសម្រេចបាន (មិនលើស ២០០០ តួអក្សរ)។' });
      return;
    }

    const now = new Date();
    const hhmm = now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const year = now.getFullYear();
    const nextNum = String(workReportsStore.length + 1).padStart(3, '0');
    const attachmentUrl = sanitizeReportAttachmentUrl(req.body?.attachmentUrl);
    const attachmentName =
      typeof req.body?.attachmentName === 'string'
        ? req.body.attachmentName.trim().replace(/[^\w.\-\s\u1780-\u17FF]/g, '_').slice(0, 160)
        : undefined;
    const attachmentMimeType =
      typeof req.body?.attachmentMimeType === 'string'
        ? req.body.attachmentMimeType.trim().slice(0, 100)
        : undefined;
    const attachmentSize =
      typeof req.body?.attachmentSize === 'number' && Number.isFinite(req.body.attachmentSize)
        ? Math.max(0, Math.min(10_485_760, Math.round(req.body.attachmentSize)))
        : undefined;

    const created: StoredWorkReport = {
      id: `wr_${crypto.randomBytes(6).toString('hex')}`,
      reportCode: `RPT-${year}-${nextNum}`,
      authorId: actor.accountId,
      authorName: actor.name,
      authorRole: actor.role,
      department: actor.department,
      recipientManager: (recipientManager || 'ប្រធានផ្នែកធនធានមនុស្ស (HR)').slice(0, 120),
      reportType,
      priority,
      reportDate,
      submittedAt: `${now.toISOString().slice(0, 10)} · ${hhmm}`,
      title,
      completedTasks,
      challenges: challenges ? challenges.slice(0, 1000) : undefined,
      nextPlan: nextPlan ? nextPlan.slice(0, 1000) : undefined,
      attachmentUrl,
      attachmentName: attachmentUrl ? attachmentName : undefined,
      attachmentMimeType: attachmentUrl ? attachmentMimeType : undefined,
      attachmentSize: attachmentUrl ? attachmentSize : undefined,
      status: 'កំពុងរង់ចាំពិនិត្យ',
    };

    workReportsStore.unshift(created);
    persistServerStore();
    res.status(201).json({ report: created });
  });

  app.patch('/api/work-reports/:id', (req: Request, res: Response) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'សូមចូលប្រើប្រាស់ប្រព័ន្ធជាមុនសិន។' });
      return;
    }

    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!WORK_REPORT_ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'លេខសម្គាល់របាយការណ៍មិនត្រឹមត្រូវទេ។' });
      return;
    }

    const report = workReportsStore.find((r) => r.id === id);
    if (!report) {
      res.status(404).json({ error: 'រកមិនឃើញរបាយការណ៍នេះទេ។' });
      return;
    }

    const isOwnerAuthor =
      report.authorId === actor.accountId || report.authorName === actor.name;
    if (!isOwnerAuthor && !actor.isAdmin) {
      res.status(403).json({ error: 'អ្នកមិនមានសិទ្ធិកែសម្រួលរបាយការណ៍នេះទេ។' });
      return;
    }
    if (
      report.status !== 'កំពុងរង់ចាំពិនិត្យ' &&
      report.status !== 'ត្រូវកែសម្រួលបន្ថែម'
    ) {
      res.status(403).json({ error: 'របាយការណ៍ដែលបានពិនិត្យរួចមិនអាចកែសម្រួលបានទេ។' });
      return;
    }

    const reportType =
      typeof req.body?.reportType === 'string' ? req.body.reportType.trim() : report.reportType;
    const priority =
      typeof req.body?.priority === 'string' ? req.body.priority.trim() : report.priority;
    const recipientManager =
      typeof req.body?.recipientManager === 'string'
        ? req.body.recipientManager.trim()
        : report.recipientManager;
    const reportDate =
      typeof req.body?.reportDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.reportDate.trim())
        ? req.body.reportDate.trim()
        : report.reportDate;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const completedTasks =
      typeof req.body?.completedTasks === 'string' ? req.body.completedTasks.trim() : '';
    const challenges =
      typeof req.body?.challenges === 'string' ? req.body.challenges.trim() : '';
    const nextPlan =
      typeof req.body?.nextPlan === 'string' ? req.body.nextPlan.trim() : '';

    if (!VALID_REPORT_TYPES.has(reportType) || !VALID_REPORT_PRIORITIES.has(priority)) {
      res.status(400).json({ error: 'ប្រភេទ ឬកម្រិតអាទិភាពរបាយការណ៍មិនត្រឹមត្រូវទេ។' });
      return;
    }
    if (!title || title.length > 160 || !completedTasks || completedTasks.length > 2000) {
      res.status(400).json({ error: 'សូមបំពេញប្រធានបទ និងខ្លឹមសារការងារឱ្យត្រឹមត្រូវ។' });
      return;
    }

    const now = new Date();
    const hhmm = now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    report.reportType = reportType;
    report.priority = priority;
    report.recipientManager = (recipientManager || report.recipientManager).slice(0, 120);
    report.reportDate = reportDate;
    report.title = title;
    report.completedTasks = completedTasks;
    report.challenges = challenges ? challenges.slice(0, 1000) : undefined;
    report.nextPlan = nextPlan ? nextPlan.slice(0, 1000) : undefined;
    report.submittedAt = `កែសម្រួល ${now.toISOString().slice(0, 10)} · ${hhmm}`;
    report.status = 'កំពុងរង់ចាំពិនិត្យ';

    if (req.body && 'attachmentUrl' in req.body) {
      const sanitizedImg = sanitizeReportAttachmentUrl(req.body.attachmentUrl);
      report.attachmentUrl = sanitizedImg;
      if (!sanitizedImg) {
        report.attachmentName = undefined;
        report.attachmentMimeType = undefined;
        report.attachmentSize = undefined;
      } else {
        report.attachmentName =
          typeof req.body?.attachmentName === 'string'
            ? req.body.attachmentName.trim().slice(0, 160)
            : report.attachmentName;
      }
    }

    persistServerStore();
    res.json({ report });
  });

  app.patch('/api/work-reports/:id/review', (req: Request, res: Response) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'សូមចូលប្រើប្រាស់ប្រព័ន្ធជាមុនសិន។' });
      return;
    }
    if (!actor.canReviewAll) {
      res.status(403).json({ error: 'មានតែផ្នែក HR ឬថ្នាក់ដឹកនាំប៉ុណ្ណោះដែលមានសិទ្ធិពិនិត្យរបាយការណ៍។' });
      return;
    }

    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!WORK_REPORT_ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'លេខសម្គាល់របាយការណ៍មិនត្រឹមត្រូវទេ។' });
      return;
    }

    const report = workReportsStore.find((r) => r.id === id);
    if (!report) {
      res.status(404).json({ error: 'រកមិនឃើញរបាយការណ៍នេះទេ។' });
      return;
    }

    const nextStatus = req.body?.status;
    if (
      nextStatus !== 'ថ្នាក់លើបានពិនិត្យ' &&
      nextStatus !== 'ត្រូវកែសម្រួលបន្ថែម'
    ) {
      res.status(400).json({ error: 'ស្ថានភាពពិនិត្យមិនត្រឹមត្រូវទេ។' });
      return;
    }

    const feedback =
      typeof req.body?.feedback === 'string' ? req.body.feedback.trim().slice(0, 1000) : '';

    report.status = nextStatus;
    report.managerFeedback = feedback || report.managerFeedback;
    report.reviewedBy = actor.name;
    report.reviewedAt = new Date().toLocaleDateString('en-GB');

    persistServerStore();
    res.json({ report });
  });

  app.delete('/api/work-reports/:id', (req: Request, res: Response) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ error: 'សូមចូលប្រើប្រាស់ប្រព័ន្ធជាមុនសិន។' });
      return;
    }

    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!WORK_REPORT_ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'លេខសម្គាល់របាយការណ៍មិនត្រឹមត្រូវទេ។' });
      return;
    }

    const idx = workReportsStore.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'រកមិនឃើញរបាយការណ៍នេះទេ។' });
      return;
    }

    const target = workReportsStore[idx];
    const isOwn = target.authorId === actor.accountId || target.authorName === actor.name;
    if (!actor.isAdmin && !(isOwn && target.status === 'កំពុងរង់ចាំពិនិត្យ')) {
      res.status(403).json({ error: 'អ្នកមិនមានសិទ្ធិលុបរបាយការណ៍នេះទេ។' });
      return;
    }

    workReportsStore.splice(idx, 1);
    persistServerStore();
    res.json({ ok: true });
  });

  // Clean JSON 404 for unknown API endpoints
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'រកមិនឃើញសេវាកម្ម API នេះទេ។' });
  });

  // Clean JSON error handler for malformed JSON / oversized payloads (no stack trace leaks)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    const status =
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    if (status === 400) {
      res.status(400).json({ error: 'ទម្រង់ទិន្នន័យ JSON មិនត្រឹមត្រូវទេ។' });
      return;
    }
    if (status === 413) {
      res.status(413).json({ error: 'ទំហំទិន្នន័យធំពេកលើសដែនកំណត់។' });
      return;
    }
    res.status(500).json({ error: 'មានបញ្ហាបច្ចេកទេសនៅម៉ាស៊ីនមេ។ សូមព្យាយាមម្តងទៀត។' });
  });

  // Mount Vite middleware in development, or serve built dist in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HR Connect Pro server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
