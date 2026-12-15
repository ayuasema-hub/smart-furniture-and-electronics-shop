/* ==========================================
   PURCHASE REQUEST CONFIRMATION (pages/order-success.html)
   ========================================== */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', async () => {
        await RoomstoreStore.loadStorefront();
        let data = null;
        try { data = JSON.parse(sessionStorage.getItem('fr_last_request') || 'null'); } catch { data = null; }

        if (data && data.referenceCode) {
            document.getElementById('orderIdDisplay').textContent = data.referenceCode;
            document.getElementById('demoOrderDetails').textContent = `Estimated Items Subtotal: ${RoomstoreAPI.formatETB(data.totalEstimated || 0)}. Status: Received by store.`;
            const list = document.getElementById('requestItemsList');
            (data.items || []).forEach(it => {
                const li = document.createElement('li');
                li.textContent = `${it.productName} × ${it.quantity} — ${RoomstoreAPI.formatETB(it.subtotal)}`;
                list.appendChild(li);
            });
            document.getElementById('orderConfirmation').hidden = false;
            document.getElementById('noOrder').hidden = true;
        }
    });
})();
