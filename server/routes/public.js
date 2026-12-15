import express from 'express';
import { getDb, withTransaction } from '../db/connection.js';
import { publicSubmitLimiter } from '../middleware/rateLimit.js';
import {
    generateToken,
    isValidEmail,
    isValidEthiopianOrIntlPhone,
    sanitizeText
} from '../utils/security.js';
import { ALLOWED_FONTS, DEFAULT_THEME, validateAndNormalizeTheme } from '../utils/theme.js';

const router = express.Router();

function parseJsonSafe(str, fallback) {
    try {
        return JSON.parse(str);
    } catch {
        return fallback;
    }
}

function editDistanceAtMostOne(left, right) {
    if (Math.abs(left.length - right.length) > 1) return false;
    let l = 0;
    let r = 0;
    let diffs = 0;
    while (l < left.length && r < right.length) {
        if (left[l] === right[r]) {
            l++;
            r++;
        } else {
            if (++diffs > 1) return false;
            if (left.length > right.length) l++;
            else if (right.length > left.length) r++;
            else { l++; r++; }
        }
    }
    return diffs + (l < left.length || r < right.length ? 1 : 0) <= 1;
}

const SEARCH_ALIASES = {
    couch: ['sofa'],
    couches: ['sofa'],
    settee: ['sofa'],
    sofa: ['couch'],
    tv: ['television'],
    television: ['tv'],
    fridge: ['refrigerator'],
    refrigerator: ['fridge'],
    washer: ['washing machine'],
    laundry: ['washer']
};

export function hydrateProducts(db, rows) {
    if (!rows.length) return [];
    const ids = rows.map(r => r.id);
    const placeholders = ids.map(() => '?').join(',');

    const images = db.prepare(`
        SELECT product_id, image_url, alt_text, is_primary, sort_order
        FROM product_images
        WHERE product_id IN (${placeholders})
        ORDER BY is_primary DESC, sort_order ASC, id ASC
    `).all(...ids);

    const specs = db.prepare(`
        SELECT product_id, spec_key, spec_value, sort_order
        FROM product_specifications
        WHERE product_id IN (${placeholders})
        ORDER BY sort_order ASC, id ASC
    `).all(...ids);

    const imageMap = new Map();
    for (const img of images) {
        if (!imageMap.has(img.product_id)) imageMap.set(img.product_id, []);
        imageMap.get(img.product_id).push(img.image_url);
    }

    const specMap = new Map();
    for (const s of specs) {
        if (!specMap.has(s.product_id)) specMap.set(s.product_id, []);
        specMap.get(s.product_id).push({ key: s.spec_key, value: s.spec_value });
    }

    return rows.map(r => {
        const imgs = imageMap.get(r.id) || [];
        return {
            id: r.id,
            slug: r.slug,
            name: r.name,
            brand: r.brand,
            category: r.category_slug,
            categoryId: r.category_id,
            categoryName: r.category_name,
            department: r.department,
            room: r.room,
            price: Number(r.price),
            oldPrice: r.old_price !== null ? Number(r.old_price) : null,
            isPromotional: Boolean(r.is_promotional),
            isFeatured: Boolean(r.is_featured),
            isNewArrival: Boolean(r.is_new_arrival),
            isAvailable: Boolean(r.is_available),
            isArchived: Boolean(r.is_archived),
            stockQty: Number(r.stock_qty),
            shortDescription: r.short_description,
            description: r.description,
            features: parseJsonSafe(r.features_json, []),
            image: imgs[0] || '',
            images: imgs,
            specifications: specMap.get(r.id) || [],
            sortOrder: r.sort_order,
            createdAt: r.created_at
        };
    });
}

router.get('/health', (req, res) => {
    try {
        const db = getDb();
        db.prepare('SELECT 1 AS ok').get();
        res.json({ status: 'ok', timestamp: new Date().toISOString() });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'Database unavailable' });
    }
});

