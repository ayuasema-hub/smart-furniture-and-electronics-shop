import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { getDb, withTransaction } from './connection.js';
import { runMigrations } from './migrate.js';
import { DEFAULT_THEME } from '../utils/theme.js';
import { slugify } from '../utils/security.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

const INITIAL_CATEGORIES = [
    { slug: 'sofa', name: 'Sofas & Seating', department: 'furniture', description: 'Sectionals, loveseats, and living room sofas built for everyday comfort.', image_url: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=600&q=80', sort_order: 1 },
    { slug: 'bed', name: 'Beds & Bedroom', department: 'furniture', description: 'Platform, storage, and solid wood beds for peaceful bedrooms.', image_url: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=600&q=80', sort_order: 2 },
    { slug: 'dining', name: 'Dining Furniture', department: 'furniture', description: 'Family dining tables and full dining room sets.', image_url: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=600&q=80', sort_order: 3 },
    { slug: 'table', name: 'Tables & Desks', department: 'furniture', description: 'Coffee tables, side tables, study desks, and office workstations.', image_url: 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=600&q=80', sort_order: 4 },
    { slug: 'chair', name: 'Chairs & Stools', department: 'furniture', description: 'Ergonomic office chairs, dining chairs, accent armchairs, and bar stools.', image_url: 'https://images.unsplash.com/photo-1598300042247-d088f8ab3a91?auto=format&fit=crop&w=600&q=80', sort_order: 5 },
    { slug: 'tvstand', name: 'TV Stands & Consoles', department: 'furniture', description: 'Media consoles and storage units for living spaces.', image_url: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=600&q=80', sort_order: 6 },
    { slug: 'tv', name: 'Televisions', department: 'electronics', description: 'HD, 4K UHD, and Smart LED televisions for home entertainment.', image_url: 'https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=600&q=80', sort_order: 7 },
    { slug: 'fridge', name: 'Refrigerators', department: 'electronics', description: 'Single-door, double-door, and side-by-side home refrigerators.', image_url: 'https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?auto=format&fit=crop&w=600&q=80', sort_order: 8 },
    { slug: 'washer', name: 'Washing Machines', department: 'electronics', description: 'Front-load, top-load, and washer-dryer laundry appliances.', image_url: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=600&q=80', sort_order: 9 }
];

const INITIAL_SETTINGS = {
    general: {
        businessName: 'Furniture Roomstore',
        tagline: 'Smart Furniture & Home Electronics',
        logoUrl: '',
        faviconUrl: '',
        email: 'support@furnitureroomstore.example',
        phone: '+251 11 000 0000',
        whatsapp: '+251911000000',
        address: 'Bole Sub-City, Addis Ababa, Ethiopia',
        businessHours: 'Mon - Sat: 9:00 AM - 7:00 PM',
        currency: 'ETB',
        maintenanceMode: false,
        maintenanceMessage: 'We are currently updating our showroom catalogue. Please check back shortly.',
        socialLinks: {
            facebook: '',
            instagram: '',
            telegram: '',
            tiktok: ''
        },
        seo: {
            siteTitle: 'Furniture Roomstore | Smart Furniture & Home Electronics',
            metaDescription: 'Browse quality home furniture and electronics at Furniture Roomstore. Explore sofas, beds, dining sets, televisions, refrigerators, and appliances.'
        }
    },
    announcement: {
        enabled: true,
        text: 'Furniture & Home Electronics — Submit a purchase inquiry online and our team will confirm delivery & availability.',
        linkLabel: 'Browse Collection',
        linkHref: '/pages/shop.html'
    },
    about: {
        bannerImage: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1400&q=80',
        promoEyebrow: 'Furniture Roomstore',
        promoTitle: 'Thoughtful furniture and reliable electronics for every room.',
        storyTitle: 'About Furniture Roomstore',
        storyParagraphs: [
            'Furniture Roomstore brings together living room seating, bedroom furniture, dining sets, home office essentials, and household electronics in one organized online catalogue.',
            'Customers can explore transparent product details, save favorites, prepare a cart, and submit direct purchase requests or product inquiries to our sales team without online payment friction.',
            'Every product listing, category, homepage section, and visual theme setting is centrally managed through our store administration system.'
        ],
        secondaryImage: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80',
        mission: 'Make furnishing a modern home straightforward with clear product specifications, organized categories, and responsive customer assistance.',
        vision: 'Become a trusted destination for coordinated home furniture and everyday electronics.',
        values: [
            { icon: 'fa-couch', title: 'Curated Furniture', text: 'Seating, beds, dining tables, and workspace pieces selected for daily living.' },
            { icon: 'fa-tv', title: 'Home Electronics', text: 'Televisions, refrigerators, and laundry appliances suited for modern homes.' },
            { icon: 'fa-headset', title: 'Direct Assistance', text: 'Submit inquiries or purchase requests and coordinate delivery directly with our staff.' }
        ]
    },
    newsletter: {
        enabled: true,
        heading: 'Stay updated on new arrivals',
        description: 'Subscribe to receive updates when new furniture and home electronics arrive in our showroom.'
    },
    policies: {
        deliveryIntro: 'Delivery areas, charges, and schedules are coordinated directly with our team after you submit a purchase request or inquiry.',
        returnsIntro: 'Contact our customer support team with your inquiry reference code and product details for assistance with returns or warranty questions.',
        privacyNotice: 'We collect only the contact details and product inquiry information you choose to submit so our team can respond to your requests.',
        termsNotice: 'Submitting a cart or purchase request sends an inquiry to Furniture Roomstore. Availability, delivery charges, and payment arrangements are confirmed directly with our staff.'
    }
};

const DEFAULT_HERO_SLIDES = [
    {
        subtitle: 'Furniture Roomstore · Living Collection',
        title: 'Modern living spaces built for everyday comfort.',
        description: 'Explore tailored sofas, solid wood tables, and coordinated accents designed for contemporary homes.',
        imageUrl: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1800&q=85',
        align: 'left',
        primaryButtonLabel: 'Shop Furniture',
        primaryButtonHref: '/pages/furniture.html',
        secondaryButtonLabel: 'Browse All',
        secondaryButtonHref: '/pages/shop.html'
    },
    {
        subtitle: 'Home Electronics · Smart Living',
        title: 'Dependable technology for every room.',
        description: 'Discover 4K Smart TVs, energy-efficient refrigerators, and front-load laundry appliances.',
        imageUrl: 'https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=1800&q=85',
        align: 'right',
        primaryButtonLabel: 'Shop Electronics',
        primaryButtonHref: '/pages/electronics.html',
        secondaryButtonLabel: 'Televisions',
        secondaryButtonHref: '/pages/shop.html?category=tv'
    },
    {
        subtitle: 'Bedroom Sanctuary · Restful Design',
        title: 'Calm, timeless bedroom furniture crafted to last.',
        description: 'Upholstered platform beds, storage frames, and bedside pieces made for quiet comfort.',
        imageUrl: 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1800&q=85',
        align: 'left',
        primaryButtonLabel: 'Explore Bedrooms',
        primaryButtonHref: '/pages/shop.html?room=bedroom',
        secondaryButtonLabel: 'Beds & Frames',
        secondaryButtonHref: '/pages/shop.html?category=bed'
    },
    {
        subtitle: 'Dining & Gathering · Warm Wood',
        title: 'Bring family & guests together around solid dining.',
        description: 'Hardwood dining tables, ergonomic seating, and full room sets ready for purchase inquiry.',
        imageUrl: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=1800&q=85',
        align: 'right',
        primaryButtonLabel: 'Dining Collection',
        primaryButtonHref: '/pages/shop.html?category=dining',
        secondaryButtonLabel: 'Contact Store',
        secondaryButtonHref: '/pages/contact.html'
    }
];

const INITIAL_SECTIONS = [
    {
        section_key: 'hero',
        title: DEFAULT_HERO_SLIDES[0].title,
        subtitle: DEFAULT_HERO_SLIDES[0].subtitle,
        is_enabled: 1,
        sort_order: 1,
        config_json: JSON.stringify({
            description: DEFAULT_HERO_SLIDES[0].description,
            imageUrl: DEFAULT_HERO_SLIDES[0].imageUrl,
            primaryButtonLabel: DEFAULT_HERO_SLIDES[0].primaryButtonLabel,
            primaryButtonHref: DEFAULT_HERO_SLIDES[0].primaryButtonHref,
            secondaryButtonLabel: DEFAULT_HERO_SLIDES[0].secondaryButtonLabel,
            secondaryButtonHref: DEFAULT_HERO_SLIDES[0].secondaryButtonHref,
            autoplayMs: 5500,
            slides: DEFAULT_HERO_SLIDES
        })
    },
    {
        section_key: 'categories',
        title: 'Shop by category',
        subtitle: 'Explore organized collections for every room',
        is_enabled: 1,
        sort_order: 2,
        config_json: JSON.stringify({ maxItems: 6, linkLabel: 'Browse all products', linkHref: '/pages/shop.html' })
    },
    {
        section_key: 'rooms',
        title: 'Shop by room',
        subtitle: 'Find pieces tailored to your space',
        is_enabled: 1,
        sort_order: 3,
        config_json: JSON.stringify({})
    },
    {
        section_key: 'featured_products',
        title: 'Featured products',
        subtitle: 'Hand-picked furniture and electronics from our showroom',
        is_enabled: 1,
        sort_order: 4,
        config_json: JSON.stringify({ maxItems: 4, department: 'all' })
    },
    {
        section_key: 'promo_banner',
        title: 'Technology for your home.',
        subtitle: 'Home electronics',
        is_enabled: 1,
        sort_order: 5,
        config_json: JSON.stringify({
            description: 'Browse smart televisions, energy-conscious refrigerators, and washing machines.',
            imageUrl: 'https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=900&q=80',
            buttonLabel: 'Explore electronics',
            buttonHref: '/pages/electronics.html'
        })
    },
    {
        section_key: 'new_arrivals',
        title: 'New arrivals',
        subtitle: 'Recently added items across furniture and electronics',
        is_enabled: 1,
        sort_order: 6,
        config_json: JSON.stringify({ maxItems: 4 })
    },
    {
        section_key: 'about_intro',
        title: 'Designed for real homes',
        subtitle: 'Why shop with Furniture Roomstore',
        is_enabled: 1,
        sort_order: 7,
        config_json: JSON.stringify({
            description: 'From solid wood dining tables to family refrigerators, we help you compare options, save favorites, and submit direct purchase requests with responsive staff follow-up.',
            buttonLabel: 'About our store',
            buttonHref: '/pages/about.html'
        })
    },
    {
        section_key: 'benefits',
        title: 'Customer services & support',
        subtitle: 'How product questions, delivery, purchase requests, and after-sales support work.',
        is_enabled: 1,
        sort_order: 8,
        config_json: JSON.stringify({})
    },
    {
        section_key: 'newsletter',
        title: 'Stay updated on new arrivals',
        subtitle: 'Join our update list',
        is_enabled: 1,
        sort_order: 9,
        config_json: JSON.stringify({})
    }
];

const INITIAL_NAV = [
    { location: 'header', label: 'Home', destination: '/index.html', sort_order: 1 },
    { location: 'header', label: 'Shop', destination: '/pages/shop.html', sort_order: 2 },
    { location: 'header', label: 'Furniture', destination: '/pages/furniture.html', sort_order: 3 },
    { location: 'header', label: 'Electronics', destination: '/pages/electronics.html', sort_order: 4 },
    { location: 'header', label: 'About', destination: '/pages/about.html', sort_order: 5 },
    { location: 'header', label: 'Contact', destination: '/pages/contact.html', sort_order: 6 },

    { location: 'footer_shop', label: 'All products', destination: '/pages/shop.html', sort_order: 1 },
    { location: 'footer_shop', label: 'Furniture', destination: '/pages/furniture.html', sort_order: 2 },
    { location: 'footer_shop', label: 'Electronics', destination: '/pages/electronics.html', sort_order: 3 },
    { location: 'footer_shop', label: 'Promotions', destination: '/pages/shop.html?promo=1', sort_order: 4 },

    { location: 'footer_support', label: 'Delivery information', destination: '/pages/delivery.html', sort_order: 1 },
    { location: 'footer_support', label: 'Order assistance', destination: '/pages/contact.html#order-assistance', sort_order: 2 },
    { location: 'footer_support', label: 'Returns & warranty', destination: '/pages/returns.html', sort_order: 3 },
    { location: 'footer_support', label: 'FAQ', destination: '/pages/faq.html', sort_order: 4 },

    { location: 'footer_company', label: 'About us', destination: '/pages/about.html', sort_order: 1 },
    { location: 'footer_company', label: 'Contact', destination: '/pages/contact.html', sort_order: 2 },
    { location: 'footer_company', label: 'Privacy notice', destination: '/pages/privacy.html', sort_order: 3 },
    { location: 'footer_company', label: 'Terms of service', destination: '/pages/terms.html', sort_order: 4 }
];

function loadLegacyProducts() {
    const legacyPath = path.join(ROOT_DIR, 'js', 'products.js');
    if (!fs.existsSync(legacyPath)) return [];
    const code = fs.readFileSync(legacyPath, 'utf8');
    const sandbox = {};
    vm.createContext(sandbox);
    vm.runInContext(code + '\nthis.__PRODUCTS__ = typeof PRODUCTS !== "undefined" ? PRODUCTS : [];', sandbox);
    return Array.isArray(sandbox.__PRODUCTS__) ? sandbox.__PRODUCTS__ : [];
}

export function seedDatabase() {
    runMigrations();
    const db = getDb();

    withTransaction(db, () => {
        // Roles
        const insertRole = db.prepare('INSERT OR IGNORE INTO roles (name, description) VALUES (?, ?)');
        insertRole.run('super_admin', 'Full system access including staff management, theme publishing, and critical settings.');
        insertRole.run('staff_admin', 'Store operations access for products, categories, content, and inquiries.');
        insertRole.run('customer', 'Customer account access for saved cart, wishlist, and inquiry history.');

        // Categories
        const insertCat = db.prepare(`
            INSERT OR IGNORE INTO categories (slug, name, department, description, image_url, is_visible, sort_order)
            VALUES (?, ?, ?, ?, ?, 1, ?)
        `);
        for (const cat of INITIAL_CATEGORIES) {
            insertCat.run(cat.slug, cat.name, cat.department, cat.description, cat.image_url, cat.sort_order);
        }

        // Products (seed only if products table is empty so admin edits are preserved)
        const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
        if (productCount === 0) {
            const catRows = db.prepare('SELECT id, slug FROM categories').all();
            const catMap = new Map(catRows.map(c => [c.slug, c.id]));
            const legacyProducts = loadLegacyProducts();

            const insertProd = db.prepare(`
                INSERT INTO products (
                    id, slug, name, brand, category_id, room, price, old_price,
                    is_promotional, is_featured, is_new_arrival, is_available, is_archived,
                    stock_qty, short_description, description, features_json, sort_order
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
            `);
            const insertImg = db.prepare(`
                INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order)
                VALUES (?, ?, ?, ?, ?)
            `);
            const insertSpec = db.prepare(`
                INSERT INTO product_specifications (product_id, spec_key, spec_value, sort_order)
                VALUES (?, ?, ?, ?)
            `);

            const usedSlugs = new Set();
            legacyProducts.forEach((p, idx) => {
                const categoryId = catMap.get(p.category) || catMap.get('sofa');
                let baseSlug = slugify(p.name);
                if (usedSlugs.has(baseSlug)) baseSlug = `${baseSlug}-${p.id}`;
                usedSlugs.add(baseSlug);

                const badge = String(p.badge || '').toLowerCase();
                const isFeatured = badge === 'best seller' || badge === 'premium' || idx < 8 ? 1 : 0;
                const isNew = badge === 'new' ? 1 : 0;
                const stock = Number.isFinite(Number(p.stock)) ? Math.max(0, Math.floor(Number(p.stock))) : 5;
                const isAvailable = stock > 0 ? 1 : 0;
                const features = [
                    `Suitable for ${p.room || 'home'} spaces`,
                    isAvailable ? 'Available for purchase inquiry' : 'Currently out of stock'
                ];

                insertProd.run(
                    p.id,
                    baseSlug,
                    p.name,
                    p.brand || 'Furniture Roomstore Collection',
                    categoryId,
                    p.room || 'living',
                    Number(p.price) || 1000,
                    Number.isFinite(Number(p.oldPrice)) && Number(p.oldPrice) > Number(p.price) ? Number(p.oldPrice) : null,
                    0, // Do not fabricate active promotions unless admin enables them
                    isFeatured,
                    isNew,
                    isAvailable,
                    stock,
                    (p.description || '').slice(0, 160),
                    p.description || '',
                    JSON.stringify(features),
                    idx + 1
                );

                const gallery = [...new Set([p.image, ...(Array.isArray(p.images) ? p.images : [])].filter(Boolean))];
                gallery.forEach((imgUrl, imgIdx) => {
                    insertImg.run(p.id, imgUrl, p.name, imgIdx === 0 ? 1 : 0, imgIdx);
                });

                insertSpec.run(p.id, 'Room', String(p.room || 'living'), 1);
                insertSpec.run(p.id, 'Availability', isAvailable ? `In stock (${stock} units)` : 'Out of stock', 2);
            });
            console.log(`Seeded ${legacyProducts.length} products.`);
        }

        // Settings
        const insertSetting = db.prepare('INSERT OR IGNORE INTO website_settings (key, value_json) VALUES (?, ?)');
        for (const [key, value] of Object.entries(INITIAL_SETTINGS)) {
            insertSetting.run(key, JSON.stringify(value));
        }

        // Theme configurations (default, published, draft)
        const insertTheme = db.prepare('INSERT OR IGNORE INTO theme_configurations (status, config_json, published_at) VALUES (?, ?, ?)');
        const themeJson = JSON.stringify(DEFAULT_THEME);
        insertTheme.run('default', themeJson, new Date().toISOString());
        insertTheme.run('published', themeJson, new Date().toISOString());
        insertTheme.run('draft', themeJson, null);

        // Homepage sections
        const insertSection = db.prepare(`
            INSERT OR IGNORE INTO homepage_sections (section_key, title, subtitle, is_enabled, sort_order, config_json)
            VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const s of INITIAL_SECTIONS) {
            insertSection.run(s.section_key, s.title, s.subtitle, s.is_enabled, s.sort_order, s.config_json);
        }

        // Backfill 4-slide hero config on existing databases that lack slides
        const existingHero = db.prepare("SELECT title, subtitle, config_json FROM homepage_sections WHERE section_key = 'hero'").get();
        if (existingHero) {
            let heroCfg = {};
            try { heroCfg = JSON.parse(existingHero.config_json || '{}'); } catch { heroCfg = {}; }
            if (!Array.isArray(heroCfg.slides) || heroCfg.slides.length === 0) {
                heroCfg.autoplayMs = heroCfg.autoplayMs || 5500;
                heroCfg.slides = DEFAULT_HERO_SLIDES;
                db.prepare("UPDATE homepage_sections SET config_json = ? WHERE section_key = 'hero'").run(JSON.stringify(heroCfg));
            }
        }

        // Navigation items (only seed if empty)
        const navCount = db.prepare('SELECT COUNT(*) AS count FROM navigation_items').get().count;
        if (navCount === 0) {
            const insertNav = db.prepare('INSERT INTO navigation_items (location, label, destination, is_visible, sort_order) VALUES (?, ?, ?, 1, ?)');
            for (const item of INITIAL_NAV) {
                insertNav.run(item.location, item.label, item.destination, item.sort_order);
            }
        }
    });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
    seedDatabase();
    console.log('Database seed complete.');
}
