/* ==========================================
   FURNITURE ROOMSTORE - SHARED STOREFRONT SHELL, CART, WISHLIST & THEME LOADER
   ========================================== */

(function (global) {
    'use strict';

    const CART_KEY = 'furniture_cart';
    const WISHLIST_KEY = 'furniture_wishlist';
    let bootstrapPromise = null;
    let bootstrapData = null;

    function getBasePath() {
        return window.location.pathname.includes('/pages/') ? '../' : '';
    }

    function resolveHref(dest) {
        if (!dest) return '#';
        if (/^https?:\/\//i.test(dest)) return dest;
        if (dest.startsWith('/')) return dest;
        return '/' + dest.replace(/^\/+/, '');
    }

    function getCart() {
        let stored;
        try { stored = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { stored = []; }
        if (!Array.isArray(stored)) return [];
        return stored
            .filter(item => item && typeof item === 'object' && item.id && Number(item.price) > 0)
            .map(item => ({
                id: String(item.id),
                name: String(item.name || 'Product'),
                price: Number(item.price),
                qty: Math.min(99, Math.max(1, Math.floor(Number(item.qty) || 1))),
                image: String(item.image || ''),
                isAvailable: item.isAvailable !== false
            }));
    }

    async function saveCart(cart, syncServer = true) {
        const clean = Array.isArray(cart) ? cart : [];
        try { localStorage.setItem(CART_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
        updateGlobalBadge();
        if (syncServer && bootstrapData && bootstrapData.user) {
            try {
                await RoomstoreAPI.put('/api/customer/cart', { items: clean, mode: 'replace' });
            } catch { /* ignore sync failure */ }
        }
    }

    function getWishlistIds() {
        try {
            const arr = JSON.parse(localStorage.getItem(WISHLIST_KEY) || '[]');
            return Array.isArray(arr) ? arr.map(String) : [];
        } catch {
            return [];
        }
    }

    function saveWishlistIds(ids) {
        try { localStorage.setItem(WISHLIST_KEY, JSON.stringify([...new Set(ids)])); } catch { /* ignore */ }
    }

    function isWishlisted(productId) {
        return getWishlistIds().includes(String(productId));
    }

    async function toggleWishlist(productId, buttonEl) {
        const pid = String(productId);
        const current = getWishlistIds();
        const exists = current.includes(pid);
        const next = exists ? current.filter(id => id !== pid) : [pid, ...current];
        saveWishlistIds(next);

        if (buttonEl) {
            buttonEl.classList.toggle('is-wishlisted', !exists);
            buttonEl.classList.toggle('is-active', !exists);
            buttonEl.setAttribute('aria-pressed', String(!exists));
        }
        document.querySelectorAll(`[data-wishlist-id="${CSS.escape(pid)}"]`).forEach(el => {
            el.classList.toggle('is-wishlisted', !exists);
            el.classList.toggle('is-active', !exists);
            el.setAttribute('aria-pressed', String(!exists));
        });

        if (bootstrapData && bootstrapData.user) {
            try {
                if (exists) await RoomstoreAPI.del(`/api/customer/wishlist/${encodeURIComponent(pid)}`);
                else await RoomstoreAPI.post(`/api/customer/wishlist/${encodeURIComponent(pid)}`, {});
            } catch { /* ignore */ }
        }
        updateGlobalBadge();
        RoomstoreAPI.showToast(exists ? 'Removed from favorites.' : 'Saved to favorites.', 'success');
        return !exists;
    }

    function updateGlobalBadge() {
        const cart = getCart();
        const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);
        document.querySelectorAll('.cart-badge').forEach(badge => {
            badge.textContent = String(totalCount);
            const link = badge.closest('.cart-link');
            if (link) link.setAttribute('aria-label', `Shopping cart, ${totalCount} ${totalCount === 1 ? 'item' : 'items'}`);
        });
        const wishCount = getWishlistIds().length;
        document.querySelectorAll('.wishlist-badge').forEach(badge => {
            badge.textContent = String(wishCount);
            badge.hidden = wishCount === 0;
        });
    }

    async function addProductToCart(product, quantity = 1) {
        if (!product || !product.id || Number(product.price) <= 0) {
            RoomstoreAPI.showToast('This product is currently unavailable.', 'error');
            return false;
        }
        if (product.isAvailable === false || Number(product.stockQty) === 0) {
            RoomstoreAPI.showToast('This product is out of stock. You can still submit a product inquiry.', 'error');
            return false;
        }
        const amount = Math.min(99, Math.max(1, Math.floor(Number(quantity) || 1)));
        const cart = getCart();
        const idx = cart.findIndex(item => item.id === product.id);
        if (idx > -1) {
            cart[idx].qty = Math.min(99, cart[idx].qty + amount);
            cart[idx].price = Number(product.price);
            cart[idx].name = product.name;
            cart[idx].image = product.image || cart[idx].image;
        } else {
            cart.push({
                id: product.id,
                name: product.name,
                price: Number(product.price),
                qty: amount,
                image: product.image || '',
                isAvailable: true
            });
        }
        await saveCart(cart);
        RoomstoreAPI.showToast(`"${product.name}" added to cart.`, 'success');
        return true;
    }

    function renderAnnouncementBar(data) {
        const ann = data?.settings?.announcement;
        let bar = document.getElementById('siteAnnouncementBar');
        if (!ann || !ann.enabled || !ann.text) {
            if (bar) bar.hidden = true;
            return;
        }
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'siteAnnouncementBar';
            bar.className = 'announcement-bar';
            document.body.prepend(bar);
        }
        bar.hidden = false;
        bar.replaceChildren();
        const span = document.createElement('span');
        span.textContent = ann.text;
        bar.appendChild(span);
        if (ann.linkLabel && ann.linkHref && RoomstoreAPI.isSafeUrl(ann.linkHref)) {
            const link = document.createElement('a');
            link.href = resolveHref(ann.linkHref);
            link.textContent = ann.linkLabel;
            bar.appendChild(link);
        }
    }

    function renderSiteHeader(data) {
        const header = document.querySelector('.navbar');
        if (!header) return;

        const general = data?.settings?.general || {};
        const businessName = general.businessName || 'Furniture Roomstore';
        const logoUrl = general.logoUrl && RoomstoreAPI.isSafeUrl(general.logoUrl) ? general.logoUrl : '';
        const navItems = data?.navigation?.header || [
            { label: 'Home', destination: '/index.html' },
            { label: 'Shop', destination: '/pages/shop.html' },
            { label: 'Furniture', destination: '/pages/furniture.html' },
            { label: 'Electronics', destination: '/pages/electronics.html' },
            { label: 'About', destination: '/pages/about.html' },
            { label: 'Contact', destination: '/pages/contact.html' }
        ];

        const container = document.createElement('div');
        container.className = 'container nav-container';

        const brand = document.createElement('a');
        brand.href = '/index.html';
        brand.className = 'brand-logo';
        brand.setAttribute('aria-label', `${businessName} home`);

        const logoCircle = document.createElement('span');
        logoCircle.className = 'logo-circle';
        logoCircle.setAttribute('aria-hidden', 'true');
        if (logoUrl) {
            const img = document.createElement('img');
            img.src = logoUrl;
            img.alt = '';
            logoCircle.appendChild(img);
        } else {
            logoCircle.innerHTML = '<i class="fa-solid fa-couch"></i>';
        }
        const brandText = document.createElement('span');
        brandText.className = 'brand-text';
        const brandSpan = document.createElement('span');
        brandSpan.className = 'brand-name';
        brandSpan.textContent = businessName;
        brandText.appendChild(brandSpan);
        brand.append(logoCircle, brandText);

        const nav = document.createElement('nav');
        nav.className = 'nav-links';
        nav.id = 'primary-navigation';
        nav.setAttribute('aria-label', 'Main navigation');

        const currentPath = window.location.pathname.toLowerCase();
        navItems.forEach(item => {
            if (!RoomstoreAPI.isSafeUrl(item.destination)) return;
            const link = document.createElement('a');
            link.href = resolveHref(item.destination);
            link.textContent = item.label;
            try {
                const targetPath = new URL(link.href, window.location.origin).pathname.toLowerCase();
                if (targetPath === currentPath || (currentPath === '/' && targetPath === '/index.html')) {
                    link.setAttribute('aria-current', 'page');
                }
            } catch { /* ignore */ }
            nav.appendChild(link);
        });

        const mobileToggle = document.createElement('button');
        mobileToggle.className = 'mobile-nav-toggle';
        mobileToggle.type = 'button';
        mobileToggle.setAttribute('aria-label', 'Open navigation menu');
        mobileToggle.setAttribute('aria-expanded', 'false');
        mobileToggle.setAttribute('aria-controls', nav.id);
        const mobileIcon = document.createElement('i');
        mobileIcon.className = 'fa-solid fa-bars';
        mobileIcon.setAttribute('aria-hidden', 'true');
        mobileToggle.appendChild(mobileIcon);

        const searchToggle = document.createElement('button');
        searchToggle.className = 'header-search-toggle';
        searchToggle.type = 'button';
        searchToggle.setAttribute('aria-label', 'Open product search');
        searchToggle.setAttribute('aria-expanded', 'false');
        searchToggle.setAttribute('aria-controls', 'header-search-form');
        const searchIcon = document.createElement('i');
        searchIcon.className = 'fa-solid fa-magnifying-glass';
        searchIcon.setAttribute('aria-hidden', 'true');
        searchToggle.appendChild(searchIcon);

        const searchForm = document.createElement('form');
        searchForm.className = 'header-search';
        searchForm.id = 'header-search-form';
        searchForm.hidden = true;
        searchForm.setAttribute('role', 'search');

        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.name = 'q';
        searchInput.placeholder = 'Search furniture & electronics...';
        searchInput.setAttribute('aria-label', 'Search products');
        searchInput.setAttribute('aria-autocomplete', 'list');
        searchInput.setAttribute('aria-expanded', 'false');
        searchInput.setAttribute('aria-controls', 'header-search-suggestions');

        const suggestions = document.createElement('div');
        suggestions.className = 'search-suggestions';
        suggestions.id = 'header-search-suggestions';
        suggestions.setAttribute('role', 'listbox');
        suggestions.hidden = true;

        const searchBtn = document.createElement('button');
        searchBtn.type = 'submit';
        searchBtn.setAttribute('aria-label', 'Submit product search');
        searchBtn.innerHTML = '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>';
        searchForm.append(searchInput, searchBtn, suggestions);

        let debounceTimer = null;
        searchInput.addEventListener('input', () => {
            clearTimeout(debounceTimer);
            const q = searchInput.value.trim();
            if (!q) {
                suggestions.hidden = true;
                suggestions.replaceChildren();
                searchInput.setAttribute('aria-expanded', 'false');
                return;
            }
            debounceTimer = setTimeout(async () => {
                try {
                    const res = await RoomstoreAPI.get(`/api/products?q=${encodeURIComponent(q)}&limit=5`);
                    suggestions.replaceChildren();
                    (res.products || []).forEach(prod => {
                        const opt = document.createElement('a');
                        opt.className = 'search-suggestion';
                        opt.setAttribute('role', 'option');
                        opt.href = `/pages/product.html?id=${encodeURIComponent(prod.id)}`;
                        const img = document.createElement('img');
                        img.src = prod.image || '';
                        img.alt = '';
                        const lbl = document.createElement('span');
                        lbl.textContent = `${prod.name} — ${RoomstoreAPI.formatETB(prod.price)}`;
                        opt.append(img, lbl);
                        suggestions.appendChild(opt);
                    });
                    if (!(res.products || []).length) {
                        const empty = document.createElement('div');
                        empty.className = 'search-no-results';
                        empty.textContent = 'No matching products. Press Enter to view search page.';
                        suggestions.appendChild(empty);
                    }
                    suggestions.hidden = false;
                    searchInput.setAttribute('aria-expanded', 'true');
                } catch { /* ignore */ }
            }, 180);
        });

        searchForm.addEventListener('submit', e => {
            e.preventDefault();
            const q = searchInput.value.trim();
            if (q) window.location.href = `/pages/search.html?q=${encodeURIComponent(q)}`;
        });

        const actions = document.createElement('div');
        actions.className = 'nav-actions';

        const account = document.createElement('a');
        account.className = 'account-link';
        if (data?.user && (data.user.role === 'super_admin' || data.user.role === 'staff_admin')) {
            account.href = '/pages/admin.html';
            account.textContent = 'Admin Panel';
        } else if (data?.user) {
            account.href = '/pages/login.html';
            account.textContent = data.user.name.split(' ')[0];
        } else {
            account.href = '/pages/login.html';
            account.textContent = 'Account';
        }

        const wishlistLink = document.createElement('a');
        wishlistLink.href = '/pages/login.html#wishlist';
        wishlistLink.className = 'nav-icon wishlist-link';
        wishlistLink.setAttribute('aria-label', 'Saved favorites');
        wishlistLink.title = 'Favorites';
        wishlistLink.innerHTML = '<i class="fa-regular fa-heart" aria-hidden="true"></i><span class="cart-badge wishlist-badge" hidden>0</span>';

        const cart = document.createElement('a');
        cart.href = '/pages/cart.html';
        cart.className = 'nav-icon cart-link';
        cart.setAttribute('aria-label', 'Shopping cart');
        cart.innerHTML = '<i class="fa-solid fa-cart-shopping" aria-hidden="true"></i><span class="cart-badge" aria-live="polite">0</span>';

        actions.append(searchToggle, wishlistLink, account, cart, mobileToggle);
        container.append(brand, nav, actions, searchForm);
        header.replaceChildren(container);

        const setMobileNavOpen = open => {
            nav.classList.toggle('is-open', open);
            mobileToggle.setAttribute('aria-expanded', String(open));
            mobileToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
            mobileIcon.className = `fa-solid ${open ? 'fa-xmark' : 'fa-bars'}`;
        };

        const setSearchOpen = open => {
            searchForm.hidden = !open;
            searchToggle.setAttribute('aria-expanded', String(open));
            searchToggle.setAttribute('aria-label', open ? 'Close product search' : 'Open product search');
            if (!open) suggestions.hidden = true;
            else searchInput.focus();
        };

        mobileToggle.addEventListener('click', e => {
            e.stopPropagation();
            const opening = !nav.classList.contains('is-open');
            if (opening && !searchForm.hidden) setSearchOpen(false);
            setMobileNavOpen(opening);
        });

        searchToggle.addEventListener('click', e => {
            e.stopPropagation();
            const opening = searchForm.hidden;
            if (opening && nav.classList.contains('is-open')) setMobileNavOpen(false);
            setSearchOpen(opening);
        });

        nav.addEventListener('click', e => {
            if (e.target.closest('a') && nav.classList.contains('is-open')) {
                setMobileNavOpen(false);
            }
        });

        header.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                if (!searchForm.hidden) {
                    setSearchOpen(false);
                    searchToggle.focus();
                } else if (nav.classList.contains('is-open')) {
                    setMobileNavOpen(false);
                    mobileToggle.focus();
                }
            }
        });

        document.addEventListener('click', e => {
            if (!header.contains(e.target) && nav.classList.contains('is-open')) {
                setMobileNavOpen(false);
            }
            if (!searchForm.contains(e.target) && !searchToggle.contains(e.target) && !searchForm.hidden) {
                setSearchOpen(false);
            }
        });
    }

    function renderSiteFooter(data) {
        const footer = document.querySelector('.footer');
        if (!footer) return;

        const general = data?.settings?.general || {};
        const businessName = general.businessName || 'Furniture Roomstore';
        const tagline = general.tagline || 'Furniture and home electronics for everyday living.';
        const nav = data?.navigation || {};

        const makeCol = (heading, items) => {
            const col = document.createElement('div');
            const h2 = document.createElement('h2');
            h2.textContent = heading;
            const ul = document.createElement('ul');
            (items || []).forEach(it => {
                if (!RoomstoreAPI.isSafeUrl(it.destination)) return;
                const li = document.createElement('li');
                const a = document.createElement('a');
                a.href = resolveHref(it.destination);
                a.textContent = it.label;
                li.appendChild(a);
                ul.appendChild(li);
            });
            col.append(h2, ul);
            return col;
        };

        const grid = document.createElement('div');
        grid.className = 'container footer-grid site-footer-grid';

        const brandCol = document.createElement('div');
        brandCol.className = 'footer-brand';
        const brandLink = document.createElement('a');
        brandLink.href = '/index.html';
        brandLink.className = 'footer-brand-name';
        brandLink.textContent = businessName;
        const pTag = document.createElement('p');
        pTag.textContent = tagline;
        brandCol.append(brandLink, pTag);

        if (general.phone || general.email || general.address) {
            const contactNote = document.createElement('p');
            contactNote.className = 'footer-contact-note';
            contactNote.textContent = [general.phone, general.email, general.address].filter(Boolean).join(' · ');
            brandCol.appendChild(contactNote);
        }

        const socials = general.socialLinks || {};
        const socialEntries = [
            ['facebook', 'fa-brands fa-facebook-f', 'Facebook'],
            ['instagram', 'fa-brands fa-instagram', 'Instagram'],
            ['telegram', 'fa-brands fa-telegram', 'Telegram'],
            ['tiktok', 'fa-brands fa-tiktok', 'TikTok']
        ].filter(([key]) => socials[key] && RoomstoreAPI.isSafeUrl(socials[key]));

        if (socialEntries.length) {
            const socialRow = document.createElement('div');
            socialRow.className = 'footer-social-links';
            socialEntries.forEach(([key, icon, label]) => {
                const a = document.createElement('a');
                a.href = socials[key];
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.setAttribute('aria-label', label);
                a.innerHTML = `<i class="${icon}" aria-hidden="true"></i>`;
                socialRow.appendChild(a);
            });
            brandCol.appendChild(socialRow);
        }

        grid.append(
            brandCol,
            makeCol('Shop', nav.footer_shop || []),
            makeCol('Customer Support', nav.footer_support || []),
            makeCol('Company & Contact', nav.footer_company || [])
        );

        const bottom = document.createElement('div');
        bottom.className = 'container footer-bottom-bar';
        const copy = document.createElement('span');
        copy.textContent = `© ${new Date().getFullYear()} ${businessName}. All rights reserved.`;
        const hours = document.createElement('span');
        hours.textContent = general.businessHours || '';
        bottom.append(copy, hours);

        footer.replaceChildren(grid, bottom);
    }

    function applySeoAndBranding(data) {
        const general = data?.settings?.general || {};
        if (general.seo?.metaDescription) {
            let meta = document.querySelector('meta[name="description"]');
            if (!meta) {
                meta = document.createElement('meta');
                meta.name = 'description';
                document.head.appendChild(meta);
            }
            if (!meta.content) meta.content = general.seo.metaDescription;
        }
        if (general.faviconUrl && RoomstoreAPI.isSafeUrl(general.faviconUrl)) {
            let icon = document.querySelector('link[rel="icon"]');
            if (!icon) {
                icon = document.createElement('link');
                icon.rel = 'icon';
                document.head.appendChild(icon);
            }
            icon.href = general.faviconUrl;
        }
    }

    async function loadStorefront() {
        if (bootstrapPromise) return bootstrapPromise;
        const params = new URLSearchParams(window.location.search);
        const preview = params.get('themePreview') === 'draft' ? '?themePreview=draft' : '';
        bootstrapPromise = RoomstoreAPI.get(`/api/bootstrap${preview}`)
            .then(async data => {
                bootstrapData = data;
                if (data.csrfToken) RoomstoreAPI.setCsrfToken(data.csrfToken);
                if (data.theme) RoomstoreAPI.applyThemeToDocument(data.theme);
                applySeoAndBranding(data);
                renderAnnouncementBar(data);
                renderSiteHeader(data);
                renderSiteFooter(data);

                // Sync cart & wishlist for logged-in customers
                if (data.user && data.user.role === 'customer') {
                    try {
                        const localCart = getCart();
                        if (localCart.length) {
                            const merged = await RoomstoreAPI.put('/api/customer/cart', { items: localCart, mode: 'merge' });
                            if (merged?.items) await saveCart(merged.items, false);
                        } else {
                            const remote = await RoomstoreAPI.get('/api/customer/cart');
                            if (remote?.items) await saveCart(remote.items, false);
                        }
                        const wl = await RoomstoreAPI.get('/api/customer/wishlist');
                        if (wl?.items) saveWishlistIds(wl.items.map(i => i.id));
                    } catch { /* ignore */ }
                }

                updateGlobalBadge();
                return data;
            })
            .catch(() => {
                updateGlobalBadge();
                return null;
            });
        return bootstrapPromise;
    }

    // Live postMessage listener for Admin Theme Customizer iframe preview
    window.addEventListener('message', event => {
        if (event.origin !== window.location.origin) return;
        if (event.data && event.data.type === 'ROOMSTORE_THEME_PREVIEW' && event.data.theme) {
            RoomstoreAPI.applyThemeToDocument(event.data.theme);
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        loadStorefront();
    });

    global.RoomstoreStore = {
        loadStorefront,
        getBootstrapData: () => bootstrapData,
        getCart,
        saveCart,
        addProductToCart,
        getWishlistIds,
        isWishlisted,
        toggleWishlist,
        updateGlobalBadge
    };
    global.getCart = getCart;
    global.saveCart = saveCart;
    global.addProductToCart = addProductToCart;
    global.updateGlobalBadge = updateGlobalBadge;
})(window);