router.get('/bootstrap', (req, res) => {
    const db = getDb();

    const settingsRows = db.prepare('SELECT key, value_json FROM website_settings').all();
    const settings = {};
    for (const row of settingsRows) {
        settings[row.key] = parseJsonSafe(row.value_json, {});
    }

    // Preview mode only allowed for authenticated admins when explicitly requested
    const wantsPreview = req.query.themePreview === 'draft' && req.user && (req.user.role === 'super_admin' || req.user.role === 'staff_admin');
    const themeStatus = wantsPreview ? 'draft' : 'published';
    const themeRow = db.prepare('SELECT config_json, updated_at, published_at FROM theme_configurations WHERE status = ?').get(themeStatus)
        || db.prepare("SELECT config_json, updated_at, published_at FROM theme_configurations WHERE status = 'default'").get();

    const parsedTheme = themeRow ? parseJsonSafe(themeRow.config_json, DEFAULT_THEME) : DEFAULT_THEME;
    const normalizedTheme = validateAndNormalizeTheme(parsedTheme).theme;

    const categories = db.prepare(`
        SELECT c.id, c.slug, c.name, c.department, c.description, c.image_url, c.sort_order,
               COUNT(CASE WHEN p.is_archived = 0 THEN 1 END) AS product_count
        FROM categories c
        LEFT JOIN products p ON p.category_id = c.id
        WHERE c.is_visible = 1
        GROUP BY c.id
        ORDER BY c.sort_order ASC, c.name ASC
    `).all();

    const sections = db.prepare(`
        SELECT section_key, title, subtitle, is_enabled, sort_order, config_json
        FROM homepage_sections
        WHERE is_enabled = 1
        ORDER BY sort_order ASC
    `).all().map(s => ({
        key: s.section_key,
        title: s.title,
        subtitle: s.subtitle,
        sortOrder: s.sort_order,
        config: parseJsonSafe(s.config_json, {})
    }));

    const navRows = db.prepare(`
        SELECT id, location, label, destination, sort_order
        FROM navigation_items
        WHERE is_visible = 1
        ORDER BY sort_order ASC, id ASC
    `).all();

    const navigation = {
        header: navRows.filter(n => n.location === 'header'),
        footer_shop: navRows.filter(n => n.location === 'footer_shop'),
        footer_support: navRows.filter(n => n.location === 'footer_support'),
        footer_company: navRows.filter(n => n.location === 'footer_company')
    };

    res.json({
        settings,
        theme: normalizedTheme,
        themeMode: wantsPreview ? 'draft' : 'published',
        allowedFonts: ALLOWED_FONTS,
        categories,
        sections,
        navigation,
        user: req.user,
        csrfToken: req.csrfToken
    });
});

router.get('/categories', (req, res) => {
    const db = getDb();
    const categories = db.prepare(`
        SELECT c.id, c.slug, c.name, c.department, c.description, c.image_url, c.sort_order,
               COUNT(CASE WHEN p.is_archived = 0 THEN 1 END) AS product_count
        FROM categories c
        LEFT JOIN products p ON p.category_id = c.id
        WHERE c.is_visible = 1
        GROUP BY c.id
        ORDER BY c.sort_order ASC, c.name ASC
    `).all();
    res.json({ categories });
});

