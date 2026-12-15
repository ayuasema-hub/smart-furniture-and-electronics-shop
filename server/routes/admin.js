import express from 'express';
import { config } from '../config.js';
import { getDb, withTransaction } from '../db/connection.js';
import {
    recordAuditLog,
    requireAdmin,
    requireSuperAdmin,
    verifyCsrf
} from '../middleware/auth.js';
import { persistValidatedImage, uploadMiddleware } from '../middleware/upload.js';
import {
    generateToken,
    hashPassword,
    isSafeInternalOrHttpsUrl,
    isValidEmail,
    removeFileIfExists,
    safeResolveUploadPath,
    sanitizeText,
    slugify
} from '../utils/security.js';
import { ALLOWED_FONTS, DEFAULT_THEME, validateAndNormalizeTheme } from '../utils/theme.js';
import { hydrateProducts } from './public.js';

const router = express.Router();
router.use(requireAdmin);
router.use(verifyCsrf);

function parseJsonSafe(str, fallback) {
    try { return JSON.parse(str); } catch { return fallback; }
}

// ==========================================
// OVERVIEW
// ==========================================
router.get('/overview', (req, res) => {
    const db = getDb();

    const prodStats = db.prepare(`
        SELECT
            COUNT(*) AS totalAll,
            SUM(CASE WHEN is_archived = 0 THEN 1 ELSE 0 END) AS activeTotal,
            SUM(CASE WHEN is_archived = 0 AND is_available = 1 AND stock_qty > 0 THEN 1 ELSE 0 END) AS availableCount,
            SUM(CASE WHEN is_archived = 0 AND (is_available = 0 OR stock_qty = 0) THEN 1 ELSE 0 END) AS unavailableCount,
            SUM(CASE WHEN is_archived = 1 THEN 1 ELSE 0 END) AS archivedCount,
            SUM(CASE WHEN is_archived = 0 AND is_featured = 1 THEN 1 ELSE 0 END) AS featuredCount,
            SUM(CASE WHEN is_archived = 0 AND is_promotional = 1 THEN 1 ELSE 0 END) AS promoCount
        FROM products
    `).get();

    const categoryCount = db.prepare('SELECT COUNT(*) AS count FROM categories').get().count;
    const customerCount = db.prepare(`
        SELECT COUNT(*) AS count FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'customer'
    `).get().count;
    const subscriberCount = db.prepare("SELECT COUNT(*) AS count FROM newsletter_subscribers WHERE status = 'subscribed'").get().count;

    const inquiryStats = db.prepare(`
        SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN type = 'purchase_request' THEN 1 ELSE 0 END) AS purchaseRequests,
            SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS statusNew,
            SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) AS statusContacted,
            SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS statusInProgress,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS statusCompleted,
            SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS statusCancelled
        FROM inquiries
    `).get();

    const byCategory = db.prepare(`
        SELECT c.id, c.name, c.slug, c.department, COUNT(CASE WHEN p.is_archived = 0 THEN 1 END) AS productCount
        FROM categories c
        LEFT JOIN products p ON p.category_id = c.id
        GROUP BY c.id
        ORDER BY c.sort_order ASC
    `).all();

    const recentInquiries = db.prepare(`
        SELECT id, reference_code, type, customer_name, customer_phone, customer_email, status, total_estimated, created_at
        FROM inquiries
        ORDER BY created_at DESC
        LIMIT 8
    `).all();

    const recentAudit = db.prepare(`
        SELECT id, actor_email, action, entity_type, entity_id, created_at
        FROM audit_logs
        ORDER BY created_at DESC
        LIMIT 10
    `).all();

    const dailyInquiries = db.prepare(`
        SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count
        FROM inquiries
        WHERE created_at >= datetime('now', '-14 days')
        GROUP BY substr(created_at, 1, 10)
        ORDER BY day ASC
    `).all();

    res.json({
        metrics: {
            totalProducts: Number(prodStats.activeTotal || 0),
            availableProducts: Number(prodStats.availableCount || 0),
            unavailableProducts: Number(prodStats.unavailableCount || 0),
            archivedProducts: Number(prodStats.archivedCount || 0),
            featuredProducts: Number(prodStats.featuredCount || 0),
            promotionalProducts: Number(prodStats.promoCount || 0),
            categories: Number(categoryCount || 0),
            customers: Number(customerCount || 0),
            subscribers: Number(subscriberCount || 0),
            totalInquiries: Number(inquiryStats.total || 0),
            purchaseRequests: Number(inquiryStats.purchaseRequests || 0),
            newInquiries: Number(inquiryStats.statusNew || 0),
            inProgressInquiries: Number(inquiryStats.statusInProgress || 0),
            completedInquiries: Number(inquiryStats.statusCompleted || 0)
        },
        inquiryStatusBreakdown: {
            new: Number(inquiryStats.statusNew || 0),
            contacted: Number(inquiryStats.statusContacted || 0),
            in_progress: Number(inquiryStats.statusInProgress || 0),
            completed: Number(inquiryStats.statusCompleted || 0),
            cancelled: Number(inquiryStats.statusCancelled || 0)
        },
        byCategory,
        recentInquiries,
        recentAudit,
        dailyInquiries
    });
});

