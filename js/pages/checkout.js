/* ==========================================
   PURCHASE REQUEST CHECKOUT CONTROLLER (pages/checkout.html)
   ========================================== */
(function () {
    'use strict';

    function renderSummary(cart) {
        const container = document.getElementById('ckSummaryItems');
        container.replaceChildren();
        let subtotal = 0;
        cart.forEach(item => {
            const line = item.price * item.qty;
            subtotal += line;
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;justify-content:space-between;margin-bottom:8px;gap:10px;';
            const left = document.createElement('span');
            left.textContent = `${item.name} × ${item.qty}`;
            const right = document.createElement('strong');
            right.textContent = RoomstoreAPI.formatETB(line);
            row.append(left, right);
            container.appendChild(row);
        });
        document.getElementById('ckSubtotal').textContent = RoomstoreAPI.formatETB(subtotal);
    }

    document.addEventListener('DOMContentLoaded', async () => {
        const data = await RoomstoreStore.loadStorefront();
        const cart = RoomstoreStore.getCart();

        if (!cart.length) {
            document.getElementById('checkoutForm').hidden = true;
            document.getElementById('checkoutEmpty').hidden = false;
            return;
        }

        if (data?.user) {
            document.getElementById('ckName').value = data.user.name || '';
            document.getElementById('ckEmail').value = data.user.email || '';
            document.getElementById('ckPhone').value = data.user.phone || '';
        }

        renderSummary(cart);

        const form = document.getElementById('checkoutForm');
        form.addEventListener('submit', async e => {
            e.preventDefault();
            const submitBtn = document.getElementById('ckSubmitBtn');
            const notice = document.getElementById('checkoutNotice');
            const latestCart = RoomstoreStore.getCart();

            if (!latestCart.length) {
                form.hidden = true;
                document.getElementById('checkoutEmpty').hidden = false;
                return;
            }

            submitBtn.disabled = true;
            notice.textContent = 'Submitting purchase request...';

            try {
                const res = await RoomstoreAPI.post('/api/inquiries', {
                    type: 'purchase_request',
                    customerName: document.getElementById('ckName').value.trim(),
                    customerPhone: document.getElementById('ckPhone').value.trim(),
                    customerEmail: document.getElementById('ckEmail').value.trim(),
                    city: document.getElementById('ckCity').value.trim(),
                    deliveryAddress: document.getElementById('ckAddress').value.trim(),
                    message: document.getElementById('ckNotes').value.trim(),
                    _website: document.getElementById('ckHp').value,
                    items: latestCart.map(i => ({ productId: i.id, quantity: i.qty }))
                });

                try {
                    sessionStorage.setItem('fr_last_request', JSON.stringify(res));
                } catch { /* ignore */ }

                await RoomstoreStore.saveCart([]);
                window.location.href = '/pages/order-success.html';
            } catch (err) {
                notice.textContent = err.message || 'Unable to submit purchase request.';
                RoomstoreAPI.showToast(err.message, 'error');
                submitBtn.disabled = false;
            }
        });
    });
})();
