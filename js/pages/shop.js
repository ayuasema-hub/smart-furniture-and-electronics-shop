/* ==========================================
   SHOP PAGE CONTROLLER (pages/shop.html)
   ========================================== */
(function () {
    'use strict';

    let currentPage = 1;
    let searchTimer = null;

    function buildCategoryCheckboxes(categories) {
        const list = document.getElementById('categoryFilterList');
        if (!list) return;
        list.replaceChildren();
        (categories || []).forEach(cat => {
            const li = document.createElement('li');
            const label = document.createElement('label');
            label.className = 'checkbox-label';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.dataset.filter = 'category';
            input.dataset.value = cat.slug;
            input.addEventListener('change', () => { currentPage = 1; applyFilters(); });
            label.append(input, document.createTextNode(` ${cat.name}`));
            li.appendChild(label);
            list.appendChild(li);
        });
    }

    function readFilters() {
        const boxes = Array.from(document.querySelectorAll('.filter-sidebar input[type="checkbox"]:checked'));
        return {
            departments: boxes.filter(b => b.dataset.filter === 'department').map(b => b.dataset.value),
            categories: boxes.filter(b => b.dataset.filter === 'category').map(b => b.dataset.value),
            rooms: boxes.filter(b => b.dataset.filter === 'room').map(b => b.dataset.value),
            prices: boxes.filter(b => b.dataset.filter === 'price').map(b => b.dataset.value),
            availableOnly: Boolean(document.getElementById('availableFilter')?.checked),
            promoOnly: Boolean(document.getElementById('saleFilter')?.checked),
            search: (document.getElementById('searchInput')?.value || '').trim(),
            sort: document.getElementById('sortSelect')?.value || 'featured',
            page: currentPage
        };
    }

    function syncUrl(filters) {
        const params = new URLSearchParams();
        filters.departments.forEach(v => params.append('department', v));
        filters.categories.forEach(v => params.append('category', v));
        filters.rooms.forEach(v => params.append('room', v));
        filters.prices.forEach(v => params.append('price', v));
        if (filters.availableOnly) params.set('available', '1');
        if (filters.promoOnly) params.set('promo', '1');
        if (filters.search) params.set('search', filters.search);
        if (filters.sort && filters.sort !== 'featured') params.set('sort', filters.sort);
        if (filters.page > 1) params.set('page', String(filters.page));
        const qs = params.toString();
        history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
    }

    function renderActiveFilterChips(filters) {
        const container = document.getElementById('activeFilters');
        if (!container) return;
        container.replaceChildren();
        const checked = [...document.querySelectorAll('.filter-sidebar input[type="checkbox"]:checked')];
        checked.forEach(box => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'filter-chip';
            chip.textContent = `${box.closest('label').textContent.trim()} ×`;
            chip.addEventListener('click', () => { box.checked = false; currentPage = 1; applyFilters(); });
            container.appendChild(chip);
        });
        if (filters.search) {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'filter-chip';
            chip.textContent = `Search: ${filters.search} ×`;
            chip.addEventListener('click', () => {
                document.getElementById('searchInput').value = '';
                currentPage = 1;
                applyFilters();
            });
            container.appendChild(chip);
        }
        if (container.childElementCount) {
            const clearBtn = document.createElement('button');
            clearBtn.type = 'button';
            clearBtn.className = 'filter-clear-all';
            clearBtn.textContent = 'Clear all';
            clearBtn.addEventListener('click', clearAllFilters);
            container.appendChild(clearBtn);
        }
    }

    function renderPagination(pagination) {
        const nav = document.getElementById('shopPagination');
        if (!nav) return;
        nav.replaceChildren();
        if (!pagination || pagination.totalPages <= 1) return;

        for (let p = 1; p <= pagination.totalPages; p++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'page-button';
            btn.textContent = String(p);
            btn.setAttribute('aria-label', `Page ${p}`);
            btn.setAttribute('aria-current', p === pagination.page ? 'page' : 'false');
            btn.disabled = p === pagination.page;
            btn.addEventListener('click', () => {
                currentPage = p;
                applyFilters();
                document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            nav.appendChild(btn);
        }
    }

    async function applyFilters() {
        const filters = readFilters();
        syncUrl(filters);
        renderActiveFilterChips(filters);

        const params = new URLSearchParams();
        filters.departments.forEach(v => params.append('department', v));
        filters.categories.forEach(v => params.append('category', v));
        filters.rooms.forEach(v => params.append('room', v));
        filters.prices.forEach(v => params.append('price', v));
        if (filters.availableOnly) params.set('available', '1');
        if (filters.promoOnly) params.set('promo', '1');
        if (filters.search) params.set('q', filters.search);
        if (filters.sort) params.set('sort', filters.sort);
        params.set('page', String(filters.page));
        params.set('limit', '12');

        const grid = document.getElementById('shopGrid');
        const countEl = document.getElementById('shopResultCount');
        renderSkeletons(grid, 6);

        try {
            const data = await RoomstoreAPI.get(`/api/products?${params.toString()}`);
            const products = data.products || [];
            const pagination = data.pagination || { total: products.length, page: 1, totalPages: 1 };

            if (countEl) countEl.textContent = `${pagination.total} ${pagination.total === 1 ? 'product' : 'products'}`;
            grid.replaceChildren();
            if (!products.length) {
                const empty = document.createElement('div');
                empty.className = 'cart-empty-msg';
                empty.textContent = filters.promoOnly
                    ? 'No promotional items are currently active.'
                    : 'No products match your selected filters.';
                grid.appendChild(empty);
            } else {
                products.map(buildProductCard).filter(Boolean).forEach(card => grid.appendChild(card));
            }
            renderPagination(pagination);
        } catch {
            grid.replaceChildren();
            const err = document.createElement('div');
            err.className = 'cart-empty-msg';
            err.textContent = 'Unable to load products right now.';
            grid.appendChild(err);
        }
    }

    function clearAllFilters() {
        document.querySelectorAll('.filter-sidebar input[type="checkbox"]').forEach(b => { b.checked = false; });
        const sInput = document.getElementById('searchInput');
        if (sInput) sInput.value = '';
        const sortSel = document.getElementById('sortSelect');
        if (sortSel) sortSel.value = 'featured';
        currentPage = 1;
        applyFilters();
    }

    document.addEventListener('DOMContentLoaded', async () => {
        const data = await RoomstoreStore.loadStorefront();
        buildCategoryCheckboxes(data?.categories || []);

        const params = new URLSearchParams(window.location.search);
        params.getAll('category').forEach(v => {
            const b = document.querySelector(`.filter-sidebar input[data-filter="category"][data-value="${CSS.escape(v)}"]`);
            if (b) b.checked = true;
        });
        params.getAll('room').forEach(v => {
            const b = document.querySelector(`.filter-sidebar input[data-filter="room"][data-value="${CSS.escape(v)}"]`);
            if (b) b.checked = true;
        });
        params.getAll('department').forEach(v => {
            const b = document.querySelector(`.filter-sidebar input[data-filter="department"][data-value="${CSS.escape(v)}"]`);
            if (b) b.checked = true;
        });
        params.getAll('price').forEach(v => {
            const b = document.querySelector(`.filter-sidebar input[data-filter="price"][data-value="${CSS.escape(v)}"]`);
            if (b) b.checked = true;
        });
        if (params.get('available') === '1') {
            const av = document.getElementById('availableFilter');
            if (av) av.checked = true;
        }
        if (params.get('promo') === '1' || params.get('sale') === '1') {
            const sf = document.getElementById('saleFilter');
            if (sf) sf.checked = true;
        }
        const q = params.get('search') || params.get('q');
        if (q) document.getElementById('searchInput').value = q;
        const sort = params.get('sort');
        if (sort && Array.from(document.getElementById('sortSelect').options).some(o => o.value === sort)) {
            document.getElementById('sortSelect').value = sort;
        }
        currentPage = Math.max(1, Number(params.get('page')) || 1);

        document.querySelectorAll('.filter-sidebar input[type="checkbox"]').forEach(box => {
            box.addEventListener('change', () => { currentPage = 1; applyFilters(); });
        });
        document.getElementById('sortSelect')?.addEventListener('change', () => { currentPage = 1; applyFilters(); });
        document.getElementById('searchInput')?.addEventListener('input', () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => { currentPage = 1; applyFilters(); }, 220);
        });
        document.getElementById('clearFiltersBtn')?.addEventListener('click', clearAllFilters);
        document.getElementById('filterOpenButton')?.addEventListener('click', function () {
            const sidebar = document.getElementById('filterSidebar');
            const opening = !sidebar.classList.contains('is-open');
            sidebar.classList.toggle('is-open', opening);
            this.setAttribute('aria-expanded', String(opening));
        });
        document.getElementById('filterCloseButton')?.addEventListener('click', () => {
            const sidebar = document.getElementById('filterSidebar');
            const openBtn = document.getElementById('filterOpenButton');
            if (sidebar) sidebar.classList.remove('is-open');
            if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
        });

        applyFilters();
    });
})();