// ==========================================
// PRODUCTS MANAGEMENT
// ==========================================
router.get('/products', (req, res) => {
    const db = getDb();
    const q = sanitizeText(req.query.q || '', 120).toLowerCase();
    const archivedFilter = req.query.archived === '1' ? 1 : req.query.archived === 'all' ? null : 0;
    const categoryId = Number(req.query.categoryId);

    const where = [];
    const params = [];
    if (archivedFilter !== null) {
        where.push('p.is_archived = ?');
        params.push(archivedFilter);
    }
    if (Number.isInteger(categoryId) && categoryId > 0) {
        where.push('p.category_id = ?');
        params.push(categoryId);
    }
    if (q) {
        where.push('(LOWER(p.name) LIKE ? OR LOWER(p.id) LIKE ? OR LOWER(p.brand) LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db.prepare(`
        SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.department
        FROM products p
        JOIN categories c ON c.id = p.category_id
        ${whereSql}
        ORDER BY p.sort_order ASC, p.created_at DESC
    `).all(...params);

    res.json({ products: hydrateProducts(db, rows) });
});

function validateProductPayload(db, body, isUpdate = false, existingId = null) {
    const name = sanitizeText(body?.name, 160);
    const brand = sanitizeText(body?.brand || 'Furniture Roomstore Collection', 100);
    const categoryId = Number(body?.categoryId);
    const room = sanitizeText(body?.room || 'living', 50).toLowerCase();
    const price = Number(body?.price);
    const oldPriceRaw = body?.oldPrice !== undefined && body?.oldPrice !== null && body?.oldPrice !== '' ? Number(body.oldPrice) : null;
    const stockQty = Math.max(0, Math.floor(Number(body?.stockQty ?? 0)));
    const isAvailable = body?.isAvailable === undefined ? (stockQty > 0 ? 1 : 0) : (body.isAvailable ? 1 : 0);
    const isFeatured = body?.isFeatured ? 1 : 0;
    const isNewArrival = body?.isNewArrival ? 1 : 0;
    const isPromotional = body?.isPromotional ? 1 : 0;
    const sortOrder = Math.max(0, Math.floor(Number(body?.sortOrder ?? 100)));
    const shortDescription = sanitizeText(body?.shortDescription || '', 260);
    const description = sanitizeText(body?.description || '', 4000);

    if (name.length < 2) return { error: 'Product name must be at least 2 characters.' };
    if (!Number.isFinite(price) || price <= 0 || price > 100000000) return { error: 'Price must be a positive number.' };
    if (oldPriceRaw !== null && (!Number.isFinite(oldPriceRaw) || oldPriceRaw < 0)) return { error: 'Compare-at price must be valid.' };
    if (isPromotional && (!oldPriceRaw || oldPriceRaw <= price)) {
        return { error: 'Promotional products require an old price higher than the current price.' };
    }

    const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
    if (!cat) return { error: 'Please select a valid category.' };

    const images = (Array.isArray(body?.images) ? body.images : [])
        .map(u => String(u || '').trim())
        .filter(u => isSafeInternalOrHttpsUrl(u, true))
        .slice(0, 10);

    const specifications = (Array.isArray(body?.specifications) ? body.specifications : [])
        .map(s => ({
            key: sanitizeText(s?.key, 80),
            value: sanitizeText(s?.value, 240)
        }))
        .filter(s => s.key && s.value)
        .slice(0, 30);

    const features = (Array.isArray(body?.features) ? body.features : [])
        .map(f => sanitizeText(f, 180))
        .filter(Boolean)
        .slice(0, 15);

    let slug = sanitizeText(body?.slug || slugify(name), 90);
    if (!slug) slug = slugify(name);
    const slugConflict = db.prepare('SELECT id FROM products WHERE slug = ? AND id != ?').get(slug, existingId || '');
    if (slugConflict) {
        slug = `${slug}-${generateToken(2)}`;
    }

    return {
        data: {
            slug, name, brand, categoryId, room, price, oldPrice: oldPriceRaw,
            isPromotional, isFeatured, isNewArrival, isAvailable, stockQty,
            shortDescription: shortDescription || description.slice(0, 160),
            description, features, images, specifications, sortOrder
        }
    };
}

router.post('/products', (req, res) => {
    const db = getDb();
    const parsed = validateProductPayload(db, req.body, false);
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const d = parsed.data;
    const id = `p-${Date.now().toString(36)}-${generateToken(2)}`;

    withTransaction(db, () => {
        db.prepare(`
            INSERT INTO products (
                id, slug, name, brand, category_id, room, price, old_price,
                is_promotional, is_featured, is_new_arrival, is_available, is_archived,
                stock_qty, short_description, description, features_json, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
        `).run(
            id, d.slug, d.name, d.brand, d.categoryId, d.room, d.price, d.oldPrice,
            d.isPromotional, d.isFeatured, d.isNewArrival, d.isAvailable,
            d.stockQty, d.shortDescription, d.description, JSON.stringify(d.features), d.sortOrder
        );

        const insImg = db.prepare('INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
        d.images.forEach((url, idx) => insImg.run(id, url, d.name, idx === 0 ? 1 : 0, idx));

        const insSpec = db.prepare('INSERT INTO product_specifications (product_id, spec_key, spec_value, sort_order) VALUES (?, ?, ?, ?)');
        d.specifications.forEach((s, idx) => insSpec.run(id, s.key, s.value, idx));
    });

    recordAuditLog(db, req, 'product.create', 'product', id, { name: d.name, price: d.price });
    const row = db.prepare(`
        SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.department
        FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?
    `).get(id);
    res.status(201).json({ product: hydrateProducts(db, [row])[0] });
});

router.put('/products/:id', (req, res) => {
    const db = getDb();
    const id = sanitizeText(req.params.id, 60);
    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Product not found.' });

    const parsed = validateProductPayload(db, req.body, true, id);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const d = parsed.data;

    withTransaction(db, () => {
        db.prepare(`
            UPDATE products SET
                slug = ?, name = ?, brand = ?, category_id = ?, room = ?, price = ?, old_price = ?,
                is_promotional = ?, is_featured = ?, is_new_arrival = ?, is_available = ?,
                stock_qty = ?, short_description = ?, description = ?, features_json = ?,
                sort_order = ?, updated_at = datetime('now')
            WHERE id = ?
        `).run(
            d.slug, d.name, d.brand, d.categoryId, d.room, d.price, d.oldPrice,
            d.isPromotional, d.isFeatured, d.isNewArrival, d.isAvailable,
            d.stockQty, d.shortDescription, d.description, JSON.stringify(d.features),
            d.sortOrder, id
        );

        db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
        const insImg = db.prepare('INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
        d.images.forEach((url, idx) => insImg.run(id, url, d.name, idx === 0 ? 1 : 0, idx));

        db.prepare('DELETE FROM product_specifications WHERE product_id = ?').run(id);
        const insSpec = db.prepare('INSERT INTO product_specifications (product_id, spec_key, spec_value, sort_order) VALUES (?, ?, ?, ?)');
        d.specifications.forEach((s, idx) => insSpec.run(id, s.key, s.value, idx));
    });

    recordAuditLog(db, req, 'product.update', 'product', id, { name: d.name, price: d.price });
    const row = db.prepare(`
        SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.department
        FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?
    `).get(id);
    res.json({ product: hydrateProducts(db, [row])[0] });
});

router.patch('/products/:id/archive', (req, res) => {
    const db = getDb();
    const id = sanitizeText(req.params.id, 60);
    const archived = req.body?.archived ? 1 : 0;
    const resUpd = db.prepare("UPDATE products SET is_archived = ?, updated_at = datetime('now') WHERE id = ?").run(archived, id);
    if (!resUpd.changes) return res.status(404).json({ error: 'Product not found.' });
    recordAuditLog(db, req, archived ? 'product.archive' : 'product.restore', 'product', id, {});
    res.json({ ok: true, isArchived: Boolean(archived) });
});

router.delete('/products/:id', (req, res) => {
    const db = getDb();
    const id = sanitizeText(req.params.id, 60);
    const existing = db.prepare('SELECT id, name FROM products WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Product not found.' });

    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    recordAuditLog(db, req, 'product.delete', 'product', id, { name: existing.name });
    res.json({ ok: true });
});

// ==========================================
// CATEGORIES MANAGEMENT
// ==========================================
router.get('/categories', (req, res) => {
    const db = getDb();
    const categories = db.prepare(`
        SELECT c.*, COUNT(CASE WHEN p.is_archived = 0 THEN 1 END) AS productCount,
               COUNT(p.id) AS totalProductCount
        FROM categories c
        LEFT JOIN products p ON p.category_id = c.id
        GROUP BY c.id
        ORDER BY c.sort_order ASC, c.id ASC
    `).all();
    res.json({ categories });
});

router.post('/categories', (req, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 80);
    const department = ['furniture', 'electronics'].includes(req.body?.department) ? req.body.department : 'furniture';
    const description = sanitizeText(req.body?.description || '', 500);
    const imageUrl = String(req.body?.imageUrl || '').trim();
    const isVisible = req.body?.isVisible === false ? 0 : 1;
    const sortOrder = Math.max(0, Math.floor(Number(req.body?.sortOrder ?? 10)));
    let slug = sanitizeText(req.body?.slug || slugify(name), 60);

    if (name.length < 2) return res.status(400).json({ error: 'Category name is required.' });
    if (imageUrl && !isSafeInternalOrHttpsUrl(imageUrl, true)) return res.status(400).json({ error: 'Invalid category image URL.' });
    if (!slug) slug = slugify(name);

    const conflict = db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug);
    if (conflict) return res.status(409).json({ error: 'A category with this slug already exists.' });

    const r = db.prepare(`
        INSERT INTO categories (slug, name, department, description, image_url, is_visible, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(slug, name, department, description, imageUrl, isVisible, sortOrder);

    const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(r.lastInsertRowid);
    recordAuditLog(db, req, 'category.create', 'category', cat.id, { name });
    res.status(201).json({ category: cat });
});

router.put('/categories/:id', (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Category not found.' });

    const name = sanitizeText(req.body?.name, 80);
    const department = ['furniture', 'electronics'].includes(req.body?.department) ? req.body.department : existing.department;
    const description = sanitizeText(req.body?.description ?? existing.description, 500);
    const imageUrl = String(req.body?.imageUrl ?? existing.image_url).trim();
    const isVisible = req.body?.isVisible === undefined ? existing.is_visible : (req.body.isVisible ? 1 : 0);
    const sortOrder = req.body?.sortOrder === undefined ? existing.sort_order : Math.max(0, Math.floor(Number(req.body.sortOrder)));

    if (name.length < 2) return res.status(400).json({ error: 'Category name is required.' });
    if (imageUrl && !isSafeInternalOrHttpsUrl(imageUrl, true)) return res.status(400).json({ error: 'Invalid category image URL.' });

    db.prepare(`
        UPDATE categories
        SET name = ?, department = ?, description = ?, image_url = ?, is_visible = ?, sort_order = ?, updated_at = datetime('now')
        WHERE id = ?
    `).run(name, department, description, imageUrl, isVisible, sortOrder, id);

    recordAuditLog(db, req, 'category.update', 'category', id, { name });
    res.json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(id) });
});

router.post('/categories/reorder', (req, res) => {
    const db = getDb();
    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(Number).filter(Number.isInteger) : [];
    withTransaction(db, () => {
        const stmt = db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?');
        orderedIds.forEach((id, idx) => stmt.run(idx + 1, id));
    });
    recordAuditLog(db, req, 'category.reorder', 'category', 'all', { orderedIds });
    res.json({ ok: true });
});

router.delete('/categories/:id', (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!cat) return res.status(404).json({ error: 'Category not found.' });

    const count = db.prepare('SELECT COUNT(*) AS count FROM products WHERE category_id = ?').get(id).count;
    const reassignTo = req.query.reassignTo ? Number(req.query.reassignTo) : null;

    if (count > 0 && !reassignTo) {
        return res.status(409).json({
            error: `Cannot delete "${cat.name}" because ${count} product(s) belong to it. Reassign those products to another category first.`
        });
    }

    withTransaction(db, () => {
        if (count > 0 && reassignTo) {
            if (reassignTo === id) throw new Error('Cannot reassign to the same category.');
            const target = db.prepare('SELECT id FROM categories WHERE id = ?').get(reassignTo);
            if (!target) throw new Error('Target category for reassignment does not exist.');
            db.prepare('UPDATE products SET category_id = ? WHERE category_id = ?').run(reassignTo, id);
        }
        db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    });

    recordAuditLog(db, req, 'category.delete', 'category', id, { name: cat.name, reassignedTo: reassignTo });
    res.json({ ok: true });
});

// ==========================================
// MEDIA UPLOADS
// ==========================================
router.get('/media', (req, res) => {
    const db = getDb();
    const assets = db.prepare('SELECT * FROM media_assets ORDER BY created_at DESC LIMIT 200').all();
    res.json({ assets });
});

router.post('/media/upload', (req, res) => {
    uploadMiddleware.array('images', 6)(req, res, err => {
        if (err) {
            return res.status(400).json({ error: err.message || 'Upload failed.' });
        }
        const files = req.files || [];
        if (!files.length) {
            return res.status(400).json({ error: 'No image file provided.' });
        }
        const db = getDb();
        const uploaded = [];
        try {
            for (const file of files) {
                const saved = persistValidatedImage(file);
                const r = db.prepare(`
                    INSERT INTO media_assets (filename, original_name, mime_type, size_bytes, url, uploaded_by)
                    VALUES (?, ?, ?, ?, ?, ?)
                `).run(saved.filename, saved.originalName, saved.mimeType, saved.sizeBytes, saved.url, req.user.id);
                uploaded.push({ id: Number(r.lastInsertRowid), ...saved });
            }
            recordAuditLog(db, req, 'media.upload', 'media', uploaded.map(u => u.id).join(','), { count: uploaded.length });
            res.status(201).json({ assets: uploaded });
        } catch (validationErr) {
            res.status(400).json({ error: validationErr.message });
        }
    });
});

router.delete('/media/:id', (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const asset = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id);
    if (!asset) return res.status(404).json({ error: 'Media asset not found.' });

    try {
        const resolved = safeResolveUploadPath(config.uploadDir, asset.filename);
        removeFileIfExists(resolved);
    } catch {
        // Ignore path edge
    }
    db.prepare('DELETE FROM media_assets WHERE id = ?').run(id);
    recordAuditLog(db, req, 'media.delete', 'media', id, { filename: asset.filename });
    res.json({ ok: true });
});

