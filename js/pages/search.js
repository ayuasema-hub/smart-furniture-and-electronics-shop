/* ==========================================
   SEARCH PAGE CONTROLLER (pages/search.html)
   ========================================== */
(function () {
    'use strict';

    async function runSearch(query) {
        const grid = document.getElementById('searchResults');
        const label = document.getElementById('searchResultLabel');
        const emptyBox = document.getElementById('searchNoResults');

        if (!query) {
            grid.replaceChildren();
            label.textContent = 'Enter a product name, category, or room to search.';
            emptyBox.hidden = true;
            return;
        }

        renderSkeletons(grid, 4);
        try {
            const res = await RoomstoreAPI.get(`/api/products?q=${encodeURIComponent(query)}&limit=24`);
            const results = res.products || [];
            grid.replaceChildren(...results.map(buildProductCard).filter(Boolean));
            label.textContent = `${res.pagination?.total ?? results.length} matching product(s)`;
            emptyBox.hidden = results.length > 0;
            if (!results.length) {
                await renderProductCollectionFromApi('#popularSearchProducts', 'featured=1&limit=4');
            }
        } catch {
            grid.replaceChildren();
            label.textContent = 'Search failed. Please try again.';
        }
    }

    document.addEventListener('DOMContentLoaded', async () => {
        await RoomstoreStore.loadStorefront();
        const input = document.getElementById('searchPageInput');
        const params = new URLSearchParams(window.location.search);
        input.value = params.get('q') || params.get('search') || '';
        document.getElementById('searchPageForm').addEventListener('submit', e => {
            e.preventDefault();
            const q = input.value.trim();
            history.replaceState(null, '', `?q=${encodeURIComponent(q)}`);
            runSearch(q);
        });
        runSearch(input.value.trim());
    });
})();
