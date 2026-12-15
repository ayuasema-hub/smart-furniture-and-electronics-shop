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

    const FALLBACK_HERO_SLIDES = [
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

    function buildHero(sec) {
        const cfg = sec.config || {};
        const autoplayMs = Math.max(2500, Math.min(20000, Number(cfg.autoplayMs || cfg.autoRotateMs) || 5500));
        const motionEnabled = cfg.motionEnabled !== false;
        const slides = (Array.isArray(cfg.slides) && cfg.slides.length
            ? cfg.slides
            : FALLBACK_HERO_SLIDES.map((s, idx) => idx === 0 ? {
                ...s,
                title: sec.title || s.title,
                subtitle: sec.subtitle || s.subtitle,
                description: cfg.description || s.description,
                imageUrl: RoomstoreAPI.isSafeUrl(cfg.imageUrl) ? cfg.imageUrl : s.imageUrl,
                primaryButtonLabel: cfg.primaryButtonLabel || s.primaryButtonLabel,
                primaryButtonHref: cfg.primaryButtonHref || s.primaryButtonHref,
                secondaryButtonLabel: cfg.secondaryButtonLabel || s.secondaryButtonLabel,
                secondaryButtonHref: cfg.secondaryButtonHref || s.secondaryButtonHref
            } : s)).slice(0, 10);

        const section = el('section', `hero-slider${motionEnabled ? '' : ' is-static-motion'}`);
        section.setAttribute('aria-roledescription', 'carousel');
        section.setAttribute('aria-label', 'Featured showroom highlights');
        section.style.setProperty('--hero-duration', `${autoplayMs}ms`);

        const bgWrap = el('div', 'hero-slides-bg');
        const bgLayers = slides.map((slide, idx) => {
            const layer = el('div', `hero-slide-bg${idx === 0 ? ' is-active' : ''}`);
            const img = document.createElement('img');
            img.src = RoomstoreAPI.isSafeUrl(slide.imageUrl) ? slide.imageUrl : FALLBACK_HERO_SLIDES[0].imageUrl;
            img.alt = slide.title || 'Furniture Roomstore showcase';
            img.loading = idx === 0 ? 'eager' : 'lazy';
            layer.appendChild(img);
            bgWrap.appendChild(layer);
            return layer;
        });

        const scrim = el('div', 'hero-scrim');
        const container = el('div', 'container hero-stage');
        const content = el('div', `hero-content hero-movable-content${motionEnabled ? ' is-animating' : ''}`);

        const subtitleEl = el('p', 'hero-subtitle');
        const titleEl = el('h1', 'hero-title');
        const descEl = el('p', 'hero-desc');
        const actionsEl = el('div', 'hero-actions');
        const btn1 = el('a', 'btn-gold');
        const btn2 = el('a', 'hero-secondary-link');
        actionsEl.append(btn1, btn2);
        content.append(subtitleEl, titleEl, descEl, actionsEl);
        container.appendChild(content);

        // Controls bar (hidden when admin configures only 1 slide)
        const controls = el('div', 'hero-controls');
        controls.hidden = slides.length <= 1;
        const controlsInner = el('div', 'container hero-controls-inner');
        const dotsWrap = el('div', 'hero-dots-wrap');
        const counter = el('span', 'hero-counter', `01 / ${String(slides.length).padStart(2, '0')}`);
        dotsWrap.appendChild(counter);

        const dotButtons = slides.map((s, idx) => {
            const dot = el('button', `hero-dot${idx === 0 ? ' is-active' : ''}`);
            dot.type = 'button';
            dot.setAttribute('aria-label', `Show slide ${idx + 1}: ${s.title || ''}`);
            dot.appendChild(el('span', 'hero-dot-fill'));
            dot.addEventListener('click', () => goToSlide(idx, true));
            dotsWrap.appendChild(dot);
            return dot;
        });

        const arrows = el('div', 'hero-arrows');
        const prevBtn = el('button', 'hero-arrow-btn');
        prevBtn.type = 'button';
        prevBtn.setAttribute('aria-label', 'Previous slide');
        prevBtn.innerHTML = '<i class="fa-solid fa-chevron-left" aria-hidden="true"></i>';

        const nextBtn = el('button', 'hero-arrow-btn');
        nextBtn.type = 'button';
        nextBtn.setAttribute('aria-label', 'Next slide');
        nextBtn.innerHTML = '<i class="fa-solid fa-chevron-right" aria-hidden="true"></i>';
        arrows.append(prevBtn, nextBtn);

        controlsInner.append(dotsWrap, arrows);
        controls.appendChild(controlsInner);
        section.append(bgWrap, scrim, container, controls);

        let activeIndex = 0;
        let timer = null;

        function renderSlide(idx, animate = true) {
            const slide = slides[idx];
            const pos = slide.align || slide.textPosition || (idx % 3 === 1 ? 'right' : idx % 3 === 2 ? 'center' : 'left');
            section.dataset.align = ['left', 'center', 'right'].includes(pos) ? pos : 'left';
            bgLayers.forEach((layer, i) => layer.classList.toggle('is-active', i === idx));
            dotButtons.forEach((dot, i) => {
                dot.classList.remove('is-active');
                void dot.offsetWidth;
                if (i === idx) dot.classList.add('is-active');
            });

            counter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
            subtitleEl.textContent = slide.subtitle || sec.subtitle || 'Furniture Roomstore';
            titleEl.textContent = slide.title || sec.title || '';
            descEl.textContent = slide.description || '';
            descEl.hidden = !slide.description;

            if (slide.primaryButtonLabel) {
                btn1.hidden = false;
                btn1.textContent = slide.primaryButtonLabel;
                btn1.href = RoomstoreAPI.isSafeUrl(slide.primaryButtonHref) ? slide.primaryButtonHref : '/pages/shop.html';
            } else {
                btn1.hidden = true;
            }

            if (slide.secondaryButtonLabel) {
                btn2.hidden = false;
                btn2.textContent = slide.secondaryButtonLabel;
                btn2.href = RoomstoreAPI.isSafeUrl(slide.secondaryButtonHref) ? slide.secondaryButtonHref : '/pages/electronics.html';
            } else {
                btn2.hidden = true;
            }

            if (animate && motionEnabled) {
                content.classList.remove('is-animating');
                void content.offsetWidth;
                content.classList.add('is-animating');
            }
        }

        function startTimer() {
            clearInterval(timer);
            if (slides.length <= 1) return;
            timer = setInterval(() => {
                if (!document.body.contains(section)) {
                    clearInterval(timer);
                    return;
                }
                if (!section.classList.contains('is-paused')) {
                    activeIndex = (activeIndex + 1) % slides.length;
                    renderSlide(activeIndex, true);
                }
            }, autoplayMs);
        }

        function goToSlide(nextIdx, resetTimer = false) {
            activeIndex = (nextIdx + slides.length) % slides.length;
            renderSlide(activeIndex, true);
            if (resetTimer) startTimer();
        }

        prevBtn.addEventListener('click', () => goToSlide(activeIndex - 1, true));
        nextBtn.addEventListener('click', () => goToSlide(activeIndex + 1, true));

        // Pause auto-rotation only when interacting with controls or CTA buttons
        [controls, actionsEl].forEach(elTarget => {
            elTarget.addEventListener('mouseenter', () => section.classList.add('is-paused'));
            elTarget.addEventListener('mouseleave', () => section.classList.remove('is-paused'));
            elTarget.addEventListener('focusin', () => section.classList.add('is-paused'));
            elTarget.addEventListener('focusout', () => section.classList.remove('is-paused'));
        });

        // Subtle interactive pointer parallax on the movable text block
        section.addEventListener('pointermove', e => {
            if (!motionEnabled || e.pointerType !== 'mouse') return;
            const rect = section.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
            const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
            content.style.setProperty('--hx', `${(nx * 10).toFixed(1)}px`);
            content.style.setProperty('--hy', `${(ny * 7).toFixed(1)}px`);
        });
        section.addEventListener('pointerleave', () => {
            content.style.setProperty('--hx', '0px');
            content.style.setProperty('--hy', '0px');
        });

        // Touch / pointer swipe support
        let swipeStartX = null;
        section.addEventListener('pointerdown', e => { swipeStartX = e.clientX; });
        section.addEventListener('pointerup', e => {
            if (swipeStartX === null) return;
            const dx = e.clientX - swipeStartX;
            swipeStartX = null;
            if (Math.abs(dx) > 45) {
                goToSlide(dx < 0 ? activeIndex + 1 : activeIndex - 1, true);
            }
        });

        renderSlide(0, true);
        startTimer();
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