// ==========================================
// CONTENT & HOMEPAGE SECTIONS MANAGEMENT
// ==========================================
router.get('/content', (req, res) => {
    const db = getDb();
    const settingsRows = db.prepare('SELECT key, value_json FROM website_settings').all();
    const settings = {};
    for (const row of settingsRows) settings[row.key] = parseJsonSafe(row.value_json, {});

    const sections = db.prepare('SELECT * FROM homepage_sections ORDER BY sort_order ASC').all().map(s => ({
        id: s.id,
        sectionKey: s.section_key,
        title: s.title,
        subtitle: s.subtitle,
        isEnabled: Boolean(s.is_enabled),
        sortOrder: s.sort_order,
        config: parseJsonSafe(s.config_json, {})
    }));

    res.json({ settings, sections });
});

router.put('/content/settings/:key', (req, res) => {
    const allowedKeys = new Set(['announcement', 'about', 'newsletter', 'policies']);
    const key = String(req.params.key || '');
    if (!allowedKeys.has(key)) {
        return res.status(400).json({ error: 'Unsupported content key.' });
    }
    const db = getDb();
    const value = req.body?.value;
    if (!value || typeof value !== 'object') {
        return res.status(400).json({ error: 'Valid JSON object payload is required.' });
    }

    // Validate any image or link URLs inside announcement/about
    if (key === 'announcement' && value.linkHref && !isSafeInternalOrHttpsUrl(value.linkHref, true)) {
        return res.status(400).json({ error: 'Invalid announcement link URL.' });
    }
    if (key === 'about') {
        if (value.bannerImage && !isSafeInternalOrHttpsUrl(value.bannerImage, true)) return res.status(400).json({ error: 'Invalid banner image URL.' });
        if (value.secondaryImage && !isSafeInternalOrHttpsUrl(value.secondaryImage, true)) return res.status(400).json({ error: 'Invalid secondary image URL.' });
    }

    db.prepare(`
        INSERT INTO website_settings (key, value_json, updated_at)
        VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
    `).run(key, JSON.stringify(value));

    recordAuditLog(db, req, 'content.update', 'website_settings', key, {});
    res.json({ ok: true, key, value });
});

