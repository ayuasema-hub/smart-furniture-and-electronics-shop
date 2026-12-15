/* ==========================================
   PRODUCT DETAILS PAGE CONTROLLER (pages/product.html)
   ========================================== */
(function () {
    'use strict';

    let currentProduct = null;

    function updateQty(delta) {
        const input = document.getElementById('qtyInput');
        const maxStock = currentProduct && currentProduct.stockQty > 0 ? Math.min(99, currentProduct.stockQty) : 99;
        const next = Math.min(maxStock, Math.max(1, (Number(input.value) || 1) + delta));
        input.value = String(next);
    }

    function selectImage(btn, url) {
        document.getElementById('mainProductImg').src = url;
        document.querySelectorAll('.thumb-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    }

    function injectStructuredData(p) {
        const existing = document.getElementById('product-jsonld');
        if (existing) existing.remove();
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.id = 'product-jsonld';
        script.textContent = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: p.name,
            description: p.description,
            brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
            image: p.images,
            offers: {
                '@type': 'Offer',
                priceCurrency: 'ETB',
                price: p.price,
                availability: p.isAvailable && p.stockQty > 0
                    ? 'https://schema.org/InStock'
                    : 'https://schema.org/OutOfStock'
            }
        });
        document.head.appendChild(script);
    }

    async function renderRecentlyViewed(currentId) {
        let ids = [];
        try { ids = JSON.parse(localStorage.getItem('furniture_recently_viewed') || '[]'); } catch { ids = []; }
        ids = [currentId, ...ids.filter(id => id !== currentId)].slice(0, 6);
        try { localStorage.setItem('furniture_recently_viewed', JSON.stringify(ids)); } catch { /* ignore */ }

        const others = ids.filter(id => id !== currentId).slice(0, 4);
        const grid = document.getElementById('recentGrid');
        const header = document.getElementById('recentHeader');
        if (!others.length) {
            if (header) header.hidden = true;
            return;
        }
        const loaded = await Promise.all(
            others.map(id => RoomstoreAPI.get(`/api/products/${encodeURIComponent(id)}`).then(r => r.product).catch(() => null))
        );
        const valid = loaded.filter(Boolean);
        if (!valid.length) {
            if (header) header.hidden = true;
            return;
        }
        grid.replaceChildren(...valid.map(buildProductCard).filter(Boolean));
    }

    function syncWishlistButton() {
        const btn = document.getElementById('wishlistBtn');
        if (!btn || !currentProduct) return;
        const wished = RoomstoreStore.isWishlisted(currentProduct.id);
        btn.classList.toggle('is-active', wished);
        btn.setAttribute('aria-pressed', String(wished));
        btn.innerHTML = `<i class="${wished ? 'fa-solid' : 'fa-regular'} fa-heart" aria-hidden="true"></i> ${wished ? 'Saved in Favorites' : 'Save to Favorites'}`;
    }

    document.addEventListener('DOMContentLoaded', async () => {
        await RoomstoreStore.loadStorefront();
        const id = new URLSearchParams(window.location.search).get('id');
        if (!id) {
            document.getElementById('productContent').hidden = true;
            document.getElementById('productNotFound').hidden = false;
            return;
        }

        try {
            const data = await RoomstoreAPI.get(`/api/products/${encodeURIComponent(id)}`);
            currentProduct = data.product;
            const related = data.related || [];

            document.title = `${currentProduct.name} | Furniture Roomstore`;
            document.getElementById('productName').textContent = currentProduct.name;
            document.getElementById('breadcrumbProduct').textContent = currentProduct.name;
            document.getElementById('productPriceVal').textContent = RoomstoreAPI.formatETB(currentProduct.price);
            document.getElementById('productDesc').textContent = currentProduct.shortDescription || currentProduct.description || '';
            document.getElementById('productDescriptionDetails').textContent = currentProduct.description || 'No additional description available.';

            if (currentProduct.brand) {
                const b = document.getElementById('productBrand');
                b.textContent = currentProduct.brand;
                b.hidden = false;
            }
            if (currentProduct.isPromotional && Number(currentProduct.oldPrice) > Number(currentProduct.price)) {
                const oldEl = document.getElementById('productOldPrice');
                oldEl.textContent = `Was ${RoomstoreAPI.formatETB(currentProduct.oldPrice)}`;
                oldEl.hidden = false;
            }

            const inStock = currentProduct.isAvailable && currentProduct.stockQty > 0;
            const availEl = document.getElementById('productCategory');
            availEl.innerHTML = `<span class="stock-pill ${inStock ? (currentProduct.stockQty <= 3 ? 'low-stock' : 'in-stock') : 'out-of-stock'}">${inStock ? `In Stock (${currentProduct.stockQty} available)` : 'Currently Out of Stock'}</span> · ${currentProduct.categoryName} · ${currentProduct.room}`;

            const addBtn = document.getElementById('addToCartBtn');
            const buyBtn = document.getElementById('buyNowBtn');
            if (!inStock) {
                addBtn.disabled = true;
                addBtn.textContent = 'Out of Stock';
                buyBtn.disabled = true;
            }

            const gallery = [...new Set((currentProduct.images || []).filter(Boolean))];
            if (!gallery.length && currentProduct.image) gallery.push(currentProduct.image);
            const mainImg = document.getElementById('mainProductImg');
            mainImg.src = gallery[0] || '';
            mainImg.alt = currentProduct.name;

            const thumbRow = document.getElementById('thumbRow');
            gallery.forEach((src, index) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `thumb-item${index === 0 ? ' active' : ''}`;
                btn.setAttribute('aria-label', `View image ${index + 1}`);
                btn.addEventListener('click', () => selectImage(btn, src));
                const img = document.createElement('img');
                img.src = src;
                img.alt = '';
                btn.appendChild(img);
                thumbRow.appendChild(btn);
            });

            // Features
            const featList = document.getElementById('productFeatures');
            if (Array.isArray(currentProduct.features) && currentProduct.features.length) {
                currentProduct.features.forEach(f => {
                    const li = document.createElement('li');
                    li.textContent = f;
                    featList.appendChild(li);
                });
            } else {
                featList.hidden = true;
            }

            // Specifications
            const specList = document.getElementById('productSpecifications');
            const specs = Array.isArray(currentProduct.specifications) ? currentProduct.specifications : [];
            if (specs.length) {
                specs.forEach(s => {
                    const dt = document.createElement('dt');
                    dt.textContent = s.key;
                    const dd = document.createElement('dd');
                    dd.textContent = s.value;
                    specList.append(dt, dd);
                });
            } else {
                const p = document.createElement('p');
                p.textContent = 'Contact our team for detailed dimensions and material specifications.';
                specList.appendChild(p);
            }

            // Related
            const relatedGrid = document.getElementById('relatedGrid');
            relatedGrid.replaceChildren(...related.map(buildProductCard).filter(Boolean));

            syncWishlistButton();
            injectStructuredData(currentProduct);
            renderRecentlyViewed(currentProduct.id);
        } catch {
            document.getElementById('productContent').hidden = true;
            document.getElementById('productNotFound').hidden = false;
            document.querySelector('.related-products-section').hidden = true;
            return;
        }

        document.getElementById('qtyDecBtn')?.addEventListener('click', () => updateQty(-1));
        document.getElementById('qtyIncBtn')?.addEventListener('click', () => updateQty(1));
        document.getElementById('addToCartBtn')?.addEventListener('click', async () => {
            const qty = Math.max(1, Math.floor(Number(document.getElementById('qtyInput').value) || 1));
            await RoomstoreStore.addProductToCart(currentProduct, qty);
        });
        document.getElementById('buyNowBtn')?.addEventListener('click', async () => {
            const qty = Math.max(1, Math.floor(Number(document.getElementById('qtyInput').value) || 1));
            const ok = await RoomstoreStore.addProductToCart(currentProduct, qty);
            if (ok) window.location.href = '/pages/checkout.html';
        });
        document.getElementById('wishlistBtn')?.addEventListener('click', async () => {
            await RoomstoreStore.toggleWishlist(currentProduct.id);
            syncWishlistButton();
        });

        // Product Inquiry Modal
        const modal = document.getElementById('productInquiryModal');
        const openModal = () => {
            const user = RoomstoreStore.getBootstrapData()?.user;
            if (user) {
                document.getElementById('inqName').value = user.name || '';
                document.getElementById('inqEmail').value = user.email || '';
                document.getElementById('inqPhone').value = user.phone || '';
            }
            document.getElementById('inqProductLabel').textContent = `Product: ${currentProduct.name} (${RoomstoreAPI.formatETB(currentProduct.price)})`;
            modal.hidden = false;
        };
        document.getElementById('askProductBtn')?.addEventListener('click', openModal);
        document.getElementById('closeInquiryModal')?.addEventListener('click', () => { modal.hidden = true; });
        modal?.addEventListener('click', e => { if (e.target === modal) modal.hidden = true; });

        document.getElementById('productInquiryForm')?.addEventListener('submit', async e => {
            e.preventDefault();
            const submitBtn = document.getElementById('inqSubmitBtn');
            const statusEl = document.getElementById('inqStatus');
            submitBtn.disabled = true;
            statusEl.textContent = '';
            try {
                const res = await RoomstoreAPI.post('/api/inquiries', {
                    type: 'product_inquiry',
                    customerName: document.getElementById('inqName').value.trim(),
                    customerEmail: document.getElementById('inqEmail').value.trim(),
                    customerPhone: document.getElementById('inqPhone').value.trim(),
                    subject: `Product Inquiry: ${currentProduct.name}`,
                    message: document.getElementById('inqMessage').value.trim(),
                    _website: document.getElementById('inqHp').value,
                    items: [{ productId: currentProduct.id, quantity: Number(document.getElementById('qtyInput').value) || 1 }]
                });
                RoomstoreAPI.showToast(`Inquiry sent! Reference: ${res.referenceCode}`, 'success');
                statusEl.textContent = `Inquiry submitted! Reference code: ${res.referenceCode}. Our team will contact you shortly.`;
                document.getElementById('inqMessage').value = '';
            } catch (err) {
                statusEl.textContent = err.message || 'Unable to submit inquiry.';
                RoomstoreAPI.showToast(err.message, 'error');
            } finally {
                submitBtn.disabled = false;
            }
        });
    });
})();
