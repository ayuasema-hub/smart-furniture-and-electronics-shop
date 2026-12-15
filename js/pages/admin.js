/* ==========================================
   FURNITURE ROOMSTORE - ADMIN DASHBOARD CONTROLLER
   ========================================== */
(function () {
    'use strict';

    let currentUser = null;
    let allCategories = [];
    let allProducts = [];
    let currentSections = [];
    let currentNavItems = [];
    let themeDraft = null;
    let themeDefault = null;
    let allowedFonts = [];

    const COLOR_LABELS = [
        ['primary', 'Primary Brand Color'],
        ['secondary', 'Secondary Brand Color'],
        ['accent', 'Accent / Highlight Color'],
        ['background', 'Main Background'],
        ['secondaryBackground', 'Secondary Surface Background'],
        ['text', 'Main Text Color'],
        ['mutedText', 'Muted Text Color'],
        ['headerBackground', 'Header Background'],
        ['headerText', 'Header Text'],
        ['footerBackground', 'Footer Background'],
        ['footerText', 'Footer Text'],
        ['primaryButtonBackground', 'Primary Button Background'],
        ['primaryButtonText', 'Primary Button Text'],
        ['primaryButtonHover', 'Primary Button Hover'],
        ['secondaryButtonBackground', 'Secondary Button Background'],
        ['secondaryButtonText', 'Secondary Button Text'],
        ['secondaryButtonHover', 'Secondary Button Hover'],
        ['cardBackground', 'Product Card Background'],
        ['border', 'Border Color'],
        ['announcementBackground', 'Announcement Bar Background'],
        ['announcementText', 'Announcement Bar Text']
    ];

    const PANEL_TITLES = {
        overview: 'Business Overview',
        products: 'Product Management',
        categories: 'Category Management',
        inquiries: 'Inquiries & Purchase Requests',
        content: 'Homepage & Content Management',
        theme: 'Theme Customization Center',
        navigation: 'Navigation & Footer',
        media: 'Media Library',
        customers: 'Customers & Subscribers',
        settings: 'General Website Settings',
        staff: 'Staff Administrators & Roles',
        audit: 'Administrative Audit Log'
    };

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function openModal(id) {
        const m = document.getElementById(id);
        if (m) m.hidden = false;
    }

    function closeModal(id) {
        const m = document.getElementById(id);
        if (m) m.hidden = true;
    }

    function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false, buildExtra = null }) {
        return new Promise(resolve => {
            const modal = document.getElementById('confirmModal');
            document.getElementById('confirmTitle').textContent = title;
            document.getElementById('confirmMessage').textContent = message;
            const extra = document.getElementById('confirmExtra');
            extra.replaceChildren();
            if (buildExtra) buildExtra(extra);

            const okBtn = document.getElementById('confirmOkBtn');
            const cancelBtn = document.getElementById('confirmCancelBtn');
            okBtn.textContent = confirmLabel;
            okBtn.className = `admin-btn ${danger ? 'admin-btn-danger' : 'admin-btn-primary'}`;

            const cleanup = result => {
                modal.hidden = true;
                okBtn.onclick = null;
                cancelBtn.onclick = null;
                resolve(result);
            };
            okBtn.onclick = () => cleanup(true);
            cancelBtn.onclick = () => cleanup(false);
            modal.hidden = false;
        });
    }

    function switchPanel(panelKey) {
        document.querySelectorAll('.admin-panel').forEach(p => {
            p.classList.toggle('is-active', p.id === `panel-${panelKey}`);
        });
        document.querySelectorAll('#adminMenu .admin-nav-btn').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.panel === panelKey);
        });
        document.getElementById('adminPanelHeading').textContent = PANEL_TITLES[panelKey] || 'Admin';

        switch (panelKey) {
            case 'overview': loadOverview(); break;
            case 'products': loadProducts(); break;
            case 'categories': loadCategories(); break;
            case 'inquiries': loadInquiries(); break;
            case 'content': loadContent(); break;
            case 'theme': loadThemeStudio(); break;
            case 'navigation': loadNavigation(); break;
            case 'media': loadMedia(); break;
            case 'customers': loadCustomers(); break;
            case 'settings': loadSettings(); break;
            case 'staff': loadStaff(); break;
            case 'audit': loadAuditLogs(); break;
            default: break;
        }
    }

    // ==========================================
    // 1. OVERVIEW
    // ==========================================
    async function loadOverview() {
        try {
            const data = await RoomstoreAPI.get('/api/admin/overview');
            const m = data.metrics || {};
            const kpiGrid = document.getElementById('overviewKpis');
            kpiGrid.replaceChildren();

            const cards = [
                ['Total Products', m.totalProducts, 'fa-couch', '#EFE6D5', '#8B6828'],
                ['Available Products', m.availableProducts, 'fa-check-circle', '#D1FAE5', '#065F46'],
                ['Out of Stock', m.unavailableProducts, 'fa-triangle-exclamation', '#FEE2E2', '#991B1B'],
                ['Categories', m.categories, 'fa-layer-group', '#E0E7FF', '#3730A3'],
                ['Total Inquiries', m.totalInquiries, 'fa-inbox', '#DBEAFE', '#1E40AF'],
                ['Purchase Requests', m.purchaseRequests, 'fa-bag-shopping', '#FEF3C7', '#92400E'],
                ['New / Open Inquiries', m.newInquiries, 'fa-bell', '#FCE7F3', '#9D174D'],
                ['Registered Customers', m.customers, 'fa-users', '#E2F5EA', '#166534']
            ];

            cards.forEach(([label, val, icon, bg, color]) => {
                const card = el('div', 'admin-kpi');
                const ic = el('div', 'admin-kpi-icon');
                ic.style.background = bg;
                ic.style.color = color;
                ic.innerHTML = `<i class="fa-solid ${icon}" aria-hidden="true"></i>`;
                const info = document.createElement('div');
                info.append(el('span', 'admin-kpi-label', label), el('strong', 'admin-kpi-value', String(val ?? 0)));
                card.append(ic, info);
                kpiGrid.appendChild(card);
            });

            // Categories breakdown
            const catBox = document.getElementById('overviewCategories');
            catBox.replaceChildren();
            const maxCat = Math.max(1, ...((data.byCategory || []).map(c => c.productCount)));
            (data.byCategory || []).forEach(c => {
                const row = document.createElement('div');
                row.style.cssText = 'display:grid;grid-template-columns:150px 1fr 36px;align-items:center;gap:10px;margin-bottom:8px;font-size:13px;';
                const barWrap = document.createElement('div');
                barWrap.style.cssText = 'background:#EFECE4;height:10px;border-radius:999px;overflow:hidden;';
                const bar = document.createElement('div');
                bar.style.cssText = `height:100%;background:#C5A059;width:${Math.max(3, (c.productCount / maxCat) * 100)}%;`;
                barWrap.appendChild(bar);
                row.append(el('span', '', c.name), barWrap, el('strong', '', String(c.productCount)));
                catBox.appendChild(row);
            });

            // Inquiry pipeline
            const pipeBox = document.getElementById('overviewInquiryPipeline');
            pipeBox.replaceChildren();
            Object.entries(data.inquiryStatusBreakdown || {}).forEach(([status, count]) => {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #EFECE4;font-size:13px;';
                const badge = el('span', `status-badge status-${status}`, status.replace('_', ' '));
                row.append(badge, el('strong', '', String(count)));
                pipeBox.appendChild(row);
            });

            // Recent inquiries
            const inqBody = document.getElementById('overviewRecentInquiries');
            inqBody.replaceChildren();
            if (!(data.recentInquiries || []).length) {
                inqBody.innerHTML = '<tr><td colspan="5">No inquiries submitted yet.</td></tr>';
            } else {
                data.recentInquiries.forEach(inq => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${inq.reference_code}</strong></td>
                        <td>${inq.customer_name}</td>
                        <td>${inq.type.replace('_', ' ')}</td>
                        <td><span class="status-badge status-${inq.status}">${inq.status.replace('_', ' ')}</span></td>
                        <td>${inq.total_estimated > 0 ? RoomstoreAPI.formatETB(inq.total_estimated) : '-'}</td>
                    `;
                    inqBody.appendChild(tr);
                });
            }

            // Recent audit
            const audBody = document.getElementById('overviewRecentAudit');
            audBody.replaceChildren();
            (data.recentAudit || []).forEach(log => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${log.actor_email || 'system'}</td>
                    <td><code>${log.action}</code></td>
                    <td>${log.entity_type} ${log.entity_id}</td>
                    <td>${String(log.created_at).slice(0, 16)}</td>
                `;
                audBody.appendChild(tr);
            });
        } catch (err) {
            RoomstoreAPI.showToast(err.message, 'error');
        }
    }

    // ==========================================
    // 2. PRODUCTS
    // ==========================================
    async function loadCategoriesForSelects() {
        const res = await RoomstoreAPI.get('/api/admin/categories');
        allCategories = res.categories || [];

        const filterSel = document.getElementById('prodCategoryFilter');
        const formSel = document.getElementById('pfCategory');
        if (filterSel) {
            const prev = filterSel.value;
            filterSel.innerHTML = '<option value="">All categories</option>';
            allCategories.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = c.name;
                filterSel.appendChild(opt);
            });
            filterSel.value = prev;
        }
        if (formSel) {
            formSel.replaceChildren();
            allCategories.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = `${c.name} (${c.department})`;
                formSel.appendChild(opt);
            });
        }
    }

    async function loadProducts() {
        await loadCategoriesForSelects();
        const q = document.getElementById('prodSearchInput').value.trim();
        const catId = document.getElementById('prodCategoryFilter').value;
        const archived = document.getElementById('prodArchiveFilter').value;
        const params = new URLSearchParams({ archived });
        if (q) params.set('q', q);
        if (catId) params.set('categoryId', catId);

        const res = await RoomstoreAPI.get(`/api/admin/products?${params.toString()}`);
        allProducts = res.products || [];
        const tbody = document.getElementById('productsTableBody');
        tbody.replaceChildren();

        if (!allProducts.length) {
            tbody.innerHTML = '<tr><td colspan="7">No products match your filter.</td></tr>';
            return;
        }

        allProducts.forEach(p => {
            const tr = document.createElement('tr');
            const imgTd = document.createElement('td');
            const img = el('img', 'admin-thumb');
            img.src = p.image || '';
            img.alt = p.name;
            imgTd.appendChild(img);

            const nameTd = document.createElement('td');
            nameTd.innerHTML = `<strong>${p.name}</strong><br><span style="font-size:11px;color:#6C6A65;">${p.id} · ${p.room}</span>`;

            const catTd = el('td', '', p.categoryName);
            const priceTd = el('td', '', RoomstoreAPI.formatETB(p.price));
            const stockTd = document.createElement('td');
            const availBadge = el('span', `status-badge ${p.isAvailable && p.stockQty > 0 ? 'status-active' : 'status-cancelled'}`,
                p.isAvailable && p.stockQty > 0 ? `In stock (${p.stockQty})` : 'Unavailable');
            stockTd.appendChild(availBadge);

            const flagsTd = el('td', '', [
                p.isFeatured ? 'Featured' : '',
                p.isNewArrival ? 'New' : '',
                p.isPromotional ? 'Promo' : '',
                p.isArchived ? 'Archived' : ''
            ].filter(Boolean).join(', ') || 'Standard');

            const actTd = document.createElement('td');
            actTd.style.whiteSpace = 'nowrap';
            const editBtn = el('button', 'admin-btn admin-btn-sm', 'Edit');
            editBtn.type = 'button';
            editBtn.addEventListener('click', () => openProductModal(p));

            const archBtn = el('button', 'admin-btn admin-btn-sm', p.isArchived ? 'Restore' : 'Archive');
            archBtn.type = 'button';
            archBtn.style.marginLeft = '6px';
            archBtn.addEventListener('click', async () => {
                await RoomstoreAPI.patch(`/api/admin/products/${encodeURIComponent(p.id)}/archive`, { archived: !p.isArchived });
                RoomstoreAPI.showToast(p.isArchived ? 'Product restored.' : 'Product archived.', 'success');
                loadProducts();
            });

            const delBtn = el('button', 'admin-btn admin-btn-sm admin-btn-danger', 'Delete');
            delBtn.type = 'button';
            delBtn.style.marginLeft = '6px';
            delBtn.addEventListener('click', async () => {
                const ok = await confirmDialog({
                    title: 'Delete Product',
                    message: `Permanently delete "${p.name}"? This cannot be undone.`,
                    confirmLabel: 'Delete Product',
                    danger: true
                });
                if (!ok) return;
                await RoomstoreAPI.del(`/api/admin/products/${encodeURIComponent(p.id)}`);
                RoomstoreAPI.showToast('Product deleted.', 'success');
                loadProducts();
            });

            actTd.append(editBtn, archBtn, delBtn);
            tr.append(imgTd, nameTd, catTd, priceTd, stockTd, flagsTd, actTd);
            tbody.appendChild(tr);
        });
    }

    function openProductModal(product = null) {
        document.getElementById('prodModalTitle').textContent = product ? `Edit: ${product.name}` : 'Add Product';
        document.getElementById('pfId').value = product ? product.id : '';
        document.getElementById('pfName').value = product ? product.name : '';
        document.getElementById('pfBrand').value = product ? product.brand : 'Furniture Roomstore Collection';
        if (product?.categoryId) document.getElementById('pfCategory').value = String(product.categoryId);
        document.getElementById('pfRoom').value = product ? product.room : 'living';
        document.getElementById('pfPrice').value = product ? product.price : '';
        document.getElementById('pfOldPrice').value = product?.oldPrice || '';
        document.getElementById('pfStock').value = product ? product.stockQty : 10;
        document.getElementById('pfSort').value = product ? product.sortOrder : 100;
        document.getElementById('pfAvailable').checked = product ? product.isAvailable : true;
        document.getElementById('pfFeatured').checked = product ? product.isFeatured : false;
        document.getElementById('pfNewArrival').checked = product ? product.isNewArrival : true;
        document.getElementById('pfPromo').checked = product ? product.isPromotional : false;
        document.getElementById('pfShortDesc').value = product ? product.shortDescription : '';
        document.getElementById('pfDesc').value = product ? product.description : '';
        document.getElementById('pfFeatures').value = product && Array.isArray(product.features) ? product.features.join('\n') : '';
        document.getElementById('pfSpecs').value = product && Array.isArray(product.specifications)
            ? product.specifications.map(s => `${s.key}: ${s.value}`).join('\n')
            : '';
        document.getElementById('pfImages').value = product && Array.isArray(product.images) ? product.images.join('\n') : '';
        openModal('productModal');
    }

    // ==========================================
    // 3. CATEGORIES
    // ==========================================
    async function loadCategories() {
        const res = await RoomstoreAPI.get('/api/admin/categories');
        allCategories = res.categories || [];
        const tbody = document.getElementById('categoriesTableBody');
        tbody.replaceChildren();

        allCategories.forEach((cat, idx) => {
            const tr = document.createElement('tr');
            const orderTd = document.createElement('td');
            const upBtn = el('button', 'admin-btn admin-btn-sm', '↑');
            upBtn.disabled = idx === 0;
            upBtn.addEventListener('click', () => reorderCategories(idx, -1));
            const downBtn = el('button', 'admin-btn admin-btn-sm', '↓');
            downBtn.disabled = idx === allCategories.length - 1;
            downBtn.style.marginLeft = '4px';
            downBtn.addEventListener('click', () => reorderCategories(idx, 1));
            orderTd.append(upBtn, downBtn);

            const imgTd = document.createElement('td');
            const img = el('img', 'admin-thumb');
            img.src = cat.image_url || '';
            img.alt = cat.name;
            imgTd.appendChild(img);

            const nameTd = document.createElement('td');
            nameTd.innerHTML = `<strong>${cat.name}</strong><br><span style="font-size:11px;color:#6C6A65;">/${cat.slug}</span>`;

            const deptTd = el('td', '', cat.department);
            const countTd = el('td', '', String(cat.productCount));
            const visTd = document.createElement('td');
            visTd.appendChild(el('span', `status-badge ${cat.is_visible ? 'status-active' : 'status-cancelled'}`, cat.is_visible ? 'Visible' : 'Hidden'));

            const actTd = document.createElement('td');
            const editBtn = el('button', 'admin-btn admin-btn-sm', 'Edit');
            editBtn.addEventListener('click', () => openCategoryModal(cat));
            const delBtn = el('button', 'admin-btn admin-btn-sm admin-btn-danger', 'Delete');
            delBtn.style.marginLeft = '6px';
            delBtn.addEventListener('click', () => deleteCategoryFlow(cat));
            actTd.append(editBtn, delBtn);

            tr.append(orderTd, imgTd, nameTd, deptTd, countTd, visTd, actTd);
            tbody.appendChild(tr);
        });
    }

    async function reorderCategories(idx, delta) {
        const list = [...allCategories];
        const targetIdx = idx + delta;
        if (targetIdx < 0 || targetIdx >= list.length) return;
        [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];
        await RoomstoreAPI.post('/api/admin/categories/reorder', { orderedIds: list.map(c => c.id) });
        loadCategories();
    }

    function openCategoryModal(cat = null) {
        document.getElementById('catModalTitle').textContent = cat ? `Edit Category: ${cat.name}` : 'Add Category';
        document.getElementById('cfId').value = cat ? cat.id : '';
        document.getElementById('cfName').value = cat ? cat.name : '';
        document.getElementById('cfDept').value = cat ? cat.department : 'furniture';
        document.getElementById('cfDesc').value = cat ? cat.description : '';
        document.getElementById('cfImg').value = cat ? cat.image_url : '';
        document.getElementById('cfVisible').checked = cat ? Boolean(cat.is_visible) : true;
        openModal('categoryModal');
    }

    async function deleteCategoryFlow(cat) {
        let reassignSel = null;
        const others = allCategories.filter(c => c.id !== cat.id);
        if (cat.totalProductCount > 0 && !others.length) {
            RoomstoreAPI.showToast('Cannot delete the only category containing products.', 'error');
            return;
        }
        const ok = await confirmDialog({
            title: `Delete "${cat.name}"`,
            message: cat.totalProductCount > 0
                ? `This category has ${cat.totalProductCount} product(s). Select another category to reassign them to before deleting:`
                : `Are you sure you want to delete "${cat.name}"?`,
            confirmLabel: 'Delete Category',
            danger: true,
            buildExtra: cat.totalProductCount > 0 ? extra => {
                reassignSel = el('select', 'admin-select');
                reassignSel.style.width = '100%';
                others.forEach(o => {
                    const opt = document.createElement('option');
                    opt.value = o.id;
                    opt.textContent = o.name;
                    reassignSel.appendChild(opt);
                });
                extra.appendChild(reassignSel);
            } : null
        });
        if (!ok) return;
        try {
            const qs = reassignSel ? `?reassignTo=${encodeURIComponent(reassignSel.value)}` : '';
            await RoomstoreAPI.del(`/api/admin/categories/${cat.id}${qs}`);
            RoomstoreAPI.showToast('Category deleted.', 'success');
            loadCategories();
        } catch (err) {
            RoomstoreAPI.showToast(err.message, 'error');
        }
    }

    // ==========================================
    // 4. INQUIRIES
    // ==========================================
    async function loadInquiries() {
        const q = document.getElementById('inqSearchInput').value.trim();
        const status = document.getElementById('inqStatusFilter').value;
        const type = document.getElementById('inqTypeFilter').value;
        const params = new URLSearchParams();
        if (q) params.set('q', q);
        if (status) params.set('status', status);
        if (type) params.set('type', type);

        const res = await RoomstoreAPI.get(`/api/admin/inquiries?${params.toString()}`);
        const rows = res.inquiries || [];
        const tbody = document.getElementById('inquiriesTableBody');
        tbody.replaceChildren();

        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="8">No matching inquiries or purchase requests.</td></tr>';
            return;
        }

        rows.forEach(inq => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${inq.reference_code}</strong></td>
                <td>${String(inq.created_at).slice(0, 10)}</td>
                <td>${inq.type.replace('_', ' ')}</td>
                <td>${inq.customer_name}</td>
                <td>${inq.customer_phone || inq.customer_email || '-'}</td>
                <td>${inq.total_estimated > 0 ? RoomstoreAPI.formatETB(inq.total_estimated) : '-'}</td>
                <td><span class="status-badge status-${inq.status}">${inq.status.replace('_', ' ')}</span></td>
            `;
            const actTd = document.createElement('td');
            const viewBtn = el('button', 'admin-btn admin-btn-sm', 'Inspect');
            viewBtn.addEventListener('click', () => openInquiryModal(inq));
            actTd.appendChild(viewBtn);
            tr.appendChild(actTd);
            tbody.appendChild(tr);
        });
    }

    function openInquiryModal(inq) {
        document.getElementById('inqDetailTitle').textContent = `${inq.reference_code} — ${inq.type.replace('_', ' ')}`;
        document.getElementById('iqId').value = inq.id;
        document.getElementById('iqStatus').value = inq.status;
        document.getElementById('iqNotes').value = inq.internal_notes || '';

        const body = document.getElementById('inqDetailBody');
        body.replaceChildren();
        const details = [
            ['Customer', inq.customer_name],
            ['Phone', inq.customer_phone || '-'],
            ['Email', inq.customer_email || '-'],
            ['City / Address', [inq.city, inq.delivery_address].filter(Boolean).join(' — ') || '-'],
            ['Subject', inq.subject || '-'],
            ['Message / Notes', inq.message || '-']
        ];
        details.forEach(([k, v]) => {
            const p = document.createElement('p');
            p.style.marginBottom = '6px';
            const strong = el('strong', '', `${k}: `);
            p.append(strong, document.createTextNode(v));
            body.appendChild(p);
        });

        if ((inq.items || []).length) {
            const h4 = el('h4', '', 'Requested Products');
            h4.style.margin = '12px 0 6px';
            body.appendChild(h4);
            const ul = document.createElement('ul');
            ul.style.paddingLeft = '18px';
            ul.style.listStyle = 'disc';
            inq.items.forEach(it => {
                const li = document.createElement('li');
                li.textContent = `${it.product_name} × ${it.quantity} — ${RoomstoreAPI.formatETB(it.subtotal)}`;
                ul.appendChild(li);
            });
            body.appendChild(ul);
        }
        openModal('inquiryModal');
    }

    // ==========================================
    // 5. CONTENT & HOMEPAGE SECTIONS
    // ==========================================
    async function loadContent() {
        const res = await RoomstoreAPI.get('/api/admin/content');
        const settings = res.settings || {};
        currentSections = res.sections || [];

        const ann = settings.announcement || {};
        document.getElementById('annEnabled').checked = Boolean(ann.enabled);
        document.getElementById('annText').value = ann.text || '';
        document.getElementById('annLinkLabel').value = ann.linkLabel || '';
        document.getElementById('annLinkHref').value = ann.linkHref || '';

        const about = settings.about || {};
        document.getElementById('aboutPromoEyebrow').value = about.promoEyebrow || '';
        document.getElementById('aboutPromoTitle').value = about.promoTitle || '';
        document.getElementById('aboutStoryTitle').value = about.storyTitle || '';
        document.getElementById('aboutBannerImg').value = about.bannerImage || '';
        document.getElementById('aboutSecImg').value = about.secondaryImage || '';
        document.getElementById('aboutMission').value = about.mission || '';
        document.getElementById('aboutVision').value = about.vision || '';
        document.getElementById('aboutParagraphs').value = (about.storyParagraphs || []).join('\n\n');

        const nl = settings.newsletter || {};
        const pol = settings.policies || {};
        document.getElementById('nlEnabled').checked = nl.enabled !== false;
        document.getElementById('nlHeading').value = nl.heading || '';
        document.getElementById('nlDesc').value = nl.description || '';
        document.getElementById('polDelivery').value = pol.deliveryIntro || '';
        document.getElementById('polReturns').value = pol.returnsIntro || '';
        document.getElementById('polPrivacy').value = pol.privacyNotice || '';
        document.getElementById('polTerms').value = pol.termsNotice || '';

        renderSectionsEditor();
    }

    function renderSectionsEditor() {
        const container = document.getElementById('homepageSectionsEditor');
        container.replaceChildren();
        currentSections.forEach((sec, idx) => {
            const box = el('div', 'section-editor-item');
            const head = document.createElement('div');
            head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap;';

            const left = document.createElement('label');
            left.style.fontWeight = '700';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = sec.isEnabled;
            cb.addEventListener('change', () => { sec.isEnabled = cb.checked; });
            left.append(cb, document.createTextNode(` ${sec.sectionKey.toUpperCase()}`));

            const right = document.createElement('div');
            const up = el('button', 'admin-btn admin-btn-sm', 'Move Up');
            up.type = 'button';
            up.disabled = idx === 0;
            up.addEventListener('click', () => {
                [currentSections[idx - 1], currentSections[idx]] = [currentSections[idx], currentSections[idx - 1]];
                renderSectionsEditor();
            });
            const down = el('button', 'admin-btn admin-btn-sm', 'Move Down');
            down.type = 'button';
            down.style.marginLeft = '6px';
            down.disabled = idx === currentSections.length - 1;
            down.addEventListener('click', () => {
                [currentSections[idx + 1], currentSections[idx]] = [currentSections[idx], currentSections[idx + 1]];
                renderSectionsEditor();
            });
            right.append(up, down);
            head.append(left, right);

            const fields = el('div', 'admin-split-2');
            const makeInput = (labelText, value, onChange) => {
                const wrap = el('div', 'admin-field');
                wrap.appendChild(el('label', '', labelText));
                const inp = el('input', 'admin-input');
                inp.type = 'text';
                inp.value = value || '';
                inp.addEventListener('input', () => onChange(inp.value));
                wrap.appendChild(inp);
                return wrap;
            };

            fields.append(
                makeInput('Heading', sec.title, v => { sec.title = v; }),
                makeInput('Subtitle / Eyebrow', sec.subtitle, v => { sec.subtitle = v; })
            );

            const cfg = sec.config || (sec.config = {});
            if ('description' in cfg || sec.sectionKey === 'hero' || sec.sectionKey === 'promo_banner' || sec.sectionKey === 'about_intro') {
                fields.appendChild(makeInput('Description', cfg.description, v => { cfg.description = v; }));
            }
            if ('imageUrl' in cfg || sec.sectionKey === 'hero' || sec.sectionKey === 'promo_banner') {
                fields.appendChild(makeInput('Image URL', cfg.imageUrl, v => { cfg.imageUrl = v; }));
            }
            if (sec.sectionKey === 'hero') {
                if (!Array.isArray(cfg.slides) || !cfg.slides.length) {
                    cfg.slides = [{
                        subtitle: sec.subtitle || 'Furniture Roomstore',
                        title: sec.title || 'Furniture and home electronics.',
                        description: cfg.description || '',
                        imageUrl: cfg.imageUrl || '',
                        align: 'left',
                        primaryButtonLabel: cfg.primaryButtonLabel || 'Shop Furniture',
                        primaryButtonHref: cfg.primaryButtonHref || '/pages/furniture.html',
                        secondaryButtonLabel: cfg.secondaryButtonLabel || 'Shop Electronics',
                        secondaryButtonHref: cfg.secondaryButtonHref || '/pages/electronics.html'
                    }];
                }

                const intervalInput = makeInput('Slide Auto-Rotate Interval (ms)', String(cfg.autoplayMs || cfg.autoRotateMs || 5500), v => {
                    const ms = Math.max(2500, Math.min(20000, Number(v) || 5500));
                    cfg.autoplayMs = ms;
                    cfg.autoRotateMs = ms;
                });

                const countWrap = el('div', 'admin-field');
                countWrap.appendChild(el('label', '', 'Number of Hero Slides (1–10)'));
                const countRow = document.createElement('div');
                countRow.style.cssText = 'display:flex; gap:8px; align-items:center;';
                const countInput = el('input', 'admin-input');
                countInput.type = 'number';
                countInput.min = '1';
                countInput.max = '10';
                countInput.value = String(cfg.slides.length);
                countInput.style.width = '90px';
                const applyCountBtn = el('button', 'admin-btn admin-btn-sm', 'Set Count');
                applyCountBtn.type = 'button';
                applyCountBtn.addEventListener('click', () => {
                    const targetCount = Math.max(1, Math.min(10, Math.floor(Number(countInput.value) || 1)));
                    while (cfg.slides.length < targetCount) {
                        const prev = cfg.slides[cfg.slides.length - 1] || {};
                        cfg.slides.push({
                            subtitle: 'Furniture Roomstore',
                            title: `Featured Collection ${cfg.slides.length + 1}`,
                            description: 'Explore quality furniture and home electronics.',
                            imageUrl: prev.imageUrl || 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=85',
                            align: cfg.slides.length % 2 === 1 ? 'right' : 'left',
                            primaryButtonLabel: 'Shop Collection',
                            primaryButtonHref: '/pages/shop.html',
                            secondaryButtonLabel: 'Contact Us',
                            secondaryButtonHref: '/pages/contact.html'
                        });
                    }
                    if (cfg.slides.length > targetCount) {
                        cfg.slides.length = targetCount;
                    }
                    renderSectionsEditor();
                });
                const addSlideBtn = el('button', 'admin-btn admin-btn-sm admin-btn-primary', '+ Add Slide');
                addSlideBtn.type = 'button';
                addSlideBtn.disabled = cfg.slides.length >= 10;
                addSlideBtn.addEventListener('click', () => {
                    if (cfg.slides.length >= 10) return;
                    const prev = cfg.slides[cfg.slides.length - 1] || {};
                    cfg.slides.push({
                        subtitle: 'Furniture Roomstore',
                        title: `Featured Collection ${cfg.slides.length + 1}`,
                        description: 'Explore quality furniture and home electronics.',
                        imageUrl: prev.imageUrl || 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=85',
                        align: cfg.slides.length % 2 === 1 ? 'right' : 'left',
                        primaryButtonLabel: 'Shop Collection',
                        primaryButtonHref: '/pages/shop.html',
                        secondaryButtonLabel: 'Contact Us',
                        secondaryButtonHref: '/pages/contact.html'
                    });
                    renderSectionsEditor();
                });
                countRow.append(countInput, applyCountBtn, addSlideBtn);
                countWrap.appendChild(countRow);

                const motionWrap = el('div', 'admin-field');
                const motionLabel = document.createElement('label');
                const motionCb = document.createElement('input');
                motionCb.type = 'checkbox';
                motionCb.checked = cfg.motionEnabled !== false;
                motionCb.addEventListener('change', () => { cfg.motionEnabled = motionCb.checked; });
                motionLabel.append(motionCb, document.createTextNode(' Enable movable text & dynamic image transitions'));
                motionWrap.appendChild(motionLabel);

                fields.append(intervalInput, countWrap, motionWrap);

                const slidesWrap = document.createElement('div');
                slidesWrap.style.cssText = 'grid-column: 1 / -1; margin-top: 8px;';
                const heading = el('h4', '', `Dynamic Hero Slides (${cfg.slides.length} active)`);
                heading.style.cssText = 'font-size:13px; margin-bottom:10px;';
                slidesWrap.appendChild(heading);

                cfg.slides.forEach((slide, sIdx) => {
                    const slideBox = document.createElement('div');
                    slideBox.style.cssText = 'border:1px solid #E5E1D8; border-radius:8px; padding:12px; margin-bottom:10px; background:#FFFFFF;';

                    const sHead = document.createElement('div');
                    sHead.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;';
                    sHead.appendChild(el('strong', '', `Slide ${sIdx + 1}`));

                    const sActions = document.createElement('div');
                    sActions.style.cssText = 'display:flex; gap:6px;';
                    const sUp = el('button', 'admin-btn admin-btn-sm', '↑');
                    sUp.type = 'button';
                    sUp.disabled = sIdx === 0;
                    sUp.addEventListener('click', () => {
                        [cfg.slides[sIdx - 1], cfg.slides[sIdx]] = [cfg.slides[sIdx], cfg.slides[sIdx - 1]];
                        renderSectionsEditor();
                    });
                    const sDown = el('button', 'admin-btn admin-btn-sm', '↓');
                    sDown.type = 'button';
                    sDown.disabled = sIdx === cfg.slides.length - 1;
                    sDown.addEventListener('click', () => {
                        [cfg.slides[sIdx + 1], cfg.slides[sIdx]] = [cfg.slides[sIdx], cfg.slides[sIdx + 1]];
                        renderSectionsEditor();
                    });
                    const sRem = el('button', 'admin-btn admin-btn-sm admin-btn-danger', 'Remove');
                    sRem.type = 'button';
                    sRem.disabled = cfg.slides.length <= 1;
                    sRem.addEventListener('click', () => {
                        if (cfg.slides.length <= 1) return;
                        cfg.slides.splice(sIdx, 1);
                        renderSectionsEditor();
                    });
                    sActions.append(sUp, sDown, sRem);
                    sHead.appendChild(sActions);

                    const sGrid = el('div', 'admin-split-2');

                    const alignWrap = el('div', 'admin-field');
                    alignWrap.appendChild(el('label', '', 'Text Placement'));
                    const alignSel = el('select', 'admin-select');
                    [['left', 'Left Side'], ['center', 'Centered'], ['right', 'Right Side']].forEach(([val, txt]) => {
                        const o = document.createElement('option');
                        o.value = val; o.textContent = txt;
                        alignSel.appendChild(o);
                    });
                    const currentPos = slide.align || slide.textPosition || 'left';
                    alignSel.value = ['left', 'center', 'right'].includes(currentPos) ? currentPos : 'left';
                    alignSel.addEventListener('change', () => {
                        slide.align = alignSel.value;
                        delete slide.textPosition;
                    });
                    alignWrap.appendChild(alignSel);

                    const imgField = makeInput('Image URL', slide.imageUrl, v => { slide.imageUrl = v; });
                    const uploadLbl = document.createElement('label');
                    uploadLbl.className = 'admin-btn admin-btn-sm';
                    uploadLbl.style.cssText = 'margin-top:6px; cursor:pointer;';
                    uploadLbl.innerHTML = '<i class="fa-solid fa-upload"></i> Upload Slide Image';
                    const fileInp = document.createElement('input');
                    fileInp.type = 'file';
                    fileInp.accept = 'image/jpeg,image/png,image/webp,image/gif';
                    fileInp.hidden = true;
                    fileInp.addEventListener('change', async e => {
                        if (!e.target.files.length) return;
                        try {
                            const assets = await uploadImagesToServer(e.target.files);
                            if (assets[0]) {
                                slide.imageUrl = assets[0].url;
                                imgField.querySelector('input').value = assets[0].url;
                                RoomstoreAPI.showToast(`Slide ${sIdx + 1} image uploaded.`, 'success');
                            }
                        } catch (err) {
                            RoomstoreAPI.showToast(err.message, 'error');
                        } finally {
                            e.target.value = '';
                        }
                    });
                    uploadLbl.appendChild(fileInp);
                    imgField.appendChild(uploadLbl);

                    sGrid.append(
                        makeInput('Eyebrow / Subtitle', slide.subtitle, v => { slide.subtitle = v; }),
                        makeInput('Headline', slide.title, v => { slide.title = v; }),
                        makeInput('Description', slide.description, v => { slide.description = v; }),
                        imgField,
                        alignWrap,
                        makeInput('Primary Button Label', slide.primaryButtonLabel, v => { slide.primaryButtonLabel = v; }),
                        makeInput('Primary Button Link', slide.primaryButtonHref, v => { slide.primaryButtonHref = v; }),
                        makeInput('Secondary Button Label', slide.secondaryButtonLabel, v => { slide.secondaryButtonLabel = v; }),
                        makeInput('Secondary Button Link', slide.secondaryButtonHref, v => { slide.secondaryButtonHref = v; })
                    );
                    slideBox.append(sHead, sGrid);
                    slidesWrap.appendChild(slideBox);
                });
                fields.appendChild(slidesWrap);
            }
            if (sec.sectionKey === 'promo_banner' || sec.sectionKey === 'about_intro') {
                fields.append(
                    makeInput('Button Label', cfg.buttonLabel, v => { cfg.buttonLabel = v; }),
                    makeInput('Button Link', cfg.buttonHref, v => { cfg.buttonHref = v; })
                );
            }

            box.append(head, fields);
            container.appendChild(box);
        });
    }

    // ==========================================
    // 6. THEME CUSTOMIZATION CENTER
    // ==========================================
    function broadcastThemePreview() {
        const iframe = document.getElementById('themePreviewIframe');
        if (iframe && iframe.contentWindow && themeDraft) {
            iframe.contentWindow.postMessage({ type: 'ROOMSTORE_THEME_PREVIEW', theme: themeDraft }, window.location.origin);
        }
    }

    async function loadThemeStudio() {
        const res = await RoomstoreAPI.get('/api/admin/theme');
        themeDraft = structuredClone(res.draft);
        themeDefault = structuredClone(res.defaultTheme);
        allowedFonts = res.allowedFonts || [];

        const note = document.getElementById('themeStatusNote');
        if (res.meta?.publishedAt) {
            note.textContent = `Last published: ${String(res.meta.publishedAt).slice(0, 19).replace('T', ' ')}`;
        }

        renderThemeControls();
        broadcastThemePreview();
    }

    function renderThemeControls() {
        if (!themeDraft) return;
        const cPane = document.getElementById('themeTab-colors');
        cPane.replaceChildren();

        COLOR_LABELS.forEach(([key, label]) => {
            const row = el('div', 'color-field-row');
            const lbl = el('label', '', label);
            const group = el('div', 'color-picker-group');
            const picker = document.createElement('input');
            picker.type = 'color';
            picker.value = themeDraft.colors[key] || '#000000';
            picker.setAttribute('aria-label', label);

            const hex = document.createElement('input');
            hex.type = 'text';
            hex.value = themeDraft.colors[key] || '#000000';
            hex.setAttribute('aria-label', `${label} hex code`);

            picker.addEventListener('input', () => {
                const val = picker.value.toUpperCase();
                hex.value = val;
                themeDraft.colors[key] = val;
                broadcastThemePreview();
            });
            hex.addEventListener('change', () => {
                const val = hex.value.trim().toUpperCase();
                if (/^#[0-9A-F]{6}$/.test(val)) {
                    picker.value = val;
                    themeDraft.colors[key] = val;
                    broadcastThemePreview();
                } else {
                    hex.value = themeDraft.colors[key];
                    RoomstoreAPI.showToast('Use a valid 6-digit hex color like #191919.', 'error');
                }
            });

            group.append(picker, hex);
            row.append(lbl, group);
            cPane.appendChild(row);
        });

        // Typography tab
        const tPane = document.getElementById('themeTab-typography');
        tPane.replaceChildren();
        const makeFontSelect = (label, key) => {
            const wrap = el('div', 'admin-field');
            wrap.appendChild(el('label', '', label));
            const sel = el('select', 'admin-select');
            allowedFonts.forEach(f => {
                const opt = document.createElement('option');
                opt.value = f.id;
                opt.textContent = f.label;
                sel.appendChild(opt);
            });
            sel.value = themeDraft.typography[key];
            sel.addEventListener('change', () => {
                themeDraft.typography[key] = sel.value;
                broadcastThemePreview();
            });
            wrap.appendChild(sel);
            return wrap;
        };

        const makeRange = (label, obj, key, min, max, step, unit = '') => {
            const wrap = el('div', 'range-field');
            const head = el('div', 'range-field-head');
            const valSpan = el('span', '', `${obj[key]}${unit}`);
            head.append(el('span', '', label), valSpan);
            const inp = document.createElement('input');
            inp.type = 'range';
            inp.min = String(min);
            inp.max = String(max);
            inp.step = String(step);
            inp.value = String(obj[key]);
            inp.addEventListener('input', () => {
                obj[key] = Number(inp.value);
                valSpan.textContent = `${obj[key]}${unit}`;
                broadcastThemePreview();
            });
            wrap.append(head, inp);
            return wrap;
        };

        const makeEnum = (label, obj, key, options) => {
            const wrap = el('div', 'admin-field');
            wrap.appendChild(el('label', '', label));
            const sel = el('select', 'admin-select');
            options.forEach(([v, txt]) => {
                const opt = document.createElement('option');
                opt.value = String(v);
                opt.textContent = txt;
                sel.appendChild(opt);
            });
            sel.value = String(obj[key]);
            sel.addEventListener('change', () => {
                obj[key] = typeof obj[key] === 'number' ? Number(sel.value) : sel.value;
                broadcastThemePreview();
            });
            wrap.appendChild(sel);
            return wrap;
        };

        tPane.append(
            makeFontSelect('Heading Font Family', 'headingFont'),
            makeFontSelect('Body Font Family', 'bodyFont'),
            makeRange('Base Font Size', themeDraft.typography, 'baseFontSize', 13, 19, 1, 'px'),
            makeRange('Heading Scale Ratio', themeDraft.typography, 'headingScale', 1.1, 1.5, 0.05, 'x'),
            makeEnum('Heading Weight', themeDraft.typography, 'headingWeight', [[500, 'Medium (500)'], [600, 'Semi-Bold (600)'], [700, 'Bold (700)']]),
            makeEnum('Body Weight', themeDraft.typography, 'bodyWeight', [[300, 'Light (300)'], [400, 'Regular (400)'], [500, 'Medium (500)']]),
            makeRange('Line Height', themeDraft.typography, 'lineHeight', 1.3, 1.9, 0.05, '')
        );

        // Layout tab
        const lPane = document.getElementById('themeTab-layout');
        lPane.replaceChildren();
        lPane.append(
            makeEnum('Header Style', themeDraft.layout, 'headerStyle', [['classic', 'Classic Horizontal'], ['centered', 'Centered Wrap'], ['compact', 'Compact Bar']]),
            makeRange('Header Height', themeDraft.layout, 'headerHeight', 56, 96, 2, 'px'),
            makeRange('Logo Badge Size', themeDraft.layout, 'logoSize', 28, 56, 2, 'px'),
            makeEnum('Navigation Link Style', themeDraft.layout, 'navAppearance', [['pills', 'Soft Pills'], ['underline', 'Accent Underline'], ['minimal', 'Minimal Text']]),
            makeRange('Button Border Radius', themeDraft.layout, 'buttonRadius', 0, 24, 1, 'px'),
            makeRange('Card Border Radius', themeDraft.layout, 'cardRadius', 0, 24, 1, 'px'),
            makeEnum('Card Shadow', themeDraft.layout, 'cardShadow', [['none', 'Flat (None)'], ['subtle', 'Subtle'], ['soft', 'Soft'], ['elevated', 'Elevated']]),
            makeRange('Container Max Width', themeDraft.layout, 'containerWidth', 1120, 1480, 20, 'px'),
            makeRange('Section Vertical Spacing', themeDraft.layout, 'sectionSpacing', 24, 80, 4, 'px'),
            makeEnum('Product Grid Columns (Desktop)', themeDraft.layout, 'productGridColumns', [[2, '2 Columns'], [3, '3 Columns'], [4, '4 Columns']]),
            makeEnum('Footer Layout', themeDraft.layout, 'footerLayout', [['4-column', '4 Columns'], ['3-column', '3 Columns'], ['compact', 'Compact Centered']]),
            makeEnum('Card & Panel Borders', themeDraft.layout, 'borderStyle', [['solid', 'Solid Border'], ['subtle', 'Subtle Border'], ['none', 'Borderless']])
        );
    }

    // ==========================================
    // 7. NAVIGATION
    // ==========================================
    async function loadNavigation() {
        const res = await RoomstoreAPI.get('/api/admin/navigation');
        currentNavItems = res.items || [];
        renderNavTable();
    }

    function renderNavTable() {
        const tbody = document.getElementById('navTableBody');
        tbody.replaceChildren();
        currentNavItems.forEach((item, idx) => {
            const tr = document.createElement('tr');

            const locTd = document.createElement('td');
            const locSel = el('select', 'admin-select');
            [['header', 'Header'], ['footer_shop', 'Footer: Shop'], ['footer_support', 'Footer: Support'], ['footer_company', 'Footer: Company']].forEach(([v, txt]) => {
                const o = document.createElement('option');
                o.value = v; o.textContent = txt;
                locSel.appendChild(o);
            });
            locSel.value = item.location;
            locSel.addEventListener('change', () => { item.location = locSel.value; });
            locTd.appendChild(locSel);

            const lblTd = document.createElement('td');
            const lblInp = el('input', 'admin-input');
            lblInp.value = item.label;
            lblInp.addEventListener('input', () => { item.label = lblInp.value; });
            lblTd.appendChild(lblInp);

            const destTd = document.createElement('td');
            const destInp = el('input', 'admin-input');
            destInp.value = item.destination;
            destInp.addEventListener('input', () => { item.destination = destInp.value; });
            destTd.appendChild(destInp);

            const ordTd = document.createElement('td');
            const ordInp = el('input', 'admin-input');
            ordInp.type = 'number';
            ordInp.style.width = '70px';
            ordInp.value = item.sort_order ?? item.sortOrder ?? idx + 1;
            ordInp.addEventListener('input', () => { item.sortOrder = Number(ordInp.value) || 0; });
            ordTd.appendChild(ordInp);

            const visTd = document.createElement('td');
            const visCb = document.createElement('input');
            visCb.type = 'checkbox';
            visCb.checked = item.is_visible !== 0 && item.isVisible !== false;
            visCb.addEventListener('change', () => { item.isVisible = visCb.checked; });
            visTd.appendChild(visCb);

            const remTd = document.createElement('td');
            const remBtn = el('button', 'admin-btn admin-btn-sm admin-btn-danger', 'Remove');
            remBtn.addEventListener('click', () => { currentNavItems.splice(idx, 1); renderNavTable(); });
            remTd.appendChild(remBtn);

            tr.append(locTd, lblTd, destTd, ordTd, visTd, remTd);
            tbody.appendChild(tr);
        });
    }

    // ==========================================
    // 8. MEDIA LIBRARY
    // ==========================================
    async function uploadImagesToServer(files) {
        const fd = new FormData();
        Array.from(files).forEach(f => fd.append('images', f));
        const res = await RoomstoreAPI.upload('/api/admin/media/upload', fd);
        return res.assets || [];
    }

    async function loadMedia() {
        const res = await RoomstoreAPI.get('/api/admin/media');
        const grid = document.getElementById('mediaLibraryGrid');
        grid.replaceChildren();
        const assets = res.assets || [];
        if (!assets.length) {
            grid.innerHTML = '<p style="color:#6C6A65;">No uploaded media files yet. Upload product or banner images above.</p>';
            return;
        }
        assets.forEach(a => {
            const card = el('div', 'media-card');
            const img = document.createElement('img');
            img.src = a.url;
            img.alt = a.original_name;
            const body = el('div', 'media-card-body');
            const name = el('div', '', a.original_name);
            name.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;margin-bottom:6px;';
            const btns = document.createElement('div');
            btns.style.cssText = 'display:flex;gap:6px;';
            const copyBtn = el('button', 'admin-btn admin-btn-sm', 'Copy URL');
            copyBtn.addEventListener('click', async () => {
                try { await navigator.clipboard.writeText(a.url); } catch { /* ignore */ }
                RoomstoreAPI.showToast(`URL: ${a.url}`, 'info');
            });
            const delBtn = el('button', 'admin-btn admin-btn-sm admin-btn-danger', 'Delete');
            delBtn.addEventListener('click', async () => {
                await RoomstoreAPI.del(`/api/admin/media/${a.id}`);
                RoomstoreAPI.showToast('Image deleted.', 'success');
                loadMedia();
            });
            btns.append(copyBtn, delBtn);
            body.append(name, btns);
            card.append(img, body);
            grid.appendChild(card);
        });
    }

    // ==========================================
    // 9. CUSTOMERS & NEWSLETTER
    // ==========================================
    async function loadCustomers() {
        const q = document.getElementById('custSearchInput').value.trim();
        const [custRes, nlRes] = await Promise.all([
            RoomstoreAPI.get(`/api/admin/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`),
            RoomstoreAPI.get('/api/admin/newsletter')
        ]);

        const cBody = document.getElementById('customersTableBody');
        cBody.replaceChildren();
        (custRes.customers || []).forEach(c => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${c.name}</strong></td>
                <td>${c.email}</td>
                <td>${c.phone || '-'}</td>
                <td>${c.inquiryCount}</td>
                <td>${c.wishlistCount}</td>
                <td><span class="status-badge status-${c.status}">${c.status}</span></td>
            `;
            const td = document.createElement('td');
            const btn = el('button', 'admin-btn admin-btn-sm', c.status === 'active' ? 'Suspend' : 'Activate');
            btn.addEventListener('click', async () => {
                await RoomstoreAPI.patch(`/api/admin/customers/${c.id}/status`, {
                    status: c.status === 'active' ? 'suspended' : 'active'
                });
                loadCustomers();
            });
            td.appendChild(btn);
            tr.appendChild(td);
            cBody.appendChild(tr);
        });
        if (!cBody.children.length) cBody.innerHTML = '<tr><td colspan="7">No registered customers found.</td></tr>';

        const sBody = document.getElementById('subscribersTableBody');
        sBody.replaceChildren();
        (nlRes.subscribers || []).forEach(s => {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td>${s.email}</td><td><span class="status-badge status-active">${s.status}</span></td><td>${String(s.created_at).slice(0, 10)}</td>`;
            sBody.appendChild(tr);
        });
        if (!sBody.children.length) sBody.innerHTML = '<tr><td colspan="3">No newsletter subscribers yet.</td></tr>';
    }

    // ==========================================
    // 10. SETTINGS & STAFF (SUPER ADMIN)
    // ==========================================
    async function loadSettings() {
        const res = await RoomstoreAPI.get('/api/admin/settings');
        const g = res.general || {};
        document.getElementById('setBizName').value = g.businessName || '';
        document.getElementById('setTagline').value = g.tagline || '';
        document.getElementById('setEmail').value = g.email || '';
        document.getElementById('setPhone').value = g.phone || '';
        document.getElementById('setWhatsapp').value = g.whatsapp || '';
        document.getElementById('setAddress').value = g.address || '';
        document.getElementById('setHours').value = g.businessHours || '';
        document.getElementById('setCurrency').value = g.currency || 'ETB';
        document.getElementById('setLogoUrl').value = g.logoUrl || '';
        document.getElementById('setFaviconUrl').value = g.faviconUrl || '';
        document.getElementById('setFacebook').value = g.socialLinks?.facebook || '';
        document.getElementById('setInstagram').value = g.socialLinks?.instagram || '';
        document.getElementById('setTelegram').value = g.socialLinks?.telegram || '';
        document.getElementById('setTiktok').value = g.socialLinks?.tiktok || '';
        document.getElementById('setSeoTitle').value = g.seo?.siteTitle || '';
        document.getElementById('setSeoDesc').value = g.seo?.metaDescription || '';
        document.getElementById('setMaintMode').checked = Boolean(g.maintenanceMode);
        document.getElementById('setMaintMsg').value = g.maintenanceMessage || '';
    }

    async function loadStaff() {
        const res = await RoomstoreAPI.get('/api/admin/staff');
        const tbody = document.getElementById('staffTableBody');
        tbody.replaceChildren();
        (res.staff || []).forEach(st => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${st.name}</strong></td>
                <td>${st.email}</td>
                <td><span class="admin-role-badge">${st.role.replace('_', ' ')}</span></td>
                <td><span class="status-badge status-${st.status}">${st.status}</span></td>
                <td>${st.last_login_at ? String(st.last_login_at).slice(0, 16) : 'Never'}</td>
            `;
            const td = document.createElement('td');
            if (st.id !== currentUser.id) {
                const roleBtn = el('button', 'admin-btn admin-btn-sm', st.role === 'staff_admin' ? 'Make Super Admin' : 'Make Staff');
                roleBtn.addEventListener('click', async () => {
                    await RoomstoreAPI.patch(`/api/admin/staff/${st.id}`, {
                        role: st.role === 'staff_admin' ? 'super_admin' : 'staff_admin'
                    });
                    loadStaff();
                });
                const statBtn = el('button', 'admin-btn admin-btn-sm', st.status === 'active' ? 'Suspend' : 'Activate');
                statBtn.style.marginLeft = '6px';
                statBtn.addEventListener('click', async () => {
                    await RoomstoreAPI.patch(`/api/admin/staff/${st.id}`, {
                        status: st.status === 'active' ? 'suspended' : 'active'
                    });
                    loadStaff();
                });
                td.append(roleBtn, statBtn);
            } else {
                td.textContent = 'Current Session';
            }
            tr.appendChild(td);
            tbody.appendChild(tr);
        });
    }

    async function loadAuditLogs() {
        const res = await RoomstoreAPI.get('/api/admin/audit-logs');
        const tbody = document.getElementById('auditTableBody');
        tbody.replaceChildren();
        (res.logs || []).forEach(l => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${String(l.created_at).slice(0, 19)}</td>
                <td>${l.actor_email || 'system'}</td>
                <td><code>${l.action}</code></td>
                <td>${l.entity_type} ${l.entity_id}</td>
                <td style="max-width:320px;overflow:hidden;text-overflow:ellipsis;">${l.details_json}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    // ==========================================
    // BOOTSTRAP & EVENT WIRING
    // ==========================================
    document.addEventListener('DOMContentLoaded', async () => {
        try {
            const me = await RoomstoreAPI.get('/api/auth/me');
            if (me?.csrfToken) RoomstoreAPI.setCsrfToken(me.csrfToken);
            if (!me?.user || (me.user.role !== 'super_admin' && me.user.role !== 'staff_admin')) {
                window.location.href = '/pages/admin-login.html';
                return;
            }
            currentUser = me.user;
            document.getElementById('adminUserName').textContent = currentUser.name;
            document.getElementById('adminRoleBadge').textContent = currentUser.role.replace('_', ' ');

            if (currentUser.role !== 'super_admin') {
                document.querySelectorAll('.super-admin-only').forEach(node => { node.hidden = true; });
            }
        } catch {
            window.location.href = '/pages/admin-login.html';
            return;
        }

        // Menu navigation
        document.querySelectorAll('#adminMenu .admin-nav-btn[data-panel]').forEach(btn => {
            btn.addEventListener('click', () => switchPanel(btn.dataset.panel));
        });
        document.querySelectorAll('[data-jump]').forEach(btn => {
            btn.addEventListener('click', () => switchPanel(btn.dataset.jump));
        });

        // Close modals
        document.querySelectorAll('[data-close-modal]').forEach(btn => {
            btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
        });

        // Sign out
        document.getElementById('adminSignOutBtn').addEventListener('click', async () => {
            await RoomstoreAPI.post('/api/auth/logout', {});
            window.location.href = '/pages/admin-login.html';
        });

        // Products events
        document.getElementById('btnAddProduct').addEventListener('click', () => openProductModal(null));
        document.getElementById('prodSearchInput').addEventListener('input', loadProducts);
        document.getElementById('prodCategoryFilter').addEventListener('change', loadProducts);
        document.getElementById('prodArchiveFilter').addEventListener('change', loadProducts);

        document.getElementById('pfImageUpload').addEventListener('change', async e => {
            if (!e.target.files.length) return;
            try {
                const assets = await uploadImagesToServer(e.target.files);
                const ta = document.getElementById('pfImages');
                const existing = ta.value.trim();
                const urls = assets.map(a => a.url).join('\n');
                ta.value = existing ? `${existing}\n${urls}` : urls;
                RoomstoreAPI.showToast(`Uploaded ${assets.length} image(s).`, 'success');
            } catch (err) {
                RoomstoreAPI.showToast(err.message, 'error');
            } finally {
                e.target.value = '';
            }
        });

        document.getElementById('productForm').addEventListener('submit', async e => {
            e.preventDefault();
            const id = document.getElementById('pfId').value;
            const specs = document.getElementById('pfSpecs').value.split('\n').map(line => {
                const idx = line.indexOf(':');
                if (idx === -1) return null;
                return { key: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
            }).filter(Boolean);

            const payload = {
                name: document.getElementById('pfName').value.trim(),
                brand: document.getElementById('pfBrand').value.trim(),
                categoryId: Number(document.getElementById('pfCategory').value),
                room: document.getElementById('pfRoom').value,
                price: Number(document.getElementById('pfPrice').value),
                oldPrice: document.getElementById('pfOldPrice').value ? Number(document.getElementById('pfOldPrice').value) : null,
                stockQty: Number(document.getElementById('pfStock').value || 0),
                sortOrder: Number(document.getElementById('pfSort').value || 100),
                isAvailable: document.getElementById('pfAvailable').checked,
                isFeatured: document.getElementById('pfFeatured').checked,
                isNewArrival: document.getElementById('pfNewArrival').checked,
                isPromotional: document.getElementById('pfPromo').checked,
                shortDescription: document.getElementById('pfShortDesc').value.trim(),
                description: document.getElementById('pfDesc').value.trim(),
                features: document.getElementById('pfFeatures').value.split('\n').map(s => s.trim()).filter(Boolean),
                specifications: specs,
                images: document.getElementById('pfImages').value.split('\n').map(s => s.trim()).filter(Boolean)
            };

            try {
                if (id) await RoomstoreAPI.put(`/api/admin/products/${encodeURIComponent(id)}`, payload);
                else await RoomstoreAPI.post('/api/admin/products', payload);
                closeModal('productModal');
                RoomstoreAPI.showToast('Product saved.', 'success');
                loadProducts();
            } catch (err) {
                RoomstoreAPI.showToast(err.message, 'error');
            }
        });

        // Categories events
        document.getElementById('btnAddCategory').addEventListener('click', () => openCategoryModal(null));
        document.getElementById('cfImgUpload').addEventListener('change', async e => {
            if (!e.target.files.length) return;
            try {
                const assets = await uploadImagesToServer(e.target.files);
                if (assets[0]) document.getElementById('cfImg').value = assets[0].url;
                RoomstoreAPI.showToast('Category image uploaded.', 'success');
            } catch (err) {
                RoomstoreAPI.showToast(err.message, 'error');
            } finally {
                e.target.value = '';
            }
        });
        document.getElementById('categoryForm').addEventListener('submit', async e => {
            e.preventDefault();
            const id = document.getElementById('cfId').value;
            const payload = {
                name: document.getElementById('cfName').value.trim(),
                department: document.getElementById('cfDept').value,
                description: document.getElementById('cfDesc').value.trim(),
                imageUrl: document.getElementById('cfImg').value.trim(),
                isVisible: document.getElementById('cfVisible').checked
            };
            try {
                if (id) await RoomstoreAPI.put(`/api/admin/categories/${encodeURIComponent(id)}`, payload);
                else await RoomstoreAPI.post('/api/admin/categories', payload);
                closeModal('categoryModal');
                RoomstoreAPI.showToast('Category saved.', 'success');
                loadCategories();
            } catch (err) {
                RoomstoreAPI.showToast(err.message, 'error');
            }
        });

        // Inquiries events
        document.getElementById('inqSearchInput').addEventListener('input', loadInquiries);
        document.getElementById('inqStatusFilter').addEventListener('change', loadInquiries);
        document.getElementById('inqTypeFilter').addEventListener('change', loadInquiries);
        document.getElementById('inquiryUpdateForm').addEventListener('submit', async e => {
            e.preventDefault();
            const id = document.getElementById('iqId').value;
            await RoomstoreAPI.patch(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
                status: document.getElementById('iqStatus').value,
                internalNotes: document.getElementById('iqNotes').value
            });
            closeModal('inquiryModal');
            RoomstoreAPI.showToast('Inquiry updated.', 'success');
            loadInquiries();
        });

        // Content & Homepage events
        document.getElementById('saveAnnouncementBtn').addEventListener('click', async () => {
            try {
                await RoomstoreAPI.put('/api/admin/content/settings/announcement', {
                    value: {
                        enabled: document.getElementById('annEnabled').checked,
                        text: document.getElementById('annText').value.trim(),
                        linkLabel: document.getElementById('annLinkLabel').value.trim(),
                        linkHref: document.getElementById('annLinkHref').value.trim()
                    }
                });
                RoomstoreAPI.showToast('Announcement bar updated.', 'success');
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
        });

        document.getElementById('saveSectionsBtn').addEventListener('click', async () => {
            try {
                const payload = currentSections.map((s, idx) => ({ ...s, sortOrder: idx + 1 }));
                await RoomstoreAPI.put('/api/admin/content/sections', { sections: payload });
                RoomstoreAPI.showToast('Homepage sections saved.', 'success');
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
        });

        document.getElementById('saveAboutBtn').addEventListener('click', async () => {
            try {
                const res = await RoomstoreAPI.get('/api/admin/content');
                const existingAbout = res.settings?.about || {};
                await RoomstoreAPI.put('/api/admin/content/settings/about', {
                    value: {
                        ...existingAbout,
                        promoEyebrow: document.getElementById('aboutPromoEyebrow').value.trim(),
                        promoTitle: document.getElementById('aboutPromoTitle').value.trim(),
                        storyTitle: document.getElementById('aboutStoryTitle').value.trim(),
                        bannerImage: document.getElementById('aboutBannerImg').value.trim(),
                        secondaryImage: document.getElementById('aboutSecImg').value.trim(),
                        mission: document.getElementById('aboutMission').value.trim(),
                        vision: document.getElementById('aboutVision').value.trim(),
                        storyParagraphs: document.getElementById('aboutParagraphs').value.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
                    }
                });
                RoomstoreAPI.showToast('About page content saved.', 'success');
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
        });

        document.getElementById('saveNewsletterPolicyBtn').addEventListener('click', async () => {
            try {
                await RoomstoreAPI.put('/api/admin/content/settings/newsletter', {
                    value: {
                        enabled: document.getElementById('nlEnabled').checked,
                        heading: document.getElementById('nlHeading').value.trim(),
                        description: document.getElementById('nlDesc').value.trim()
                    }
                });
                await RoomstoreAPI.put('/api/admin/content/settings/policies', {
                    value: {
                        deliveryIntro: document.getElementById('polDelivery').value.trim(),
                        returnsIntro: document.getElementById('polReturns').value.trim(),
                        privacyNotice: document.getElementById('polPrivacy').value.trim(),
                        termsNotice: document.getElementById('polTerms').value.trim()
                    }
                });
                RoomstoreAPI.showToast('Newsletter and policy notices saved.', 'success');
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
        });

        // Theme Studio events
        document.querySelectorAll('[data-theme-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-theme-tab]').forEach(b => b.classList.toggle('is-active', b === btn));
                ['colors', 'typography', 'layout'].forEach(t => {
                    document.getElementById(`themeTab-${t}`).hidden = t !== btn.dataset.themeTab;
                });
            });
        });

        document.getElementById('themePreviewPageSelect').addEventListener('change', e => {
            document.getElementById('themePreviewIframe').src = e.target.value;
            document.getElementById('btnOpenPreviewTab').href = e.target.value;
        });

        document.getElementById('themePreviewIframe').addEventListener('load', broadcastThemePreview);

        document.getElementById('btnPreviewDesktop').addEventListener('click', () => {
            document.getElementById('themePreviewIframe').classList.remove('is-mobile');
        });
        document.getElementById('btnPreviewMobile').addEventListener('click', () => {
            document.getElementById('themePreviewIframe').classList.add('is-mobile');
        });

        document.getElementById('btnThemeSaveDraft').addEventListener('click', async () => {
            try {
                const res = await RoomstoreAPI.put('/api/admin/theme/draft', { theme: themeDraft });
                themeDraft = structuredClone(res.draft);
                RoomstoreAPI.showToast('Theme draft saved.', 'success');
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
        });

        document.getElementById('btnThemeDiscard').addEventListener('click', async () => {
            const res = await RoomstoreAPI.post('/api/admin/theme/discard', {});
            themeDraft = structuredClone(res.draft);
            renderThemeControls();
            broadcastThemePreview();
            RoomstoreAPI.showToast('Draft reverted to currently published theme.', 'info');
        });

        document.getElementById('btnThemeRestoreDefault').addEventListener('click', async () => {
            const ok = await confirmDialog({
                title: 'Restore Default Theme',
                message: 'Restore the original Furniture Roomstore colors, typography, and layout defaults and publish immediately?',
                confirmLabel: 'Restore & Publish Default',
                danger: true
            });
            if (!ok) return;
            const res = await RoomstoreAPI.post('/api/admin/theme/restore-default', { publish: true });
            themeDraft = structuredClone(res.draft);
            renderThemeControls();
            broadcastThemePreview();
            RoomstoreAPI.showToast('Default theme restored and published.', 'success');
        });

        document.getElementById('btnThemePublish').addEventListener('click', async () => {
            const ok = await confirmDialog({
                title: 'Publish Theme to Live Storefront',
                message: 'Publishing applies these colors, typography, and layout settings to all visitors on the live website immediately.',
                confirmLabel: 'Publish Theme'
            });
            if (!ok) return;
            try {
                const res = await RoomstoreAPI.post('/api/admin/theme/publish', { theme: themeDraft });
                themeDraft = structuredClone(res.published);
                document.getElementById('themeStatusNote').textContent = `Published just now (${String(res.publishedAt).slice(0, 19).replace('T', ' ')})`;
                RoomstoreAPI.showToast('Theme published live!', 'success');
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
        });

        // Navigation events
        document.getElementById('btnAddNavItem').addEventListener('click', () => {
            currentNavItems.push({ location: 'header', label: 'New Link', destination: '/pages/shop.html', sortOrder: currentNavItems.length + 1, isVisible: true });
            renderNavTable();
        });
        document.getElementById('btnSaveNav').addEventListener('click', async () => {
            try {
                const payload = currentNavItems.map((it, idx) => ({
                    location: it.location,
                    label: it.label,
                    destination: it.destination,
                    sortOrder: Number(it.sortOrder ?? it.sort_order ?? idx + 1),
                    isVisible: it.isVisible !== undefined ? it.isVisible : it.is_visible !== 0
                }));
                const res = await RoomstoreAPI.put('/api/admin/navigation', { items: payload });
                currentNavItems = res.items || [];
                renderNavTable();
                RoomstoreAPI.showToast('Navigation saved.', 'success');
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
        });

        // Media library upload
        document.getElementById('mediaLibraryUpload').addEventListener('change', async e => {
            if (!e.target.files.length) return;
            try {
                const assets = await uploadImagesToServer(e.target.files);
                RoomstoreAPI.showToast(`Uploaded ${assets.length} image(s).`, 'success');
                loadMedia();
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
            finally { e.target.value = ''; }
        });

        // Customer search
        document.getElementById('custSearchInput').addEventListener('input', loadCustomers);

        // Website Settings
        document.getElementById('btnSaveSettings').addEventListener('click', async () => {
            try {
                await RoomstoreAPI.put('/api/admin/settings', {
                    general: {
                        businessName: document.getElementById('setBizName').value.trim(),
                        tagline: document.getElementById('setTagline').value.trim(),
                        email: document.getElementById('setEmail').value.trim(),
                        phone: document.getElementById('setPhone').value.trim(),
                        whatsapp: document.getElementById('setWhatsapp').value.trim(),
                        address: document.getElementById('setAddress').value.trim(),
                        businessHours: document.getElementById('setHours').value.trim(),
                        currency: document.getElementById('setCurrency').value.trim(),
                        logoUrl: document.getElementById('setLogoUrl').value.trim(),
                        faviconUrl: document.getElementById('setFaviconUrl').value.trim(),
                        socialLinks: {
                            facebook: document.getElementById('setFacebook').value.trim(),
                            instagram: document.getElementById('setInstagram').value.trim(),
                            telegram: document.getElementById('setTelegram').value.trim(),
                            tiktok: document.getElementById('setTiktok').value.trim()
                        },
                        seo: {
                            siteTitle: document.getElementById('setSeoTitle').value.trim(),
                            metaDescription: document.getElementById('setSeoDesc').value.trim()
                        },
                        maintenanceMode: document.getElementById('setMaintMode').checked,
                        maintenanceMessage: document.getElementById('setMaintMsg').value.trim()
                    }
                });
                RoomstoreAPI.showToast('Website settings saved.', 'success');
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
        });

        // Staff events
        document.getElementById('btnAddStaff').addEventListener('click', () => openModal('staffModal'));
        document.getElementById('staffForm').addEventListener('submit', async e => {
            e.preventDefault();
            try {
                await RoomstoreAPI.post('/api/admin/staff', {
                    name: document.getElementById('sfName').value.trim(),
                    email: document.getElementById('sfEmail').value.trim(),
                    password: document.getElementById('sfPassword').value,
                    role: document.getElementById('sfRole').value
                });
                closeModal('staffModal');
                e.target.reset();
                RoomstoreAPI.showToast('Administrator account created.', 'success');
                loadStaff();
            } catch (err) { RoomstoreAPI.showToast(err.message, 'error'); }
        });

        // Initial load
        loadOverview();
    });
})();