router.put('/content/sections', (req, res) => {
    const db = getDb();
    const sections = Array.isArray(req.body?.sections) ? req.body.sections : [];
    if (!sections.length) return res.status(400).json({ error: 'Sections array is required.' });

    for (const s of sections) {
        const cfg = s.config || {};
        for (const urlField of ['imageUrl', 'primaryButtonHref', 'secondaryButtonHref', 'buttonHref', 'linkHref']) {
            if (cfg[urlField] && !isSafeInternalOrHttpsUrl(cfg[urlField], true)) {
                return res.status(400).json({ error: `Invalid URL in section "${s.sectionKey}" (${urlField}).` });
            }
        }
        if (Array.isArray(cfg.slides)) {
            if (cfg.slides.length < 1 || cfg.slides.length > 10) {
                return res.status(400).json({ error: 'Hero section must have between 1 and 10 slides.' });
            }
            for (const slide of cfg.slides) {
                for (const urlField of ['imageUrl', 'primaryButtonHref', 'secondaryButtonHref']) {
                    if (slide?.[urlField] && !isSafeInternalOrHttpsUrl(slide[urlField], true)) {
                        return res.status(400).json({ error: `Invalid URL in hero slide (${urlField}).` });
                    }
                }
            }
        }
    }

    withTransaction(db, () => {
        const stmt = db.prepare(`
            UPDATE homepage_sections
            SET title = ?, subtitle = ?, is_enabled = ?, sort_order = ?, config_json = ?, updated_at = datetime('now')
            WHERE section_key = ?
        `);
        sections.forEach((s, idx) => {
            stmt.run(
                sanitizeText(s.title, 200),
                sanitizeText(s.subtitle || '', 260),
                s.isEnabled ? 1 : 0,
                Number.isInteger(s.sortOrder) ? s.sortOrder : idx + 1,
                JSON.stringify(s.config || {}),
                sanitizeText(s.sectionKey, 60)
            );
        });
    });

    recordAuditLog(db, req, 'content.sections.update', 'homepage_sections', 'all', { count: sections.length });
    res.json({ ok: true });
});

