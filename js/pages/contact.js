/* ==========================================
   CONTACT PAGE CONTROLLER (pages/contact.html)
   ========================================== */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', async () => {
        const data = await RoomstoreStore.loadStorefront();
        const general = data?.settings?.general || {};

        document.getElementById('infoAddress').textContent = general.address || 'Showroom address not configured yet.';
        document.getElementById('infoPhone').textContent = general.phone || 'Phone not configured yet.';
        document.getElementById('infoEmail').textContent = general.email || 'Email not configured yet.';
        document.getElementById('infoHours').textContent = general.businessHours || 'Hours not configured yet.';

        const whatsappLink = document.getElementById('whatsappBtn');
        const cleanWa = String(general.whatsapp || '').replace(/[^\d]/g, '');
        if (cleanWa) {
            whatsappLink.href = `https://wa.me/${cleanWa}`;
            whatsappLink.hidden = false;
        }

        if (data?.user) {
            document.getElementById('contactName').value = data.user.name || '';
            document.getElementById('contactEmail').value = data.user.email || '';
            document.getElementById('contactPhone').value = data.user.phone || '';
        }

        const form = document.getElementById('contactForm');
        const statusEl = document.getElementById('contact-form-status');
        const submitBtn = document.getElementById('contactSubmitBtn');

        form.addEventListener('submit', async e => {
            e.preventDefault();
            submitBtn.disabled = true;
            statusEl.textContent = 'Sending your message...';
            try {
                const res = await RoomstoreAPI.post('/api/inquiries', {
                    type: 'general_contact',
                    customerName: document.getElementById('contactName').value.trim(),
                    customerEmail: document.getElementById('contactEmail').value.trim(),
                    customerPhone: document.getElementById('contactPhone').value.trim(),
                    subject: document.getElementById('contactSubject').value || 'General Inquiry',
                    message: document.getElementById('contactMessage').value.trim(),
                    _website: document.getElementById('contactHp').value
                });
                statusEl.textContent = `Message sent! Reference code: ${res.referenceCode}. Our team will respond soon.`;
                RoomstoreAPI.showToast(`Inquiry received (${res.referenceCode})`, 'success');
                form.reset();
            } catch (err) {
                statusEl.textContent = err.message || 'Could not send your message.';
                RoomstoreAPI.showToast(err.message, 'error');
            } finally {
                submitBtn.disabled = false;
            }
        });
    });
})();
