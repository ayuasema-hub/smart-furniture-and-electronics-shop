/* ==========================================
   POLICY & SUPPORT PAGES CONTROLLER
   ========================================== */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', async () => {
        const data = await RoomstoreStore.loadStorefront();
        const policies = data?.settings?.policies || {};
        const general = data?.settings?.general || {};

        const deliveryIntro = document.getElementById('policyDeliveryIntro');
        if (deliveryIntro && policies.deliveryIntro) deliveryIntro.textContent = policies.deliveryIntro;

        const returnsIntro = document.getElementById('policyReturnsIntro');
        if (returnsIntro && policies.returnsIntro) returnsIntro.textContent = policies.returnsIntro;

        const privacyIntro = document.getElementById('policyPrivacyIntro');
        if (privacyIntro && policies.privacyNotice) privacyIntro.textContent = policies.privacyNotice;

        const termsIntro = document.getElementById('policyTermsIntro');
        if (termsIntro && policies.termsNotice) termsIntro.textContent = policies.termsNotice;

        const contactLine = document.getElementById('policyContactLine');
        if (contactLine) {
            contactLine.textContent = [general.phone, general.email, general.address].filter(Boolean).join(' · ') || 'See Contact page for current details.';
        }
    });
})();
