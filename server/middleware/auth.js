import { config } from '../config.js';
import { getDb } from '../db/connection.js';
import { generateToken, hashToken } from '../utils/security.js';

export const SESSION_COOKIE_NAME = 'fr_session';
export const CSRF_COOKIE_NAME = 'fr_csrf';

export function attachAuth(req, res, next) {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    req.user = null;
    req.sessionTokenHash = null;

    if (!req.cookies?.[CSRF_COOKIE_NAME]) {
        const csrfToken = generateToken(24);
        res.cookie(CSRF_COOKIE_NAME, csrfToken, {
            httpOnly: false,
            sameSite: 'lax',
            secure: config.cookieSecure,
            path: '/'
        });
        req.csrfToken = csrfToken;
    } else {
        req.csrfToken = req.cookies[CSRF_COOKIE_NAME];
    }

    if (!rawToken || typeof rawToken !== 'string') {
        return next();
    }

    const db = getDb();
    const tokenHash = hashToken(rawToken);
    const row = db.prepare(`
        SELECT s.id AS session_id, s.expires_at,
               u.id, u.name, u.email, u.phone, u.status,
               r.name AS role
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        JOIN roles r ON r.id = u.role_id
        WHERE s.token_hash = ?
    `).get(tokenHash);

    if (!row) {
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        return next();
    }

    if (new Date(row.expires_at).getTime() <= Date.now() || row.status !== 'active') {
        db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        return next();
    }

    req.user = {
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone,
        role: row.role,
        status: row.status
    };
    req.sessionTokenHash = tokenHash;
    next();
}

export function verifyCsrf(req, res, next) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        return next();
    }
    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = req.get('x-csrf-token');
    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
        return res.status(403).json({ error: 'Invalid or missing CSRF token. Refresh the page and try again.' });
    }
    next();
}

export function requireAuth(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ error: 'Authentication required.' });
    }
    next();
}

export function requireAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ error: 'Administrator authentication required.' });
    }
    if (req.user.role !== 'super_admin' && req.user.role !== 'staff_admin') {
        return res.status(403).json({ error: 'Insufficient permissions for administrator access.' });
    }
    next();
}

export function requireSuperAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ error: 'Administrator authentication required.' });
    }
    if (req.user.role !== 'super_admin') {
        return res.status(403).json({ error: 'This action requires Super Administrator permissions.' });
    }
    next();
}

export function createSession(db, userId, req, res) {
    const rawToken = generateToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + config.sessionTtlHours * 3600 * 1000).toISOString();

    // Purge expired sessions opportunistically
    db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();

    db.prepare(`
        INSERT INTO sessions (token_hash, user_id, expires_at, ip_address, user_agent)
        VALUES (?, ?, ?, ?, ?)
    `).run(tokenHash, userId, expiresAt, req.ip || '', String(req.get('user-agent') || '').slice(0, 250));

    db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(userId);

    res.cookie(SESSION_COOKIE_NAME, rawToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.cookieSecure,
        maxAge: config.sessionTtlHours * 3600 * 1000,
        path: '/'
    });

    const csrfToken = generateToken(24);
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
        httpOnly: false,
        sameSite: 'lax',
        secure: config.cookieSecure,
        path: '/'
    });

    return csrfToken;
}

export function recordAuditLog(db, req, action, entityType, entityId, details = {}) {
    try {
        db.prepare(`
            INSERT INTO audit_logs (actor_user_id, actor_email, action, entity_type, entity_id, details_json, ip_address)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
            req.user?.id || null,
            req.user?.email || 'system',
            action,
            entityType || '',
            String(entityId || ''),
            JSON.stringify(details),
            req.ip || ''
        );
    } catch {
        // Do not break business operation if audit log insert fails
    }
}
