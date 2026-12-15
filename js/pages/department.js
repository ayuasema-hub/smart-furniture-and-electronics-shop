/* ==========================================
   DEPARTMENT LANDING CONTROLLER (furniture.html / electronics.html)
   ========================================== */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', async () => {
        const grid = document.getElementById('departmentGrid');
        if (!grid) return;
        const department = grid.dataset.department || 'furniture';
        const data = await RoomstoreStore.loadStorefront();

        const catNav = document.getElementById('departmentCategories');
        if (catNav && data?.categories) {
            catNav.replaceChildren();
            data.categories
                .filter(c => c.department === department)
                .forEach(c => {
                    const a = document.createElement('a');
                    a.href = `/pages/shop.html?category=${encodeURIComponent(c.slug)}`;
                    a.textContent = c.name;
                    catNav.appendChild(a);
                });
        }

        await renderProductCollectionFromApi('#departmentGrid', `department=${encodeURIComponent(department)}&limit=12`);
    });
})();
