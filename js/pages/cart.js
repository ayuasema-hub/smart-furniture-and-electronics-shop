/* ==========================================
   CART PAGE CONTROLLER (pages/cart.html)
   ========================================== */
(function () {
    'use strict';

    let verifiedAvailability = new Map();

    function makeEl(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    async function refreshCartFromCatalogue() {
        const cart = RoomstoreStore.getCart();
        if (!cart.length) return cart;

        const updated = [];
        for (const item of cart) {
            try {
                const res = await RoomstoreAPI.get(`/api/products/${encodeURIComponent(item.id)}`);
                const p = res.product;
                const avail = Boolean(p.isAvailable) && Number(p.stockQty) > 0;
                verifiedAvailability.set(item.id, { avail, stockQty: p.stockQty });
                updated.push({
                    id: p.id,
                    name: p.name,
                    price: Number(p.price),
                    qty: Math.min(item.qty, Math.max(1, p.stockQty || item.qty)),
                    image: p.image || item.image,
                    isAvailable: avail
                });
            } catch {
                verifiedAvailability.set(item.id, { avail: false, stockQty: 0 });
                updated.push({ ...item, isAvailable: false });
            }
        }
        await RoomstoreStore.saveCart(updated);
        return updated;
    }

    function renderCart() {
        const cart = RoomstoreStore.getCart();
        const container = document.getElementById('cartItemsContainer');
        container.querySelectorAll('.cart-item-row, .cart-empty-msg').forEach(r => r.remove());

        const clearBtn = document.getElementById('clearCartBtn');
        const checkoutBtn = document.getElementById('proceedCheckoutBtn');
        const warningBanner = document.getElementById('unavailableBanner');

        if (!cart.length) {
            const empty = makeEl('div', 'cart-empty-msg');
            empty.appendChild(makeEl('p', '', 'Your shopping cart is empty.'));
            const shopLink = makeEl('a', 'btn-gold', 'Continue shopping');
            shopLink.href = '/pages/shop.html';
            shopLink.style.marginTop = '12px';
            empty.appendChild(shopLink);
            container.appendChild(empty);
            document.getElementById('summarySubtotal').textContent = RoomstoreAPI.formatETB(0);
            document.getElementById('summaryTotal').textContent = RoomstoreAPI.formatETB(0);
            if (clearBtn) clearBtn.hidden = true;
            if (checkoutBtn) checkoutBtn.disabled = true;
            if (warningBanner) warningBanner.hidden = true;
            return;
        }

        if (clearBtn) clearBtn.hidden = false;
        let hasUnavailable = false;
        let subtotal = 0;

        cart.forEach((item, index) => {
            const availInfo = verifiedAvailability.get(item.id);
            const isAvailable = availInfo ? availInfo.avail : item.isAvailable !== false;
            if (!isAvailable) hasUnavailable = true;

            const row = makeEl('div', 'cart-item-row');
            const thumb = makeEl('div', 'cart-thumb');
            const img = document.createElement('img');
            img.src = RoomstoreAPI.isSafeUrl(item.image) ? item.image : '';
            img.alt = item.name;
            thumb.appendChild(img);

            const details = makeEl('div', 'cart-item-details');
            const titleLink = makeEl('a', '', item.name);
            titleLink.href = `/pages/product.html?id=${encodeURIComponent(item.id)}`;
            const h4 = document.createElement('h4');
            h4.appendChild(titleLink);
            details.appendChild(h4);
            details.appendChild(makeEl('span', 'gold-price', RoomstoreAPI.formatETB(item.price)));
            if (!isAvailable) {
                const pill = makeEl('span', 'stock-pill out-of-stock', 'Currently unavailable — remove to proceed');
                details.appendChild(pill);
            }

            const spacer = document.createElement('div');
            const qtyCol = document.createElement('div');
            const pill = makeEl('div', 'cart-qty-pill');
            const dec = makeEl('button', '', '-');
            dec.type = 'button';
            dec.setAttribute('aria-label', `Decrease ${item.name} quantity`);
            dec.addEventListener('click', async () => {
                const c = RoomstoreStore.getCart();
                if (!c[index]) return;
                c[index].qty = Math.max(1, c[index].qty - 1);
                await RoomstoreStore.saveCart(c);
                renderCart();
            });
            const qtySpan = makeEl('span', 'item-qty', String(item.qty));
            const inc = makeEl('button', '', '+');
            inc.type = 'button';
            inc.setAttribute('aria-label', `Increase ${item.name} quantity`);
            inc.addEventListener('click', async () => {
                const c = RoomstoreStore.getCart();
                if (!c[index]) return;
                const maxStock = availInfo?.stockQty > 0 ? Math.min(99, availInfo.stockQty) : 99;
                c[index].qty = Math.min(maxStock, c[index].qty + 1);
                await RoomstoreStore.saveCart(c);
                renderCart();
            });
            pill.append(dec, qtySpan, inc);
            qtyCol.appendChild(pill);

            const subCol = makeEl('div', 'cart-subtotal-col');
            const removeBtn = makeEl('button', 'remove-link', 'Remove');
            removeBtn.type = 'button';
            removeBtn.addEventListener('click', async () => {
                const c = RoomstoreStore.getCart();
                c.splice(index, 1);
                await RoomstoreStore.saveCart(c);
                renderCart();
            });
            const lineTotal = item.price * item.qty;
            if (isAvailable) subtotal += lineTotal;
            subCol.append(removeBtn, makeEl('span', 'item-subtotal-val', RoomstoreAPI.formatETB(lineTotal)));

            row.append(thumb, details, spacer, qtyCol, subCol);
            container.appendChild(row);
        });

        document.getElementById('summarySubtotal').textContent = RoomstoreAPI.formatETB(subtotal);
        document.getElementById('summaryTotal').textContent = RoomstoreAPI.formatETB(subtotal);
        if (warningBanner) warningBanner.hidden = !hasUnavailable;
        if (checkoutBtn) checkoutBtn.disabled = hasUnavailable || subtotal <= 0;
    }

    document.addEventListener('DOMContentLoaded', async () => {
        await RoomstoreStore.loadStorefront();
        renderCart();
        await refreshCartFromCatalogue();
        renderCart();

        document.getElementById('clearCartBtn')?.addEventListener('click', async () => {
            await RoomstoreStore.saveCart([]);
            renderCart();
            RoomstoreAPI.showToast('Cart cleared.', 'info');
        });

        document.getElementById('proceedCheckoutBtn')?.addEventListener('click', () => {
            if (!RoomstoreStore.getCart().length) {
                RoomstoreAPI.showToast('Your cart is empty.', 'error');
                return;
            }
            window.location.href = '/pages/checkout.html';
        });
    });
})();