// ==========================================
// NAVIGATION MANAGEMENT
// ==========================================
router.get('/navigation', (req, res) => {
    const db = getDb();
    const items = db.prepare('SELECT * FROM navigation_items ORDER BY location ASC, sort_order ASC, id ASC').all();
    res.json({ items });
});

router.put('/navigation', (req, res) => {
    const db = getDb();
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const allowedLocations = new Set(['header', 'footer_shop', 'footer_support', 'footer_company']);

    for (const item of items) {
        if (!allowedLocations.has(item.location)) {
            return res.status(400).json({ error: `Invalid navigation location: ${item.location}` });
        }
        const label = sanitizeText(item.label, 80);
        const dest = String(item.destination || '').trim();
        if (!label) return res.status(400).json({ error: 'Every navigation item requires a label.' });
        if (!isSafeInternalOrHttpsUrl(dest, true)) {
            return res.status(400).json({ error: `Invalid or unsafe destination URL for "${label}".` });
        }
    }

    withTransaction(db, () => {
        db.prepare('DELETE FROM navigation_items').run();
        const ins = db.prepare(`
            INSERT INTO navigation_items (location, label, destination, is_visible, sort_order, parent_key)
            VALUES (?, ?, ?, ?, ?, ?)
        `);
        items.forEach((item, idx) => {
            ins.run(
                item.location,
                sanitizeText(item.label, 80),
                String(item.destination).trim(),
                item.isVisible === false ? 0 : 1,
                Number.isInteger(item.sortOrder) ? item.sortOrder : idx + 1,
                sanitizeText(item.parentKey || '', 40)
            );
        });
    });

    recordAuditLog(db, req, 'navigation.update', 'navigation_items', 'all', { count: items.length });
    const updated = db.prepare('SELECT * FROM navigation_items ORDER BY location ASC, sort_order ASC, id ASC').all();
    res.json({ items: updated });
});

