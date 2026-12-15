import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roomstore-pages-'));
process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = path.join(tmpDir, 'test.db');
process.env.UPLOAD_DIR = path.join(tmpDir, 'uploads');
process.env.ADMIN_INITIAL_EMAIL = 'super2@test.local';
process.env.ADMIN_INITIAL_PASSWORD = 'SuperSecretPassword!2';
process.env.COOKIE_SECURE = 'false';

const { createApp } = await import('../server/app.js');
const { runMigrations } = await import('../server/db/migrate.js');
const { seedDatabase } = await import('../server/db/seed.js');
const { initInitialAdmin } = await import('../server/db/init-admin.js');
const { closeDb } = await import('../server/db/connection.js');

runMigrations();
seedDatabase();
initInitialAdmin();

const app = createApp();
let server;
let baseUrl;

test.before(async () => {
    await new Promise(resolve => {
        server = app.listen(0, '127.0.0.1', () => {
            baseUrl = `http://127.0.0.1:${server.address().port}`;
            resolve();
        });
    });
});

test.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    closeDb();
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
});

test('All JS files pass Node syntax check', () => {
    const collectJs = dir => {
        let out = [];
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (entry.name === 'node_modules' || entry.name === '.git') continue;
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) out = out.concat(collectJs(full));
            else if (entry.name.endsWith('.js')) out.push(full);
        }
        return out;
    };
    const root = process.cwd();
    const files = [...collectJs(path.join(root, 'js')), ...collectJs(path.join(root, 'server'))];
    assert.ok(files.length >= 20);
    for (const file of files) {
        execFileSync(process.execPath, ['--check', file]);
    }
});

test('All HTML pages load 200, have zero inline scripts, and all local assets resolve 200', async () => {
    const pages = [
        '/index.html',
        '/pages/shop.html',
        '/pages/product.html?id=p001',
        '/pages/cart.html',
        '/pages/checkout.html',
        '/pages/order-success.html',
        '/pages/about.html',
        '/pages/contact.html',
        '/pages/login.html',
        '/pages/furniture.html',
        '/pages/electronics.html',
        '/pages/search.html',
        '/pages/delivery.html',
        '/pages/returns.html',
        '/pages/faq.html',
        '/pages/privacy.html',
        '/pages/terms.html',
        '/pages/admin-login.html'
    ];

    const checkedAssets = new Set();
    for (const page of pages) {
        const res = await fetch(`${baseUrl}${page}`);
        assert.equal(res.status, 200, `Expected 200 for ${page}`);
        const html = await res.text();

        // Ensure zero inline <script> bodies (strict CSP compatibility)
        const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
        assert.equal(inlineScripts.length, 0, `Unexpected inline <script> in ${page}`);

        // Ensure public customer pages never expose links to admin-login
        if (!page.includes('admin')) {
            assert.equal(html.includes('admin-login'), false, `Public page ${page} must not expose admin-login link`);
        }

        // Verify all local script src & stylesheet href assets load 200
        const refs = [
            ...[...html.matchAll(/<script[^>]+src="(\/[^"]+)"/gi)].map(m => m[1]),
            ...[...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="(\/[^"]+)"/gi)].map(m => m[1])
        ];
        for (const asset of refs) {
            if (checkedAssets.has(asset)) continue;
            checkedAssets.add(asset);
            const assetRes = await fetch(`${baseUrl}${asset}`);
            assert.equal(assetRes.status, 200, `Asset ${asset} referenced by ${page} failed`);
        }
    }

    // Also verify authenticated /pages/admin.html and its assets
    const meRes = await fetch(`${baseUrl}/api/auth/me`);
    const setCookies = meRes.headers.getSetCookie();
    const csrfCookie = setCookies.find(c => c.startsWith('fr_csrf=')).split(';')[0];
    const csrfVal = csrfCookie.split('=')[1];
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Cookie: csrfCookie,
            'X-CSRF-Token': csrfVal
        },
        body: JSON.stringify({
            email: 'super2@test.local',
            password: 'SuperSecretPassword!2',
            scope: 'admin'
        })
    });
    assert.equal(loginRes.status, 200);
    const sessionCookie = loginRes.headers.getSetCookie().find(c => c.startsWith('fr_session=')).split(';')[0];

    const adminHtmlRes = await fetch(`${baseUrl}/pages/admin.html`, {
        headers: { Cookie: sessionCookie }
    });
    assert.equal(adminHtmlRes.status, 200);
    const adminHtml = await adminHtmlRes.text();
    assert.equal([...adminHtml.matchAll(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi)].length, 0);
    const adminCssRes = await fetch(`${baseUrl}/css/admin.css`);
    assert.equal(adminCssRes.status, 200);
    const adminJsRes = await fetch(`${baseUrl}/js/pages/admin.js`);
    assert.equal(adminJsRes.status, 200);
});
