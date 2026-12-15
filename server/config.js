import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PRODUCTION = NODE_ENV === 'production';

export const config = {
    nodeEnv: NODE_ENV,
    isProduction: IS_PRODUCTION,
    port: Math.max(1, Math.min(65535, Number(process.env.PORT) || 3000)),
    host: process.env.HOST || '127.0.0.1',
    siteUrl: (process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
    rootDir: ROOT_DIR,
    dbPath: path.resolve(ROOT_DIR, process.env.DATABASE_PATH || './data/roomstore.db'),
    uploadDir: path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || './uploads'),
    logDir: path.resolve(ROOT_DIR, './logs'),
    maxUploadBytes: Math.max(1, Math.min(20, Number(process.env.MAX_UPLOAD_MB) || 5)) * 1024 * 1024,
    sessionSecret: process.env.SESSION_SECRET || 'dev-only-insecure-session-secret-change-in-production',
    sessionTtlHours: Math.max(1, Math.min(720, Number(process.env.SESSION_TTL_HOURS) || 24)),
    cookieSecure: process.env.COOKIE_SECURE === 'true' || (IS_PRODUCTION && process.env.COOKIE_SECURE !== 'false'),
    trustProxy: process.env.TRUST_PROXY === 'true'
};
