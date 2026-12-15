import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import path from 'node:path';
import { config } from './config.js';
import { getDb } from './db/connection.js';
import { attachAuth } from './middleware/auth.js';
import { apiLimiter } from './middleware/rateLimit.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import customerRoutes from './routes/customer.js';
import adminRoutes from './routes/admin.js';
import { logError } from './utils/logger.js';

export function createApp() {
    const app = express();

    if (config.trustProxy) {
        app.set('trust proxy', 1);
    }

    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
                fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com', 'data:'],
                imgSrc: ["'self'", 'data:', 'https:', 'http:'],
                connectSrc: ["'self'"],
                frameAncestors: ["'self'"],
                objectSrc: ["'none'"],
                baseUri: ["'self'"],
                formAction: ["'self'"]
            }
        },
        crossOriginEmbedderPolicy: false
    }));

    app.use(express.json({ limit: '1mb' }));
    app.use(express.urlencoded({ extended: false, limit: '1mb' }));
    app.use(cookieParser());
    app.use(attachAuth);

    // Rate limit API traffic
    app.use('/api', apiLimiter);

    // Prevent indexing and caching of auth, customer, and admin endpoints/pages
    app.use(['/api/auth', '/api/admin', '/api/customer', '/pages/admin.html', '/pages/admin-login.html'], (req, res, next) => {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        next();
    });

    // API Routes
    app.use('/api/auth', authRoutes);
    app.use('/api', publicRoutes);
    app.use('/api/customer', customerRoutes);
    app.use('/api/admin', adminRoutes);

    // Dynamic SEO routes (do not expose private or admin URLs)
    app.get('/robots.txt', (req, res) => {
        res.type('text/plain').send([
            'User-agent: *',
            'Allow: /',
            'Disallow: /api/',
            `Sitemap: ${config.siteUrl}/sitemap.xml`
        ].join('\n'));
    });

    app.get('/sitemap.xml', (req, res) => {
        const db = getDb();
        const products = db.prepare('SELECT id, slug, updated_at FROM products WHERE is_archived = 0').all();
        const staticPages = [
            '/index.html',
            '/pages/shop.html',
            '/pages/furniture.html',
            '/pages/electronics.html',
            '/pages/about.html',
            '/pages/contact.html',
            '/pages/delivery.html',
            '/pages/returns.html',
            '/pages/faq.html',
            '/pages/privacy.html',
            '/pages/terms.html'
        ];
        const urls = [
            ...staticPages.map(p => `<url><loc>${config.siteUrl}${p}</loc></url>`),
            ...products.map(p => `<url><loc>${config.siteUrl}/pages/product.html?id=${encodeURIComponent(p.id)}</loc><lastmod>${String(p.updated_at).slice(0, 10)}</lastmod></url>`)
        ];
        res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
    });

    // Server-side guard for admin dashboard HTML
    app.get('/pages/admin.html', (req, res, next) => {
        if (!req.user || (req.user.role !== 'super_admin' && req.user.role !== 'staff_admin')) {
            return res.redirect('/pages/admin-login.html');
        }
        next();
    });

    // Maintenance mode guard for customer HTML pages
    app.use((req, res, next) => {
        if (req.method !== 'GET') return next();
        const p = req.path;
        const isPage = p === '/' || p.endsWith('.html');
        if (!isPage || p.startsWith('/pages/admin')) return next();
        if (req.user && (req.user.role === 'super_admin' || req.user.role === 'staff_admin')) return next();

        try {
            const db = getDb();
            const row = db.prepare("SELECT value_json FROM website_settings WHERE key = 'general'").get();
            if (row) {
                const general = JSON.parse(row.value_json);
                if (general?.maintenanceMode) {
                    const msg = String(general.maintenanceMessage || 'Store maintenance in progress.').replace(/[<>&"]/g, '');
                    const name = String(general.businessName || 'Furniture Roomstore').replace(/[<>&"]/g, '');
                    return res.status(503).send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Maintenance | ${name}</title><link rel="stylesheet" href="/css/style.css"></head><body><main class="container product-not-found"><h1>${name} is temporarily under maintenance</h1><p>${msg}</p></main></body></html>`);
                }
            }
        } catch {
            // Fall through if DB lookup fails
        }
        next();
    });

    // Uploaded media files
    app.use('/uploads', express.static(config.uploadDir, {
        maxAge: '7d',
        setHeaders: res => {
            res.setHeader('X-Content-Type-Options', 'nosniff');
        }
    }));

    // Static assets (always revalidate CSS/JS so theme & CMS updates appear immediately)
    const noStaleCache = {
        maxAge: 0,
        etag: true,
        lastModified: true,
        setHeaders: res => {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        }
    };
    app.use('/css', express.static(path.join(config.rootDir, 'css'), noStaleCache));
    app.use('/js', express.static(path.join(config.rootDir, 'js'), noStaleCache));
    app.use('/asset', express.static(path.join(config.rootDir, 'asset'), { maxAge: '7d' }));
    app.use('/pages', express.static(path.join(config.rootDir, 'pages'), noStaleCache));
    app.get('/', (req, res) => {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.sendFile(path.join(config.rootDir, 'index.html'));
    });
    app.get('/index.html', (req, res) => {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.sendFile(path.join(config.rootDir, 'index.html'));
    });

    // API 404
    app.use('/api', (req, res) => {
        res.status(404).json({ error: 'API endpoint not found.' });
    });

    // HTML 404
    app.use((req, res) => {
        res.status(404).sendFile(path.join(config.rootDir, 'pages', '404.html'));
    });

    // Global Error Handler
    app.use((err, req, res, next) => {
        logError('Unhandled server error', err, { method: req.method, path: req.path });
        if (res.headersSent) return next(err);
        if (req.path.startsWith('/api')) {
            return res.status(500).json({ error: 'An unexpected server error occurred.' });
        }
        res.status(500).send('An unexpected server error occurred.');
    });

    return app;
}
