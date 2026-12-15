/* ==========================================
   CUSTOMER ACCOUNT & AUTH CONTROLLER (pages/login.html)
   ========================================== */
(function () {
    'use strict';

    function showAuthPanel(panelId) {
        ['panelLogin', 'panelRegister', 'panelReset'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.hidden = id !== panelId;
        });
        document.querySelectorAll('[data-auth-tab]').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.authTab === panelId);
        });
    }

    function showDashboardTab(tabId) {
        ['tabWishlist', 'tabInquiries', 'tabSecurity'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.hidden = id !== tabId;
        });
        document.querySelectorAll('[data-dash-tab]').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.dashTab === tabId);
        });
    }

    async function loadCustomerDashboard(user) {
        document.getElementById('authGuestSection').hidden = true;
        document.getElementById('accountDashboardSection').hidden = false;
        document.getElementById('acctUserName').textContent = user.name;
        document.getElementById('acctUserEmail').textContent = user.email;

        if (user.role === 'super_admin' || user.role === 'staff_admin') {
            document.getElementById('adminShortcutLink').hidden = false;
        }

        // Load Wishlist
        const wlGrid = document.getElementById('wishlistGrid');
        try {
            const wl = await RoomstoreAPI.get('/api/customer/wishlist');
            const items = wl.items || [];
            if (!items.length) {
                wlGrid.innerHTML = '<p class="cart-empty-msg">You have no saved favorites yet. Browse the shop to save items.</p>';
            } else {
                wlGrid.replaceChildren(...items.map(buildProductCard).filter(Boolean));
            }
        } catch {
            wlGrid.innerHTML = '<p class="cart-empty-msg">Unable to load saved favorites.</p>';
        }

        // Load Inquiry History
        const inqBody = document.getElementById('myInquiriesBody');
        try {
            const inqRes = await RoomstoreAPI.get('/api/customer/inquiries');
            const rows = inqRes.inquiries || [];
            inqBody.replaceChildren();
            if (!rows.length) {
                inqBody.innerHTML = '<tr><td colspan="5">You have not submitted any inquiries or purchase requests yet.</td></tr>';
            } else {
                rows.forEach(r => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${r.reference_code}</strong></td>
                        <td>${r.type.replace('_', ' ')}</td>
                        <td>${r.subject || '-'}</td>
                        <td><span class="stock-pill in-stock">${r.status}</span></td>
                        <td>${r.total_estimated > 0 ? RoomstoreAPI.formatETB(r.total_estimated) : '-'}</td>
                    `;
                    inqBody.appendChild(tr);
                });
            }
        } catch {
            inqBody.innerHTML = '<tr><td colspan="5">Unable to load inquiry history.</td></tr>';
        }
    }

    document.addEventListener('DOMContentLoaded', async () => {
        const data = await RoomstoreStore.loadStorefront();
        if (data?.user) {
            await loadCustomerDashboard(data.user);
            if (window.location.hash === '#wishlist') showDashboardTab('tabWishlist');
        }

        document.querySelectorAll('[data-auth-tab]').forEach(btn => {
            btn.addEventListener('click', () => showAuthPanel(btn.dataset.authTab));
        });
        document.querySelectorAll('[data-dash-tab]').forEach(btn => {
            btn.addEventListener('click', () => showDashboardTab(btn.dataset.dashTab));
        });

        // Sign In
        document.getElementById('customerLoginForm')?.addEventListener('submit', async e => {
            e.preventDefault();
            const msg = document.getElementById('loginMsg');
            msg.textContent = '';
            try {
                const res = await RoomstoreAPI.post('/api/auth/login', {
                    email: document.getElementById('loginEmail').value.trim(),
                    password: document.getElementById('loginPassword').value
                });
                RoomstoreAPI.showToast('Signed in successfully.', 'success');
                if (res.user.role === 'super_admin' || res.user.role === 'staff_admin') {
                    window.location.href = '/pages/admin.html';
                } else {
                    window.location.reload();
                }
            } catch (err) {
                msg.textContent = err.message;
            }
        });

        // Register
        document.getElementById('customerRegisterForm')?.addEventListener('submit', async e => {
            e.preventDefault();
            const msg = document.getElementById('registerMsg');
            msg.textContent = '';
            try {
                await RoomstoreAPI.post('/api/auth/register', {
                    name: document.getElementById('regName').value.trim(),
                    email: document.getElementById('regEmail').value.trim(),
                    phone: document.getElementById('regPhone').value.trim(),
                    password: document.getElementById('regPassword').value
                });
                RoomstoreAPI.showToast('Account created!', 'success');
                window.location.reload();
            } catch (err) {
                msg.textContent = err.message;
            }
        });

        // Forgot & Reset Password
        document.getElementById('forgotForm')?.addEventListener('submit', async e => {
            e.preventDefault();
            const msg = document.getElementById('resetMsg');
            try {
                const res = await RoomstoreAPI.post('/api/auth/forgot-password', {
                    email: document.getElementById('forgotEmail').value.trim()
                });
                msg.textContent = res.message + (res.devResetToken ? ` (Dev reset token: ${res.devResetToken})` : '');
                if (res.devResetToken) {
                    document.getElementById('resetTokenInput').value = res.devResetToken;
                }
            } catch (err) {
                msg.textContent = err.message;
            }
        });

        document.getElementById('resetConfirmForm')?.addEventListener('submit', async e => {
            e.preventDefault();
            const msg = document.getElementById('resetMsg');
            try {
                const res = await RoomstoreAPI.post('/api/auth/reset-password', {
                    token: document.getElementById('resetTokenInput').value.trim(),
                    newPassword: document.getElementById('resetNewPassword').value
                });
                msg.textContent = res.message;
                RoomstoreAPI.showToast('Password updated. You can now sign in.', 'success');
                showAuthPanel('panelLogin');
            } catch (err) {
                msg.textContent = err.message;
            }
        });

        // Change Password (logged in)
        document.getElementById('changePwdForm')?.addEventListener('submit', async e => {
            e.preventDefault();
            const msg = document.getElementById('changePwdMsg');
            try {
                const res = await RoomstoreAPI.post('/api/auth/change-password', {
                    currentPassword: document.getElementById('currPwd').value,
                    newPassword: document.getElementById('newPwd').value
                });
                msg.textContent = res.message;
                e.target.reset();
            } catch (err) {
                msg.textContent = err.message;
            }
        });

        // Logout
        document.getElementById('customerLogoutBtn')?.addEventListener('click', async () => {
            await RoomstoreAPI.post('/api/auth/logout', {});
            window.location.reload();
        });
    });
})();