// ==========================================
// THEME CUSTOMIZATION CENTER
// ==========================================
router.get('/theme', (req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT status, config_json, updated_at, published_at FROM theme_configurations').all();
    const map = {};
    for (const r of rows) {
        map[r.status] = {
            config: validateAndNormalizeTheme(parseJsonSafe(r.config_json, DEFAULT_THEME)).theme,
            updatedAt: r.updated_at,
            publishedAt: r.published_at
        };
    }
    res.json({
        draft: map.draft?.config || DEFAULT_THEME,
        published: map.published?.config || DEFAULT_THEME,
        defaultTheme: DEFAULT_THEME,
        allowedFonts: ALLOWED_FONTS,
        meta: {
            draftUpdatedAt: map.draft?.updatedAt || null,
            publishedAt: map.published?.publishedAt || null
        }
    });
});

router.put('/theme/draft', (req, res) => {
    const db = getDb();
    const validation = validateAndNormalizeTheme(req.body?.theme, { strict: true });
    if (!validation.valid) {
        return res.status(400).json({ error: validation.errors.join('; ') });
    }
    const json = JSON.stringify(validation.theme);
    db.prepare(`
        INSERT INTO theme_configurations (status, config_json, updated_by, updated_at)
        VALUES ('draft', ?, ?, datetime('now'))
        ON CONFLICT(status) DO UPDATE SET config_json = excluded.config_json, updated_by = excluded.updated_by, updated_at = datetime('now')
    `).run(json, req.user.id);

    recordAuditLog(db, req, 'theme.draft.save', 'theme', 'draft', {});
    res.json({ draft: validation.theme });
});

router.post('/theme/publish', (req, res) => {
    const db = getDb();
    let themeToPublish;
    if (req.body?.theme) {
        const validation = validateAndNormalizeTheme(req.body.theme, { strict: true });
        if (!validation.valid) return res.status(400).json({ error: validation.errors.join('; ') });
        themeToPublish = validation.theme;
    } else {
        const draftRow = db.prepare("SELECT config_json FROM theme_configurations WHERE status = 'draft'").get();
        themeToPublish = validateAndNormalizeTheme(draftRow ? parseJsonSafe(draftRow.config_json, DEFAULT_THEME) : DEFAULT_THEME).theme;
    }

    const json = JSON.stringify(themeToPublish);
    const now = new Date().toISOString();
    withTransaction(db, () => {
        db.prepare(`
            INSERT INTO theme_configurations (status, config_json, updated_by, updated_at)
            VALUES ('draft', ?, ?, datetime('now'))
            ON CONFLICT(status) DO UPDATE SET config_json = excluded.config_json, updated_by = excluded.updated_by, updated_at = datetime('now')
        `).run(json, req.user.id);

        db.prepare(`
            INSERT INTO theme_configurations (status, config_json, updated_by, updated_at, published_at)
            VALUES ('published', ?, ?, datetime('now'), ?)
            ON CONFLICT(status) DO UPDATE SET config_json = excluded.config_json, updated_by = excluded.updated_by, updated_at = datetime('now'), published_at = excluded.published_at
        `).run(json, req.user.id, now);
    });

    recordAuditLog(db, req, 'theme.publish', 'theme', 'published', { headingFont: themeToPublish.typography.headingFont, bodyFont: themeToPublish.typography.bodyFont });
    res.json({ published: themeToPublish, draft: themeToPublish, publishedAt: now });
});

router.post('/theme/discard', (req, res) => {
    const db = getDb();
    const pubRow = db.prepare("SELECT config_json FROM theme_configurations WHERE status = 'published'").get();
    const published = validateAndNormalizeTheme(pubRow ? parseJsonSafe(pubRow.config_json, DEFAULT_THEME) : DEFAULT_THEME).theme;

    db.prepare(`
        UPDATE theme_configurations SET config_json = ?, updated_by = ?, updated_at = datetime('now')
        WHERE status = 'draft'
    `).run(JSON.stringify(published), req.user.id);

    recordAuditLog(db, req, 'theme.draft.discard', 'theme', 'draft', {});
    res.json({ draft: published, published });
});

router.post('/theme/restore-default', (req, res) => {
    const db = getDb();
    const publishImmediately = req.body?.publish !== false;
    const json = JSON.stringify(DEFAULT_THEME);
    const now = new Date().toISOString();

    withTransaction(db, () => {
        db.prepare(`
            UPDATE theme_configurations SET config_json = ?, updated_by = ?, updated_at = datetime('now')
            WHERE status = 'draft'
        `).run(json, req.user.id);
        if (publishImmediately) {
            db.prepare(`
                UPDATE theme_configurations SET config_json = ?, updated_by = ?, updated_at = datetime('now'), published_at = ?
                WHERE status = 'published'
            `).run(json, req.user.id, now);
        }
    });

    recordAuditLog(db, req, 'theme.restore_default', 'theme', publishImmediately ? 'published' : 'draft', {});
    res.json({ draft: DEFAULT_THEME, published: publishImmediately ? DEFAULT_THEME : undefined });
});