router.get('/products', (req, res) => {
    const db = getDb();
    const where = ['p.is_archived = 0', 'c.is_visible = 1'];
    const params = [];

    const departments = [].concat(req.query.department || []).filter(d => d === 'furniture' || d === 'electronics');
    if (departments.length === 1) {
        where.push('c.department = ?');
        params.push(departments[0]);
    }

    const categories = [].concat(req.query.category || []).map(v => sanitizeText(v, 80)).filter(Boolean);
    if (categories.length) {
        where.push(`c.slug IN (${categories.map(() => '?').join(',')})`);
        params.push(...categories);
    }

    const rooms = [].concat(req.query.room || []).map(v => sanitizeText(v, 50)).filter(Boolean);
    if (rooms.length) {
        where.push(`p.room IN (${rooms.map(() => '?').join(',')})`);
        params.push(...rooms);
    }

    if (req.query.available === '1' || req.query.available === 'true') {
        where.push('p.is_available = 1 AND p.stock_qty > 0');
    } else if (req.query.available === '0' || req.query.available === 'false') {
        where.push('(p.is_available = 0 OR p.stock_qty = 0)');
    }

    if (req.query.promo === '1' || req.query.sale === '1') {
        where.push('p.is_promotional = 1 AND p.old_price IS NOT NULL AND p.old_price > p.price');
    }
    if (req.query.featured === '1') {
        where.push('p.is_featured = 1');
    }
    if (req.query.newArrival === '1') {
        where.push('p.is_new_arrival = 1');
    }

    const priceRanges = [].concat(req.query.price || []).map(r => {
        const [min, max] = String(r).split('-').map(Number);
        return Number.isFinite(min) && Number.isFinite(max) ? { min, max } : null;
    }).filter(Boolean);

    if (priceRanges.length) {
        const rangeSql = priceRanges.map(() => '(p.price >= ? AND p.price <= ?)').join(' OR ');
        where.push(`(${rangeSql})`);
        priceRanges.forEach(r => params.push(r.min, r.max));
    }

    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);
    if (Number.isFinite(minPrice) && minPrice >= 0) {
        where.push('p.price >= ?');
        params.push(minPrice);
    }
    if (Number.isFinite(maxPrice) && maxPrice > 0) {
        where.push('p.price <= ?');
        params.push(maxPrice);
    }

    let orderSql = 'p.sort_order ASC, p.created_at DESC';
    if (req.query.sort === 'price-low') orderSql = 'p.price ASC, p.sort_order ASC';
    else if (req.query.sort === 'price-high') orderSql = 'p.price DESC, p.sort_order ASC';
    else if (req.query.sort === 'newest') orderSql = 'p.is_new_arrival DESC, p.created_at DESC';

    const rows = db.prepare(`
        SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.department
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE ${where.join(' AND ')}
        ORDER BY ${orderSql}
    `).all(...params);

    let products = hydrateProducts(db, rows);

    const search = sanitizeText(req.query.q || req.query.search || '', 120).toLowerCase();
    if (search) {
        const terms = search.split(/\s+/).filter(Boolean);
        products = products.map(prod => {
            const searchable = `${prod.name} ${prod.brand} ${prod.category} ${prod.categoryName} ${prod.room} ${prod.description}`.toLowerCase();
            const tokens = searchable.split(/[^a-z0-9]+/).filter(Boolean);
            const score = terms.reduce((sum, term) => {
                const alts = SEARCH_ALIASES[term] || [];
                if (searchable.includes(term) || alts.some(a => searchable.includes(a))) return sum + 2;
                return sum + (term.length >= 4 && tokens.some(tok => editDistanceAtMostOne(term, tok)) ? 1 : 0);
            }, 0);
            return { prod, score };
        })
            .filter(entry => entry.score >= terms.length)
            .sort((a, b) => b.score - a.score)
            .map(entry => entry.prod);
    }

    const total = products.length;
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 12));
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(1, Number(req.query.page) || 1), totalPages);
    const paged = products.slice((page - 1) * limit, page * limit);

    res.json({
        products: paged,
        pagination: { total, page, limit, totalPages }
    });
});

router.get('/products/:idOrSlug', (req, res) => {
    const db = getDb();
    const param = sanitizeText(req.params.idOrSlug, 100);
    const row = db.prepare(`
        SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.department
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE (p.id = ? OR p.slug = ?) AND p.is_archived = 0
    `).get(param, param);

    if (!row) {
        return res.status(404).json({ error: 'Product not found.' });
    }

    const [product] = hydrateProducts(db, [row]);
    const relatedRows = db.prepare(`
        SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.department
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE p.id != ? AND p.is_archived = 0 AND p.is_available = 1
        ORDER BY (CASE WHEN p.category_id = ? THEN 0 WHEN c.department = ? THEN 1 ELSE 2 END), p.is_featured DESC, p.sort_order ASC
        LIMIT 4
    `).all(row.id, row.category_id, row.department);

    res.json({
        product,
        related: hydrateProducts(db, relatedRows)
    });
});

