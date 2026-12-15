import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roomstore-test-'));
process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = path.join(tmpDir, 'test.db');
process.env.UPLOAD_DIR = path.join(tmpDir, 'uploads');
process.env.ADMIN_INITIAL_EMAIL = 'super@test.local';
process.env.ADMIN_INITIAL_PASSWORD = 'SuperSecretPassword!1';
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
            const addr = server.address();
            baseUrl = `http://127.0.0.1:${addr.port}`;
            resolve();
        });
    });
});

test.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    closeDb();
    try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch { /* ignore */ }
});

class CookieClient {
    constructor() {
        this.cookies = new Map();
    }
    _storeCookies(res) {
        const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
        for (const raw of setCookie) {
            const [pair] = raw.split(';');
            const eq = pair.indexOf('=');
            if (eq > 0) {
                const k = pair.slice(0, eq).trim();
                const v = pair.slice(eq + 1).trim();
                if (!v) this.cookies.delete(k);
                else this.cookies.set(k, v);
            }
        }
    }
    _cookieHeader() {
        return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    async req(urlPath, options = {}) {
        const method = (options.method || 'GET').toUpperCase();
        const headers = { ...(options.headers || {}) };
        const cookieStr = this._cookieHeader();
        if (cookieStr) headers.Cookie = cookieStr;
        if (!['GET', 'HEAD'].includes(method) && !options.skipCsrf) {
            const csrf = this.cookies.get('fr_csrf');
            if (csrf) headers['X-CSRF-Token'] = csrf;
        }
        let body = options.body;
        if (body && !(body instanceof FormData) && typeof body === 'object') {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(body);
        }
        const res = await fetch(`${baseUrl}${urlPath}`, {
            method,
            headers,
            body,
            redirect: options.redirect || 'manual'
        });
        this._storeCookies(res);
        const ct = res.headers.get('content-type') || '';
        const data = ct.includes('application/json') ? await res.json() : await res.text();
        return { status: res.status, headers: res.headers, data };
    }
}

test('Public health, bootstrap, SEO, and product filtering/search work', async () => {
    const client = new CookieClient();

    const health = await client.req('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    const boot = await client.req('/api/bootstrap');
    assert.equal(boot.status, 200);
    assert.ok(boot.data.theme?.colors?.headerBackground);
    assert.ok(boot.data.categories.length >= 9);
    assert.ok(boot.data.sections.length >= 5);
    const heroSection = boot.data.sections.find(s => s.key === 'hero');
    assert.equal(heroSection?.config?.slides?.length, 4);

    const robots = await client.req('/robots.txt');
    assert.equal(robots.status, 200);
    assert.equal(robots.data.includes('admin'), false);
    assert.match(robots.data, /Disallow: \/api\//);

    const sitemap = await client.req('/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.data, /<urlset/);

    // Alias + typo search
    const sofaSearch = await client.req('/api/products?q=couch&limit=5');
    assert.equal(sofaSearch.status, 200);
    assert.ok(sofaSearch.data.products.length > 0);

    // Price sort & pagination
    const sorted = await client.req('/api/products?department=electronics&sort=price-low&limit=6');
    assert.equal(sorted.status, 200);
    assert.ok(sorted.data.products.length > 1);
    assert.ok(sorted.data.products[0].price <= sorted.data.products[1].price);

    // Single product + related
    const detail = await client.req('/api/products/p001');
    assert.equal(detail.status, 200);
    assert.equal(detail.data.product.id, 'p001');
    assert.ok(detail.data.related.length > 0);

    // SQLi attempt safely returns 404
    const sqli = await client.req("/api/products/' OR '1'='1");
    assert.equal(sqli.status, 404);
});

test('Security guards block unauthorized admin access and CSRF bypass', async () => {
    const anon = new CookieClient();
    const adminPage = await anon.req('/pages/admin.html');
    assert.equal(adminPage.status, 302);
    assert.match(adminPage.headers.get('location') || '', /admin-login\.html/);

    const unauthApi = await anon.req('/api/admin/overview');
    assert.equal(unauthApi.status, 401);

    // Register customer & test RBAC
    await anon.req('/api/auth/me'); // obtain CSRF cookie
    const reg = await anon.req('/api/auth/register', {
        method: 'POST',
        body: { name: 'Test Customer', email: 'cust@test.local', phone: '+251911223344', password: 'CustomerPass!1' }
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, 'customer');

    const custToAdmin = await anon.req('/api/admin/overview');
    assert.equal(custToAdmin.status, 403);

    // Missing CSRF check on authenticated POST
    const noCsrf = await anon.req('/api/customer/wishlist/p001', { method: 'POST', body: {}, skipCsrf: true });
    assert.equal(noCsrf.status, 403);

    // Valid wishlist + cart sync
    const addWish = await anon.req('/api/customer/wishlist/p001', { method: 'POST', body: {} });
    assert.equal(addWish.status, 201);
    const wishList = await anon.req('/api/customer/wishlist');
    assert.equal(wishList.data.items.length, 1);

    const cartSync = await anon.req('/api/customer/cart', {
        method: 'PUT',
        body: { items: [{ id: 'p001', qty: 2 }], mode: 'replace' }
    });
    assert.equal(cartSync.status, 200);
    assert.equal(cartSync.data.items[0].qty, 2);
});

test('Purchase request, contact inquiry, and newsletter work end-to-end', async () => {
    const client = new CookieClient();
    const pr = await client.req('/api/inquiries', {
        method: 'POST',
        body: {
            type: 'purchase_request',
            customerName: 'Abebe Bikila',
            customerPhone: '+251911223355',
            customerEmail: 'abebe@test.local',
            city: 'Addis Ababa',
            deliveryAddress: 'Bole Medhanialem',
            items: [{ productId: 'p001', quantity: 2, unitPrice: 1 }] // tampered unitPrice must be ignored!
        }
    });
    assert.equal(pr.status, 201);
    assert.ok(pr.data.referenceCode.startsWith('FR-'));
    // p001 price is 48500 -> 2 * 48500 = 97000
    assert.equal(pr.data.totalEstimated, 97000);

    const nl = await client.req('/api/newsletter', {
        method: 'POST',
        body: { email: 'news@test.local' }
    });
    assert.equal(nl.status, 201);
});

test('Admin authentication, RBAC, CRUD, upload validation, and Theme Customization Acceptance Test', async () => {
    const admin = new CookieClient();
    await admin.req('/api/auth/me');
    const login = await admin.req('/api/auth/login', {
        method: 'POST',
        body: { email: 'super@test.local', password: 'SuperSecretPassword!1', scope: 'admin' }
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.role, 'super_admin');

    // Create Staff Admin and verify Super Admin restriction
    const createStaff = await admin.req('/api/admin/staff', {
        method: 'POST',
        body: { name: 'Staff Helper', email: 'staff@test.local', password: 'StaffPassword!1', role: 'staff_admin' }
    });
    assert.equal(createStaff.status, 201);

    const staffClient = new CookieClient();
    await staffClient.req('/api/auth/me');
    await staffClient.req('/api/auth/login', {
        method: 'POST',
        body: { email: 'staff@test.local', password: 'StaffPassword!1', scope: 'admin' }
    });
    const staffToSettings = await staffClient.req('/api/admin/settings', { method: 'PUT', body: { general: { businessName: 'Hack' } } });
    assert.equal(staffToSettings.status, 403);

    // Reject disguised text upload claiming image/png
    const fakeForm = new FormData();
    fakeForm.append('images', new Blob(['not-a-real-png'], { type: 'image/png' }), 'evil.png');
    const badUpload = await admin.req('/api/admin/media/upload', { method: 'POST', body: fakeForm });
    assert.equal(badUpload.status, 400);

    // Valid PNG magic-byte upload succeeds
    const pngBytes = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D]);
    const validForm = new FormData();
    validForm.append('images', new Blob([pngBytes], { type: 'image/png' }), 'sofa.png');
    const goodUpload = await admin.req('/api/admin/media/upload', { method: 'POST', body: validForm });
    assert.equal(goodUpload.status, 201);
    const uploadedUrl = goodUpload.data.assets[0].url;
    assert.ok(uploadedUrl.startsWith('/uploads/'));

    // Category safe delete protection
    const catsRes = await admin.req('/api/admin/categories');
    const sofaCat = catsRes.data.categories.find(c => c.slug === 'sofa');
    const delNonEmpty = await admin.req(`/api/admin/categories/${sofaCat.id}`, { method: 'DELETE' });
    assert.equal(delNonEmpty.status, 409);

    // Product Create -> Update -> Archive -> Delete
    const createdProd = await admin.req('/api/admin/products', {
        method: 'POST',
        body: {
            name: 'Test Custom Walnut Chair',
            categoryId: sofaCat.id,
            room: 'living',
            price: 19900,
            stockQty: 5,
            isAvailable: true,
            images: [uploadedUrl],
            specifications: [{ key: 'Wood', value: 'Walnut' }]
        }
    });
    assert.equal(createdProd.status, 201);
    const pid = createdProd.data.product.id;

    const updatedProd = await admin.req(`/api/admin/products/${pid}`, {
        method: 'PUT',
        body: {
            name: 'Test Custom Walnut Chair v2',
            categoryId: sofaCat.id,
            room: 'living',
            price: 21500,
            stockQty: 4,
            isAvailable: true,
            images: [uploadedUrl]
        }
    });
    assert.equal(updatedProd.status, 200);
    assert.equal(updatedProd.data.product.price, 21500);

    await admin.req(`/api/admin/products/${pid}/archive`, { method: 'PATCH', body: { archived: true } });
    const publicCheck = await admin.req(`/api/products/${pid}`);
    assert.equal(publicCheck.status, 404);
    await admin.req(`/api/admin/products/${pid}`, { method: 'DELETE' });

    // Admin can customize the exact number of hero slides (1..10)
    const contentRes = await admin.req('/api/admin/content');
    const sections = contentRes.data.sections;
    const heroSec = sections.find(s => s.sectionKey === 'hero');
    heroSec.config.slides = heroSec.config.slides.slice(0, 2);
    const saveSections = await admin.req('/api/admin/content/sections', {
        method: 'PUT',
        body: { sections }
    });
    assert.equal(saveSections.status, 200);
    const bootTwoSlides = await new CookieClient().req('/api/bootstrap');
    assert.equal(bootTwoSlides.data.sections.find(s => s.key === 'hero')?.config?.slides?.length, 2);

    // Reject unsafe javascript: URL in navigation
    const badNav = await admin.req('/api/admin/navigation', {
        method: 'PUT',
        body: { items: [{ location: 'header', label: 'XSS', destination: 'javascript:alert(1)' }] }
    });
    assert.equal(badNav.status, 400);

    // MANDATORY THEME CUSTOMIZATION ACCEPTANCE TEST
    const themeRes = await admin.req('/api/admin/theme');
    const customTheme = structuredClone(themeRes.data.draft);
    customTheme.colors.headerBackground = '#1B3B2B';
    customTheme.colors.primaryButtonBackground = '#E67E22';
    customTheme.colors.footerBackground = '#0F1F17';
    customTheme.typography.bodyFont = 'DM Sans';

    // Save draft -> published storefront must remain unchanged
    const saveDraft = await admin.req('/api/admin/theme/draft', { method: 'PUT', body: { theme: customTheme } });
    assert.equal(saveDraft.status, 200);

    const guestBeforePublish = await new CookieClient().req('/api/bootstrap');
    assert.equal(guestBeforePublish.data.theme.colors.headerBackground, '#191919');

    // Admin preview mode sees draft
    const adminPreview = await admin.req('/api/bootstrap?themePreview=draft');
    assert.equal(adminPreview.data.theme.colors.headerBackground, '#1B3B2B');

    // Publish theme -> customer storefront immediately receives updated theme
    const pubRes = await admin.req('/api/admin/theme/publish', { method: 'POST', body: { theme: customTheme } });
    assert.equal(pubRes.status, 200);

    const guestAfterPublish = await new CookieClient().req('/api/bootstrap');
    assert.equal(guestAfterPublish.data.theme.colors.headerBackground, '#1B3B2B');
    assert.equal(guestAfterPublish.data.theme.colors.primaryButtonBackground, '#E67E22');
    assert.equal(guestAfterPublish.data.theme.colors.footerBackground, '#0F1F17');
    assert.equal(guestAfterPublish.data.theme.typography.bodyFont, 'DM Sans');

    // Restore default theme
    const restoreRes = await admin.req('/api/admin/theme/restore-default', { method: 'POST', body: { publish: true } });
    assert.equal(restoreRes.status, 200);

    const guestAfterRestore = await new CookieClient().req('/api/bootstrap');
    assert.equal(guestAfterRestore.data.theme.colors.headerBackground, '#191919');
    assert.equal(guestAfterRestore.data.theme.typography.bodyFont, 'Inter');
});
