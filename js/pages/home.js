/* ==========================================
   HOMEPAGE CONTROLLER (index.html)
   ========================================== */
(function () {
    'use strict';

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function buildHero(sec) {
        const cfg = sec.config || {};
        const section = el('section', 'hero');
        if (cfg.imageUrl && RoomstoreAPI.isSafeUrl(cfg.imageUrl)) {
            section.style.backgroundImage = `linear-gradient(90deg, rgba(15, 15, 15, 0.78) 0%, rgba(15, 15, 15, 0.35) 55%, rgba(15, 15, 15, 0.1) 100%), url("${cfg.imageUrl.replace(/"/g, '')}")`;
        }
        const container = el('div', 'container');
        const content = el('div', 'hero-content');
        content.appendChild(el('p', 'hero-subtitle', sec.subtitle || 'Furniture Roomstore'));
        const h1 = el('h1', 'hero-title', sec.title || 'Furniture and home electronics.');
        content.appendChild(h1);
        if (cfg.description) content.appendChild(el('p', 'hero-desc', cfg.description));

        const actions = el('div', 'hero-actions');
        if (cfg.primaryButtonLabel) {
            const a1 = el('a', 'btn-gold', cfg.primaryButtonLabel);
            a1.href = RoomstoreAPI.isSafeUrl(cfg.primaryButtonHref) ? cfg.primaryButtonHref : '/pages/shop.html';
            actions.appendChild(a1);
        }
        if (cfg.secondaryButtonLabel) {
            const a2 = el('a', 'hero-secondary-link', cfg.secondaryButtonLabel);
            a2.href = RoomstoreAPI.isSafeUrl(cfg.secondaryButtonHref) ? cfg.secondaryButtonHref : '/pages/electronics.html';
            actions.appendChild(a2);
        }
        content.appendChild(actions);
        container.appendChild(content);
        section.appendChild(container);
        return section;
    }

    function buildCategoriesSection(sec, categories) {
        const cfg = sec.config || {};
        const maxItems = Math.max(2, Math.min(12, Number(cfg.maxItems) || 6));
        const section = el('section', 'container home-section');
        const header = el('div', 'section-header');
        header.appendChild(el('h2', 'section-title', sec.title || 'Shop by category'));
        const link = el('a', 'read-more-link');
        link.href = RoomstoreAPI.isSafeUrl(cfg.linkHref) ? cfg.linkHref : '/pages/shop.html';
        link.innerHTML = `${cfg.linkLabel || 'Browse all products'} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>`;
        header.appendChild(link);

        const grid = el('div', 'category-grid home-category-grid');
        (categories || []).slice(0, maxItems).forEach(cat => {
            const card = el('a', 'category-card');
            card.href = `/pages/shop.html?category=${encodeURIComponent(cat.slug)}`;
            const img = document.createElement('img');
            img.loading = 'lazy';
            img.src = cat.image_url || '';
            img.alt = cat.name;
            const overlay = el('span', 'category-overlay');
            overlay.appendChild(el('strong', '', cat.name));
            if (Number(cat.product_count) > 0) {
                overlay.appendChild(el('span', 'category-overlay-count', `${cat.product_count} items`));
            }
            card.append(img, overlay);
            grid.appendChild(card);
        });

        section.append(header, grid);
        return section;
    }

    function buildRoomsSection(sec) {
        const section = el('section', 'container home-section room-section');
        section.id = 'shop-by-room';
        const header = el('div', 'section-header');
        header.appendChild(el('h2', 'section-title', sec.title || 'Shop by room'));
        const nav = el('nav', 'room-links');
        nav.setAttribute('aria-label', 'Shop by room');
        [
            ['Living room', 'living', 'fa-couch'],
            ['Bedroom', 'bedroom', 'fa-bed'],
            ['Dining room', 'dining', 'fa-utensils'],
            ['Home office', 'office', 'fa-laptop'],
            ['Kitchen', 'kitchen', 'fa-blender'],
            ['Outdoor', 'outdoor', 'fa-sun']
        ].forEach(([label, slug, icon]) => {
            const a = el('a', '');
            a.href = `/pages/shop.html?room=${slug}`;
            const ic = document.createElement('i');
            ic.className = `fa-solid ${icon}`;
            ic.setAttribute('aria-hidden', 'true');
            a.append(ic, document.createTextNode(label));
            nav.appendChild(a);
        });
        section.append(header, nav);
        return section;
    }

    function buildProductsSection(sec, query, linkHref, linkText) {
        const section = el('section', 'container home-section');
        const header = el('div', 'section-header');
        const titleWrap = document.createElement('div');
        titleWrap.appendChild(el('h2', 'section-title', sec.title));
        if (sec.subtitle) titleWrap.appendChild(el('p', 'section-intro', sec.subtitle));
        const link = el('a', 'read-more-link');
        link.href = linkHref;
        link.innerHTML = `${linkText} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>`;
        header.append(titleWrap, link);

        const grid = el('div', 'product-grid');
        const gridId = `homeGrid-${sec.key}`;
        grid.id = gridId;
        section.append(header, grid);

        const limit = Math.max(2, Math.min(12, Number(sec.config?.maxItems) || 4));
        setTimeout(() => {
            renderProductCollectionFromApi(`#${gridId}`, `${query}&limit=${limit}`, 'No products available in this section yet.');
        }, 0);
        return section;
    }

    function buildPromoBanner(sec) {
        const cfg = sec.config || {};
        const section = el('section', 'electronics-feature');
        const inner = el('div', 'container electronics-feature-inner');
        const left = document.createElement('div');
        if (sec.subtitle) left.appendChild(el('p', 'hero-subtitle', sec.subtitle));
        left.appendChild(el('h2', '', sec.title || 'Technology for your home.'));
        if (cfg.description) left.appendChild(el('p', '', cfg.description));
        const btn = el('a', 'btn-gold', cfg.buttonLabel || 'Explore electronics');
        btn.href = RoomstoreAPI.isSafeUrl(cfg.buttonHref) ? cfg.buttonHref : '/pages/electronics.html';
        left.appendChild(btn);

        const img = document.createElement('img');
        img.loading = 'lazy';
        img.src = RoomstoreAPI.isSafeUrl(cfg.imageUrl) ? cfg.imageUrl : 'https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=900&q=80';
        img.alt = sec.title || 'Featured home collection';

        inner.append(left, img);
        section.appendChild(inner);
        return section;
    }

    function buildAboutIntro(sec, aboutSettings) {
        const cfg = sec.config || {};
        const section = el('section', 'about-home-band');
        const container = el('div', 'container about-home-inner');
        const textCol = document.createElement('div');
        if (sec.subtitle) textCol.appendChild(el('p', 'contact-subtag', sec.subtitle));
        const h2 = el('h2', 'section-title', sec.title || 'About Furniture Roomstore');
        h2.style.marginBottom = '12px';
        textCol.appendChild(h2);
        const p = el('p', '', cfg.description || aboutSettings?.mission || '');
        p.style.marginBottom = '18px';
        p.style.color = 'var(--color-text-muted)';
        const link = el('a', 'btn-secondary-theme', cfg.buttonLabel || 'Learn more about us');
        link.href = RoomstoreAPI.isSafeUrl(cfg.buttonHref) ? cfg.buttonHref : '/pages/about.html';
        textCol.append(p, link);

        const imgWrap = document.createElement('div');
        imgWrap.className = 'about-building-img';
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.src = aboutSettings?.secondaryImage || 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80';
        img.alt = 'Furniture Roomstore showcase';
        imgWrap.appendChild(img);

        container.append(textCol, imgWrap);
        section.appendChild(container);
        return section;
    }

    function buildBenefitsSection(sec) {
        const section = el('section', 'container home-section service-support-section');
        const header = el('div', 'section-header');
        const left = document.createElement('div');
        left.appendChild(el('h2', 'section-title', sec.title || 'Customer services & support'));
        if (sec.subtitle) left.appendChild(el('p', 'section-intro', sec.subtitle));
        header.appendChild(left);

        const grid = el('div', 'service-card-grid');
        const items = [
            { href: '/pages/delivery.html', icon: 'fa-truck-fast', title: 'Delivery Coordination', desc: 'Confirm delivery coverage, scheduling, and logistics directly with our store team.', link: 'Delivery information' },
            { href: '/pages/contact.html#product-assistance', icon: 'fa-circle-question', title: 'Product Assistance', desc: 'Ask our team about materials, dimensions, electrical specifications, and availability.', link: 'Product assistance' },
            { href: '/pages/contact.html#order-assistance', icon: 'fa-clipboard-list', title: 'Purchase Requests', desc: 'Build your cart and submit a purchase request without online payment friction.', link: 'Order assistance' },
            { href: '/pages/returns.html', icon: 'fa-rotate-left', title: 'Returns & Warranty', desc: 'Review our support steps and warranty guidance for furniture and appliances.', link: 'Returns & warranty' }
        ];
        items.forEach(item => {
            const card = el('a', 'service-card');
            card.href = item.href;
            card.innerHTML = `
                <span class="service-card-icon" aria-hidden="true"><i class="fa-solid ${item.icon}"></i></span>
                <h3>${item.title}</h3>
                <p>${item.desc}</p>
                <span class="service-card-link">${item.link} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>
            `;
            grid.appendChild(card);
        });
        section.append(header, grid);
        return section;
    }

    function buildNewsletterSection(sec, newsletterSettings) {
        if (newsletterSettings && newsletterSettings.enabled === false) return null;
        const container = el('div', 'container');
        const band = el('section', 'newsletter-band');
        band.appendChild(el('h2', '', newsletterSettings?.heading || sec.title || 'Stay updated on new arrivals'));
        band.appendChild(el('p', '', newsletterSettings?.description || sec.subtitle || 'Subscribe for showroom updates and new furniture & electronics releases.'));

        const form = el('form', 'newsletter-inline-form');
        const hp = document.createElement('input');
        hp.type = 'text';
        hp.name = '_website';
        hp.className = 'hp-field';
        hp.tabIndex = -1;
        hp.autocomplete = 'off';

        const input = document.createElement('input');
        input.type = 'email';
        input.required = true;
        input.placeholder = 'Enter your email address';
        input.setAttribute('aria-label', 'Email address for updates');

        const btn = el('button', 'btn-gold', 'Subscribe');
        btn.type = 'submit';
        btn.style.padding = '0 22px';
        btn.style.minHeight = '44px';

        const status = el('p', '');
        status.style.marginTop = '12px';
        status.style.marginBottom = '0';
        status.style.fontSize = '13px';
        status.setAttribute('role', 'status');

        form.append(hp, input, btn);
        form.addEventListener('submit', async e => {
            e.preventDefault();
            btn.disabled = true;
            try {
                const res = await RoomstoreAPI.post('/api/newsletter', {
                    email: input.value.trim(),
                    _website: hp.value
                });
                status.textContent = res.message || 'Subscribed successfully.';
                input.value = '';
                RoomstoreAPI.showToast('Subscribed to updates.', 'success');
            } catch (err) {
                status.textContent = err.message || 'Unable to subscribe.';
                RoomstoreAPI.showToast(err.message, 'error');
            } finally {
                btn.disabled = false;
            }
        });

        band.append(form, status);
        container.appendChild(band);
        return container;
    }

    document.addEventListener('DOMContentLoaded', async () => {
        const main = document.getElementById('homeMain');
        if (!main) return;
        const data = await RoomstoreStore.loadStorefront();
        if (!data) {
            main.innerHTML = '<div class="container home-section"><p class="cart-empty-msg">Unable to load storefront content right now.</p></div>';
            return;
        }

        const fragment = document.createDocumentFragment();
        const sections = data.sections || [];
        sections.forEach(sec => {
            let node = null;
            switch (sec.key) {
                case 'hero':
                    node = buildHero(sec);
                    break;
                case 'categories':
                    node = buildCategoriesSection(sec, data.categories);
                    break;
                case 'rooms':
                    node = buildRoomsSection(sec);
                    break;
                case 'featured_products':
                    node = buildProductsSection(sec, 'featured=1', '/pages/shop.html', 'Browse all products');
                    break;
                case 'promo_banner':
                    node = buildPromoBanner(sec);
                    break;
                case 'new_arrivals':
                    node = buildProductsSection(sec, 'newArrival=1&sort=newest', '/pages/shop.html?sort=newest', 'View new arrivals');
                    break;
                case 'about_intro':
                    node = buildAboutIntro(sec, data.settings?.about);
                    break;
                case 'benefits':
                    node = buildBenefitsSection(sec);
                    break;
                case 'newsletter':
                    node = buildNewsletterSection(sec, data.settings?.newsletter);
                    break;
                default:
                    break;
            }
            if (node) fragment.appendChild(node);
        });

        main.replaceChildren(fragment);
    });
})();
