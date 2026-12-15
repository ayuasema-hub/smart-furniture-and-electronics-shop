/* ==========================================
   ADMIN LOGIN CONTROLLER (pages/admin-login.html)
   ========================================== */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', async () => {
        try {
            const me = await RoomstoreAPI.get('/api/auth/me');
            if (me?.csrfToken) RoomstoreAPI.setCsrfToken(me.csrfToken);
            if (me?.user && (me.user.role === 'super_admin' || me.user.role === 'staff_admin')) {
                window.location.href = '/pages/admin.html';
                return;
            }
        } catch { /* ignore */ }

        const form = document.getElementById('adminLoginForm');
        const msg = document.getElementById('adminLoginMsg');
        const btn = document.getElementById('adminLoginBtn');

        form.addEventListener('submit', async e => {
            e.preventDefault();
            btn.disabled = true;
            msg.textContent = '';
            try {
                await RoomstoreAPI.post('/api/auth/login', {
                    email: document.getElementById('adminEmail').value.trim(),
                    password: document.getElementById('adminPassword').value,
                    scope: 'admin'
                });
                window.location.href = '/pages/admin.html';
            } catch (err) {
                msg.textContent = err.message || 'Authentication failed.';
                btn.disabled = false;
            }
        });
    });
})();
