import express from 'express';
import { getDb, withTransaction } from '../db/connection.js';
import { requireAuth, verifyCsrf } from '../middleware/auth.js';
import { sanitizeText } from '../utils/security.js';
import { hydrateProducts } from './public.js';

const router = express.Router();
router.use(requireAuth);

function getUserCart(db, userId) {
    const rows = db.prepare(`
        SELECT ci.quantity, p.id, p.slug, p.name, p.price, p.is_available, p.is_archived, p.stock_qty,
               (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS image
        FROM cart_items ci
        JOIN products p ON p.id = ci.product_id
        WHERE ci.user_id = ?
        ORDER BY ci.updated_at DESC
    `).all(userId);

    return rows.map(r => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        price: Number(r.price),
        qty: r.quantity,
        image: r.image || '',
        isAvailable: Boolean(r.is_available) && !r.is_archived && r.stock_qty > 0
    }));
}

router.get('/cart', (req, res) => {
    const db = getDb();
    res.json({ items: getUserCart(db, req.user.id) });
});

router.put('/cart', verifyCsrf, (req, res) => {
    const db = getDb();
    const incoming = Array.isArray(req.body?.items) ? req.body.items : [];
    const mode = req.body?.mode === 'merge' ? 'merge' : 'replace';

    withTransaction(db, () => {
        if (mode === 'replace') {
            db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
        }
        const upsert = db.prepare(`
            INSERT INTO cart_items (user_id, product_id, quantity, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(user_id, product_id) DO UPDATE SET
                quantity = MIN(99, ${mode === 'merge' ? 'cart_items.quantity + excluded.quantity' : 'excluded.quantity'}),
                updated_at = datetime('now')
        `);
        for (const item of incoming.slice(0, 50)) {
            const pid = sanitizeText(item?.id || item?.productId, 60);
            const qty = Math.min(99, Math.max(1, Math.floor(Number(item?.qty ?? item?.quantity) || 1)));
            const exists = db.prepare('SELECT id FROM products WHERE id = ? AND is_archived = 0').get(pid);
            if (exists) {
                upsert.run(req.user.id, pid, qty);
            }
        }
    });

    res.json({ items: getUserCart(db, req.user.id) });
});

router.delete('/cart', verifyCsrf, (req, res) => {
    const db = getDb();
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
    res.json({ items: [] });
});

router.get('/wishlist', (req, res) => {
    const db = getDb();
    const rows = db.prepare(`
        SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.department
        FROM wishlists w
        JOIN products p ON p.id = w.product_id
        JOIN categories c ON c.id = p.category_id
        WHERE w.user_id = ? AND p.is_archived = 0
        ORDER BY w.created_at DESC
    `).all(req.user.id);
    res.json({ items: hydrateProducts(db, rows) });
});

router.post('/wishlist/:productId', verifyCsrf, (req, res) => {
    const db = getDb();
    const pid = sanitizeText(req.params.productId, 60);
    const prod = db.prepare('SELECT id FROM products WHERE id = ? AND is_archived = 0').get(pid);
    if (!prod) return res.status(404).json({ error: 'Product not found.' });
    db.prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id) VALUES (?, ?)').run(req.user.id, pid);
    res.status(201).json({ ok: true });
});

router.delete('/wishlist/:productId', verifyCsrf, (req, res) => {
    const db = getDb();
    const pid = sanitizeText(req.params.productId, 60);
    db.prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?').run(req.user.id, pid);
    res.json({ ok: true });
});

router.get('/inquiries', (req, res) => {
    const db = getDb();
    const inquiries = db.prepare(`
        SELECT id, reference_code, type, customer_name, subject, status, total_estimated, created_at, updated_at
        FROM inquiries
        WHERE user_id = ? OR (customer_email != '' AND LOWER(customer_email) = LOWER(?))
        ORDER BY created_at DESC
        LIMIT 50
    `).all(req.user.id, req.user.email);
    res.json({ inquiries });
});

export default router;