router.post('/inquiries', publicSubmitLimiter, (req, res) => {
    // Honeypot spam check
    if (req.body?._website) {
        return res.status(201).json({ referenceCode: 'INQ-RECEIVED', status: 'new' });
    }

    const db = getDb();
    const type = ['purchase_request', 'product_inquiry', 'general_contact'].includes(req.body?.type)
        ? req.body.type
        : 'general_contact';
    const customerName = sanitizeText(req.body?.customerName, 120);
    const customerEmail = sanitizeText(req.body?.customerEmail, 254).toLowerCase();
    const customerPhone = sanitizeText(req.body?.customerPhone, 32);
    const city = sanitizeText(req.body?.city, 80);
    const deliveryAddress = sanitizeText(req.body?.deliveryAddress, 500);
    const subject = sanitizeText(req.body?.subject, 160);
    const message = sanitizeText(req.body?.message, 2500);

    if (customerName.length < 2) {
        return res.status(400).json({ error: 'Please provide your full name.' });
    }
    if (customerEmail && !isValidEmail(customerEmail)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (customerPhone && !isValidEthiopianOrIntlPhone(customerPhone)) {
        return res.status(400).json({ error: 'Please provide a valid phone number.' });
    }
    if (!customerEmail && !customerPhone) {
        return res.status(400).json({ error: 'Please provide either an email address or phone number so we can reply.' });
    }
    if (type === 'general_contact' && message.length < 5) {
        return res.status(400).json({ error: 'Please enter a message (at least 5 characters).' });
    }
    if (type === 'purchase_request' && (!customerPhone || !city || !deliveryAddress)) {
        return res.status(400).json({ error: 'Phone number, city, and delivery address are required for a purchase request.' });
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const verifiedItems = [];

    if (type === 'purchase_request' && rawItems.length === 0) {
        return res.status(400).json({ error: 'A purchase request must include at least one product.' });
    }

    for (const item of rawItems.slice(0, 50)) {
        const pid = sanitizeText(item?.productId || item?.id, 60);
        const qty = Math.min(99, Math.max(1, Math.floor(Number(item?.quantity ?? item?.qty) || 1)));
        const prod = db.prepare('SELECT id, name, price, is_available, is_archived FROM products WHERE id = ?').get(pid);
        if (!prod || prod.is_archived || !prod.is_available) {
            return res.status(400).json({ error: `One of the requested products (${pid}) is unavailable.` });
        }
        verifiedItems.push({
            productId: prod.id,
            productName: prod.name,
            unitPrice: Number(prod.price),
            quantity: qty,
            subtotal: Number(prod.price) * qty
        });
    }

    const totalEstimated = verifiedItems.reduce((sum, i) => sum + i.subtotal, 0);
    const referenceCode = `FR-${Date.now().toString(36).toUpperCase()}-${generateToken(2).toUpperCase()}`;

    const inquiryId = withTransaction(db, () => {
        const resInsert = db.prepare(`
            INSERT INTO inquiries (
                reference_code, user_id, type, customer_name, customer_email, customer_phone,
                city, delivery_address, subject, message, status, total_estimated
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)
        `).run(
            referenceCode,
            req.user?.id || null,
            type,
            customerName,
            customerEmail,
            customerPhone,
            city,
            deliveryAddress,
            subject || (type === 'purchase_request' ? 'Purchase Request' : 'Customer Inquiry'),
            message,
            totalEstimated
        );

        const newId = Number(resInsert.lastInsertRowid);
        const insertItem = db.prepare(`
            INSERT INTO inquiry_items (inquiry_id, product_id, product_name, unit_price, quantity, subtotal)
            VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const item of verifiedItems) {
            insertItem.run(newId, item.productId, item.productName, item.unitPrice, item.quantity, item.subtotal);
        }

        // If authenticated customer submitted purchase_request from cart, clear server cart
        if (type === 'purchase_request' && req.user) {
            db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
        }
        return newId;
    });

    res.status(201).json({
        id: inquiryId,
        referenceCode,
        type,
        status: 'new',
        totalEstimated,
        items: verifiedItems
    });
});

router.post('/newsletter', publicSubmitLimiter, (req, res) => {
    if (req.body?._website) {
        return res.status(201).json({ message: 'Thank you for subscribing.' });
    }
    const db = getDb();
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    db.prepare(`
        INSERT INTO newsletter_subscribers (email, status)
        VALUES (?, 'subscribed')
        ON CONFLICT(email) DO UPDATE SET status = 'subscribed'
    `).run(email);

    res.status(201).json({ message: 'You are subscribed to Furniture Roomstore updates.' });
});

export default router;
