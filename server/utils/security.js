import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384;

export function hashPassword(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        throw new Error('Password must be between 8 and 128 characters.');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_COST }).toString('hex');
    return `scrypt$${SCRYPT_COST}$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
    if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
    const parts = storedHash.split('$');
    if (parts.length !== 4 || parts[0] !== 'scrypt') return false;
    const cost = Number(parts[1]);
    const salt = parts[2];
    const expectedHex = parts[3];
    if (!Number.isFinite(cost) || !salt || !expectedHex) return false;
    try {
        const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: cost });
        const expected = Buffer.from(expectedHex, 'hex');
        if (derived.length !== expected.length) return false;
        return crypto.timingSafeEqual(derived, expected);
    } catch {
        return false;
    }
}

export function generateToken(bytes = 32) {
    return crypto.randomBytes(bytes).toString('hex');
}

export function hashToken(token) {
    return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function sanitizeText(value, maxLength = 500) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim()
        .slice(0, maxLength);
}

export function isValidEmail(email) {
    return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && email.length <= 254;
}

export function isValidEthiopianOrIntlPhone(phone) {
    if (typeof phone !== 'string') return false;
    const cleaned = phone.replace(/[\s()-]/g, '');
    return /^(?:\+?\d{9,15}|0\d{9})$/.test(cleaned);
}

export function slugify(text) {
    return String(text || '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80) || 'item';
}

export function isSafeInternalOrHttpsUrl(value, allowRelative = true) {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 1000) return false;
    if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
    if (allowRelative && (trimmed.startsWith('/') || /^[a-z0-9._/-]+(?:\?[a-z0-9_=&%-]*)?(?:#[a-z0-9_-]*)?$/i.test(trimmed))) {
        return !trimmed.startsWith('//');
    }
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
}

export function detectImageMimeFromBuffer(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
        return { mime: 'image/png', ext: '.png' };
    }
    // JPEG: FF D8 FF
    if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
        return { mime: 'image/jpeg', ext: '.jpg' };
    }
    // GIF: GIF87a or GIF89a
    if (buffer.subarray(0, 6).toString('ascii') === 'GIF87a' || buffer.subarray(0, 6).toString('ascii') === 'GIF89a') {
        return { mime: 'image/gif', ext: '.gif' };
    }
    // WebP: RIFF....WEBP
    if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
        return { mime: 'image/webp', ext: '.webp' };
    }
    return null;
}

export function safeResolveUploadPath(uploadDir, filename) {
    const base = path.basename(String(filename || ''));
    const full = path.resolve(uploadDir, base);
    if (!full.startsWith(path.resolve(uploadDir) + path.sep)) {
        throw new Error('Invalid upload path.');
    }
    return full;
}

export function removeFileIfExists(filePath) {
    try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
        // Ignore cleanup failure
    }
}