// ==========================================
// INQUIRIES & PURCHASE REQUESTS
// ==========================================
router.get('/inquiries', (req, res) => {
    const db = getDb();
    const status = sanitizeText(req.query.status || '', 30);
    const type = sanitizeText(req.query.type || '', 30);
    const q = sanitizeText(req.query.q || '', 120).toLowerCase();

    const where = [];
    const params = [];
    if (status && ['new', 'contacted', 'in_progress', 'completed', 'cancelled'].includes(status)) {
        where.push('status = ?');
        params.push(status);
    }
    if (type && ['purchase_request', 'product_inquiry', 'general_contact'].includes(type)) {
        where.push('type = ?');
        params.push(type);
    }
    if (q) {
        where.push('(LOWER(reference_code) LIKE ? OR LOWER(customer_name) LIKE ? OR LOWER(customer_email) LIKE ? OR LOWER(customer_phone) LIKE ? OR LOWER(subject) LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const inquiries = db.prepare(`SELECT * FROM inquiries ${whereSql} ORDER BY created_at DESC LIMIT 200`).all(...params);

    if (inquiries.length) {
        const ids = inquiries.map(i => i.id);
        const items = db.prepare(`SELECT * FROM inquiry_items WHERE inquiry_id IN (${ids.map(() => '?').join(',')})`).all(...ids);
        const itemMap = new Map();
        for (const it of items) {
            if (!itemMap.has(it.inquiry_id)) itemMap.set(it.inquiry_id, []);
            itemMap.get(it.inquiry_id).push(it);
        }
        inquiries.forEach(inq => { inq.items = itemMap.get(inq.id) || []; });
    }

    res.json({ inquiries });
});

router.patch('/inquiries/:id', (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Inquiry not found.' });

    const status = req.body?.status !== undefined ? sanitizeText(req.body.status, 30) : existing.status;
    if (!['new', 'contacted', 'in_progress', 'completed', 'cancelled'].includes(status)) {
        return res.status(400).json({ error: 'Invalid inquiry status.' });
    }
    const internalNotes = req.body?.internalNotes !== undefined
        ? sanitizeText(req.body.internalNotes, 3000)
        : existing.internal_notes;

    db.prepare(`
        UPDATE inquiries SET status = ?, internal_notes = ?, updated_at = datetime('now') WHERE id = ?
    `).run(status, internalNotes, id);

    recordAuditLog(db, req, 'inquiry.update', 'inquiry', id, { referenceCode: existing.reference_code, status });
    const updated = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(id);
    updated.items = db.prepare('SELECT * FROM inquiry_items WHERE inquiry_id = ?').all(id);
    res.json({ inquiry: updated });
});

// ==========================================
// CUSTOMERS & NEWSLETTER
// ==========================================
router.get('/customers', (req, res) => {
    const db = getDb();
    const q = sanitizeText(req.query.q || '', 120).toLowerCase();
    const where = ["r.name = 'customer'"];
    const params = [];
    if (q) {
        where.push('(LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.phone) LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    const customers = db.prepare(`
        SELECT u.id, u.name, u.email, u.phone, u.status, u.created_at, u.last_login_at,
               (SELECT COUNT(*) FROM inquiries i WHERE i.user_id = u.id) AS inquiryCount,
               (SELECT COUNT(*) FROM wishlists w WHERE w.user_id = u.id) AS wishlistCount
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE ${where.join(' AND ')}
        ORDER BY u.created_at DESC
        LIMIT 200
    `).all(...params);

    res.json({ customers });
});

router.patch('/customers/:id/status', (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const status = req.body?.status === 'suspended' ? 'suspended' : req.body?.status === 'active' ? 'active' : null;
    if (!status) return res.status(400).json({ error: 'Status must be active or suspended.' });

    const customer = db.prepare(`
        SELECT u.id, u.email, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?
    `).get(id);
    if (!customer || customer.role !== 'customer') {
        return res.status(404).json({ error: 'Customer not found.' });
    }

    db.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
    if (status === 'suspended') {
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    }
    recordAuditLog(db, req, 'customer.status', 'user', id, { email: customer.email, status });
    res.json({ ok: true, status });
});

router.get('/newsletter', (req, res) => {
    const db = getDb();
    const subscribers = db.prepare('SELECT id, email, status, created_at FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 500').all();
    res.json({ subscribers });
});

// ==========================================
// GENERAL SETTINGS & STAFF (SUPER ADMIN ONLY)
// ==========================================
router.get('/settings', (req, res) => {
    const db = getDb();
    const row = db.prepare("SELECT value_json FROM website_settings WHERE key = 'general'").get();
    res.json({ general: row ? parseJsonSafe(row.value_json, {}) : {} });
});

router.put('/settings', requireSuperAdmin, (req, res) => {
    const db = getDb();
    const g = req.body?.general;
    if (!g || typeof g !== 'object') return res.status(400).json({ error: 'Invalid settings payload.' });

    const businessName = sanitizeText(g.businessName, 100);
    if (businessName.length < 2) return res.status(400).json({ error: 'Business name is required.' });
    if (g.email && !isValidEmail(g.email)) return res.status(400).json({ error: 'Invalid business email address.' });
    if (g.logoUrl && !isSafeInternalOrHttpsUrl(g.logoUrl, true)) return res.status(400).json({ error: 'Invalid logo URL.' });
    if (g.faviconUrl && !isSafeInternalOrHttpsUrl(g.faviconUrl, true)) return res.status(400).json({ error: 'Invalid favicon URL.' });

    const cleaned = {
        businessName,
        tagline: sanitizeText(g.tagline || '', 160),
        logoUrl: String(g.logoUrl || '').trim(),
        faviconUrl: String(g.faviconUrl || '').trim(),
        email: sanitizeText(g.email || '', 254),
        phone: sanitizeText(g.phone || '', 40),
        whatsapp: sanitizeText(g.whatsapp || '', 40),
        address: sanitizeText(g.address || '', 240),
        businessHours: sanitizeText(g.businessHours || '', 160),
        currency: sanitizeText(g.currency || 'ETB', 10) || 'ETB',
        maintenanceMode: Boolean(g.maintenanceMode),
        maintenanceMessage: sanitizeText(g.maintenanceMessage || '', 400),
        socialLinks: {
            facebook: isSafeInternalOrHttpsUrl(g.socialLinks?.facebook || '', false) ? String(g.socialLinks.facebook).trim() : '',
            instagram: isSafeInternalOrHttpsUrl(g.socialLinks?.instagram || '', false) ? String(g.socialLinks.instagram).trim() : '',
            telegram: isSafeInternalOrHttpsUrl(g.socialLinks?.telegram || '', false) ? String(g.socialLinks.telegram).trim() : '',
            tiktok: isSafeInternalOrHttpsUrl(g.socialLinks?.tiktok || '', false) ? String(g.socialLinks.tiktok).trim() : ''
        },
        seo: {
            siteTitle: sanitizeText(g.seo?.siteTitle || businessName, 120),
            metaDescription: sanitizeText(g.seo?.metaDescription || '', 300)
        }
    };

    db.prepare(`
        INSERT INTO website_settings (key, value_json, updated_at)
        VALUES ('general', ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
    `).run(JSON.stringify(cleaned));

    recordAuditLog(db, req, 'settings.general.update', 'website_settings', 'general', { businessName: cleaned.businessName, maintenanceMode: cleaned.maintenanceMode });
    res.json({ general: cleaned });
});

router.get('/staff', requireSuperAdmin, (req, res) => {
    const db = getDb();
    const staff = db.prepare(`
        SELECT u.id, u.name, u.email, u.phone, u.status, u.created_at, u.last_login_at, r.name AS role
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE r.name IN ('super_admin', 'staff_admin')
        ORDER BY r.name DESC, u.created_at ASC
    `).all();
    res.json({ staff });
});

router.post('/staff', requireSuperAdmin, (req, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 120);
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    const password = String(req.body?.password || '');
    const roleName = req.body?.role === 'super_admin' ? 'super_admin' : 'staff_admin';

    if (name.length < 2) return res.status(400).json({ error: 'Name is required.' });
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Valid email is required.' });
    if (password.length < 8 || password.length > 128) return res.status(400).json({ error: 'Password must be 8-128 characters.' });

    if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
        return res.status(409).json({ error: 'A user with this email already exists.' });
    }

    const role = db.prepare('SELECT id FROM roles WHERE name = ?').get(roleName);
    const r = db.prepare(`
        INSERT INTO users (role_id, name, email, phone, password_hash, status)
        VALUES (?, ?, ?, '', ?, 'active')
    `).run(role.id, name, email, hashPassword(password));

    const newId = Number(r.lastInsertRowid);
    recordAuditLog(db, req, 'staff.create', 'user', newId, { email, role: roleName });
    res.status(201).json({
        staffMember: { id: newId, name, email, role: roleName, status: 'active' }
    });
});

router.patch('/staff/:id', requireSuperAdmin, (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    if (id === req.user.id) {
        return res.status(400).json({ error: 'You cannot modify your own role or suspend your own active administrator account.' });
    }
    const existing = db.prepare(`
        SELECT u.id, u.email, u.status, r.name AS role
        FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?
    `).get(id);
    if (!existing || !['super_admin', 'staff_admin'].includes(existing.role)) {
        return res.status(404).json({ error: 'Staff member not found.' });
    }

    const nextRole = ['super_admin', 'staff_admin'].includes(req.body?.role) ? req.body.role : existing.role;
    const nextStatus = ['active', 'suspended'].includes(req.body?.status) ? req.body.status : existing.status;
    const roleId = db.prepare('SELECT id FROM roles WHERE name = ?').get(nextRole).id;

    db.prepare("UPDATE users SET role_id = ?, status = ?, updated_at = datetime('now') WHERE id = ?").run(roleId, nextStatus, id);
    if (nextStatus === 'suspended') {
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    }
    recordAuditLog(db, req, 'staff.update', 'user', id, { email: existing.email, role: nextRole, status: nextStatus });
    res.json({ ok: true, role: nextRole, status: nextStatus });
});

router.get('/audit-logs', (req, res) => {
    const db = getDb();
    const logs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 150').all();
    res.json({ logs });
});

export default router;
