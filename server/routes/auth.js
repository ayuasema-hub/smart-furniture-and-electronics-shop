import express from 'express';
import { config } from '../config.js';
import { getDb } from '../db/connection.js';
import {
    createSession,
    recordAuditLog,
    requireAuth,
    SESSION_COOKIE_NAME,
    verifyCsrf
} from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import {
    generateToken,
    hashPassword,
    hashToken,
    isValidEmail,
    isValidEthiopianOrIntlPhone,
    sanitizeText,
    verifyPassword
} from '../utils/security.js';

const router = express.Router();

router.get('/me', (req, res) => {
    res.json({
        authenticated: Boolean(req.user),
        user: req.user,
        csrfToken: req.csrfToken
    });
});

router.post('/register', authLimiter, verifyCsrf, (req, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 120);
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 32);
    const password = String(req.body?.password || '');

    if (name.length < 2) {
        return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (phone && !isValidEthiopianOrIntlPhone(phone)) {
        return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }
    if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const customerRole = db.prepare("SELECT id FROM roles WHERE name = 'customer'").get();
    const passwordHash = hashPassword(password);
    const result = db.prepare(`
        INSERT INTO users (role_id, name, email, phone, password_hash, status)
        VALUES (?, ?, ?, ?, ?, 'active')
    `).run(customerRole.id, name, email, phone, passwordHash);

    const userId = Number(result.lastInsertRowid);
    const csrfToken = createSession(db, userId, req, res);
    const user = { id: userId, name, email, phone, role: 'customer', status: 'active' };

    res.status(201).json({ user, csrfToken });
});

router.post('/login', authLimiter, verifyCsrf, (req, res) => {
    const db = getDb();
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    const password = String(req.body?.password || '');
    const expectedScope = req.body?.scope === 'admin' ? 'admin' : 'any';

    if (!isValidEmail(email) || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }

    const row = db.prepare(`
        SELECT u.id, u.name, u.email, u.phone, u.password_hash, u.status, r.name AS role
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE u.email = ?
    `).get(email);

    if (!row || !verifyPassword(password, row.password_hash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (row.status !== 'active') {
        return res.status(403).json({ error: 'This account is suspended. Please contact store support.' });
    }

    if (expectedScope === 'admin' && row.role !== 'super_admin' && row.role !== 'staff_admin') {
        return res.status(403).json({ error: 'Administrator credentials are required for admin portal access.' });
    }

    const csrfToken = createSession(db, row.id, req, res);
    const user = {
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone,
        role: row.role,
        status: row.status
    };

    if (row.role === 'super_admin' || row.role === 'staff_admin') {
        req.user = user;
        recordAuditLog(db, req, 'admin.login', 'user', row.id, { email: row.email });
    }

    res.json({ user, csrfToken });
});

router.post('/logout', verifyCsrf, (req, res) => {
    const db = getDb();
    if (req.sessionTokenHash) {
        db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionTokenHash);
    }
    if (req.user && (req.user.role === 'super_admin' || req.user.role === 'staff_admin')) {
        recordAuditLog(db, req, 'admin.logout', 'user', req.user.id, {});
    }
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
});

router.post('/forgot-password', authLimiter, verifyCsrf, (req, res) => {
    const db = getDb();
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const user = db.prepare(`
        SELECT u.id, u.status, r.name AS role
        FROM users u JOIN roles r ON r.id = u.role_id
        WHERE u.email = ?
    `).get(email);

    let devResetToken;
    // Allow password reset tokens for active customer accounts; admins reset via CLI or Super Admin
    if (user && user.status === 'active' && user.role === 'customer') {
        const rawToken = generateToken(24);
        const tokenHash = hashToken(rawToken);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        db.prepare('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(user.id, tokenHash, expiresAt);
        if (!config.isProduction) {
            devResetToken = rawToken;
        }
    }

    res.json({
        message: 'If an eligible account matches that email, password reset instructions have been generated.',
        ...(devResetToken ? { devResetToken } : {})
    });
});

router.post('/reset-password', authLimiter, verifyCsrf, (req, res) => {
    const db = getDb();
    const token = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!token) {
        return res.status(400).json({ error: 'Reset token is required.' });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    }

    const tokenHash = hashToken(token);
    const resetRow = db.prepare(`
        SELECT id, user_id, expires_at, used_at
        FROM password_resets
        WHERE token_hash = ?
    `).get(tokenHash);

    if (!resetRow || resetRow.used_at || new Date(resetRow.expires_at).getTime() <= Date.now()) {
        return res.status(400).json({ error: 'Invalid or expired password reset token.' });
    }

    const passwordHash = hashPassword(newPassword);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(passwordHash, resetRow.user_id);
    db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE id = ?").run(resetRow.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(resetRow.user_id);

    res.json({ message: 'Your password has been updated. Please sign in.' });
});

router.post('/change-password', requireAuth, verifyCsrf, (req, res) => {
    const db = getDb();
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: 'Current password and a new password (8-128 chars) are required.' });
    }

    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
        return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(hashPassword(newPassword), req.user.id);
    res.json({ message: 'Password updated successfully.' });
});

export default router;
