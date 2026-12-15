/* ==========================================
   FURNITURE ROOMSTORE - PRODUCT CARD & GRID RENDERING
   ========================================== */

(function (global) {
    'use strict';

    function buildProductCard(p) {
        if (!p || !Number.isFinite(Number(p.price)) || Number(p.price) <= 0) return null;

        const card = document.createElement('article');
        card.className = 'product-card';
        card.dataset.productId = p.id;

        const productUrl = `/pages/product.html?id=${encodeURIComponent(p.id)}`;
        const imageLink = document.createElement('a');
        imageLink.href = productUrl;
        imageLink.className = 'product-img-wrap';

        const image = document.createElement('img');
        image.src = p.image || '';
        image.alt = p.name;
        image.loading = 'lazy';
        image.decoding = 'async';
        imageLink.appendChild(image);

        if (p.isPromotional && Number(p.oldPrice) > Number(p.price)) {
            const pct = Math.round((1 - Number(p.price) / Number(p.oldPrice)) * 100);
            const badge = document.createElement('span');
            badge.className = 'product-badge';
            badge.textContent = pct > 0 ? `-${pct}%` : 'Promo';
            imageLink.appendChild(badge);
        }

        const eyebrow = document.createElement('div');
        eyebrow.className = 'product-eyebrow';
        eyebrow.textContent = [p.categoryName, p.room].filter(Boolean).join(' · ');

        const info = document.createElement('div');
        info.className = 'product-info-top';

        const title = document.createElement('a');
        title.href = productUrl;
        title.className = 'product-title';
        title.textContent = p.name;
        title.title = p.name;

        const price = document.createElement('span');
        price.className = 'product-price';
        price.textContent = RoomstoreAPI.formatETB(p.price);

        info.append(title, price);

        const meta = document.createElement('div');
        meta.className = 'product-meta';

        const leftMeta = document.createElement('div');
        const stockBadge = document.createElement('span');
        const inStock = p.isAvailable && Number(p.stockQty) > 0;
        stockBadge.className = `stock-pill ${inStock ? (p.stockQty <= 3 ? 'low-stock' : 'in-stock') : 'out-of-stock'}`;
        stockBadge.textContent = inStock ? (p.stockQty <= 3 ? `Low stock (${p.stockQty})` : 'Available') : 'Out of stock';
        leftMeta.appendChild(stockBadge);

        if (p.isPromotional && Number(p.oldPrice) > Number(p.price)) {
            const oldPrice = document.createElement('span');
            oldPrice.className = 'old-price';
            oldPrice.textContent = RoomstoreAPI.formatETB(p.oldPrice);
            leftMeta.appendChild(oldPrice);
        }

        const actions = document.createElement('div');
        actions.className = 'product-card-actions';

        const wishBtn = document.createElement('button');
        wishBtn.type = 'button';
        const wished = global.RoomstoreStore ? global.RoomstoreStore.isWishlisted(p.id) : false;
        wishBtn.className = `action-circle${wished ? ' is-wishlisted' : ''}`;
        wishBtn.dataset.wishlistId = p.id;
        wishBtn.title = `Save ${p.name} to favorites`;
        wishBtn.setAttribute('aria-label', `Save ${p.name} to favorites`);
        wishBtn.setAttribute('aria-pressed', String(wished));
        wishBtn.innerHTML = '<i class="fa-regular fa-heart" aria-hidden="true"></i>';
        wishBtn.addEventListener('click', () => {
            if (global.RoomstoreStore) global.RoomstoreStore.toggleWishlist(p.id, wishBtn);
        });

        const addButton = document.createElement('button');
        addButton.type = 'button';
        addButton.className = 'action-circle';
        addButton.disabled = !inStock;
        addButton.title = inStock ? `Add ${p.name} to cart` : `${p.name} is out of stock`;
        addButton.setAttribute('aria-label', inStock ? `Add ${p.name} to cart` : `${p.name} out of stock`);
        addButton.innerHTML = '<i class="fa-solid fa-cart-shopping" aria-hidden="true"></i>';
        addButton.addEventListener('click', () => {
            if (global.RoomstoreStore) global.RoomstoreStore.addProductToCart(p, 1);
        });

        actions.append(wishBtn, addButton);
        meta.append(leftMeta, actions);

        card.append(imageLink, eyebrow, info, meta);
        return card;
    }

    function renderSkeletons(container, count = 4) {
        if (!container) return;
        container.replaceChildren();
        for (let i = 0; i < count; i++) {
            const sk = document.createElement('div');
            sk.className = 'skeleton-card';
            container.appendChild(sk);
        }
    }

    async function renderProductCollectionFromApi(targetSelector, queryString, emptyMessage = 'No products are available in this collection yet.') {
        const el = document.querySelector(targetSelector);
        if (!el) return [];
        renderSkeletons(el, 4);
        try {
            const data = await RoomstoreAPI.get(`/api/products?${queryString}`);
            const cards = (data.products || []).map(buildProductCard).filter(Boolean);
            el.replaceChildren(...cards);
            if (!cards.length) {
                const empty = document.createElement('p');
                empty.className = 'cart-empty-msg';
                empty.textContent = emptyMessage;
                el.appendChild(empty);
            }
            return data.products || [];
        } catch {
            el.replaceChildren();
            const err = document.createElement('p');
            err.className = 'cart-empty-msg';
            err.textContent = 'Unable to load products right now.';
            el.appendChild(err);
            return [];
        }
    }

    global.buildProductCard = buildProductCard;
    global.renderSkeletons = renderSkeletons;
    global.renderProductCollectionFromApi = renderProductCollectionFromApi;
})(window);
