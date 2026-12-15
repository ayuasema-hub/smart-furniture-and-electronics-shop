import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../config.js';
import { getDb } from './connection.js';
import { runMigrations } from './migrate.js';
import { hashPassword, isValidEmail, sanitizeText } from '../utils/security.js';

const __filename = fileURLToPath(import.meta.url);

export function initInitialAdmin({ name, email, password } = {}) {
    runMigrations();
    const db = getDb();

    const adminName = sanitizeText(name || process.env.ADMIN_INITIAL_NAME || 'Store Owner', 120);
    const adminEmail = String(email || process.env.ADMIN_INITIAL_EMAIL || '').trim().toLowerCase();
    const adminPassword = String(password || process.env.ADMIN_INITIAL_PASSWORD || '');

    if (!isValidEmail(adminEmail)) {
        throw new Error('ADMIN_INITIAL_EMAIL must be a valid email address.');
    }
    if (adminPassword.length < 8) {
        throw new Error('ADMIN_INITIAL_PASSWORD must be at least 8 characters.');
    }

    db.prepare('INSERT OR IGNORE INTO roles (name, description) VALUES (?, ?)').run('super_admin', 'Full system access');
    const role = db.prepare("SELECT id FROM roles WHERE name = 'super_admin'").get();

    const existing = db.prepare('SELECT id, role_id FROM users WHERE email = ?').get(adminEmail);
    const passwordHash = hashPassword(adminPassword);

    if (existing) {
        db.prepare(`
            UPDATE users SET name = ?, role_id = ?, password_hash = ?, status = 'active', updated_at = datetime('now')
            WHERE id = ?
        `).run(adminName, role.id, passwordHash, existing.id);
        return { action: 'updated', email: adminEmail };
    }

    db.prepare(`
        INSERT INTO users (role_id, name, email, phone, password_hash, status)
        VALUES (?, ?, ?, '', ?, 'active')
    `).run(role.id, adminName, adminEmail, passwordHash);

    return { action: 'created', email: adminEmail };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
    try {
        const result = initInitialAdmin();
        console.log(`Super Administrator ${result.action}: ${result.email}`);
    } catch (error) {
        console.error('Failed to initialize Super Administrator:', error.message);
        process.exit(1);
    }
}
