/* ==========================================
   FURNITURE ROOMSTORE - SHARED API & THEME CLIENT
   ========================================== */

(function (global) {
    'use strict';

    const FONT_GOOGLE_FAMILIES = {
        'Inter': 'Inter:wght@300;400;500;600;700',
        'Playfair Display': 'Playfair+Display:ital,wght@0,500;0,600;0,700;1,400',
        'Plus Jakarta Sans': 'Plus+Jakarta+Sans:wght@400;500;600;700',
        'DM Sans': 'DM+Sans:wght@400;500;600;700',
        'Outfit': 'Outfit:wght@400;500;600;700',
        'Lora': 'Lora:wght@400;500;600;700',
        'Merriweather': 'Merriweather:wght@400;700',
        'Source Sans 3': 'Source+Sans+3:wght@400;500;600;700'
    };

    const FONT_STACKS = {
        'Inter': "'Inter', system-ui, -apple-system, sans-serif",
        'Playfair Display': "'Playfair Display', Georgia, serif",
        'Plus Jakarta Sans': "'Plus Jakarta Sans', system-ui, sans-serif",
        'DM Sans': "'DM Sans', system-ui, sans-serif",
        'Outfit': "'Outfit', system-ui, sans-serif",
        'Lora': "'Lora', Georgia, serif",
        'Merriweather': "'Merriweather', Georgia, serif",
        'Source Sans 3': "'Source Sans 3', system-ui, sans-serif"
    };

    const SHADOW_PRESETS = {
        none: 'none',
        subtle: '0 2px 8px rgba(0, 0, 0, 0.04)',
        soft: '0 8px 24px rgba(0, 0, 0, 0.06)',
        elevated: '0 16px 36px rgba(0, 0, 0, 0.11)'
    };

    function getCookie(name) {
        const match = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^;]*)'));
        return match ? decodeURIComponent(match[1]) : '';
    }

    let cachedCsrfToken = '';

    async function request(url, options = {}) {
        const method = (options.method || 'GET').toUpperCase();
        const headers = new Headers(options.headers || {});
        const isFormData = options.body instanceof FormData;

        if (!isFormData && options.body !== undefined && !headers.has('Content-Type')) {
            headers.set('Content-Type', 'application/json');
        }
        if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
            const csrf = cachedCsrfToken || getCookie('fr_csrf');
            if (csrf) headers.set('X-CSRF-Token', csrf);
        }

        const response = await fetch(url, {
            ...options,
            method,
            headers,
            credentials: 'same-origin'
        });

        let data = null;
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
            data = await response.json();
            if (data && data.csrfToken) cachedCsrfToken = data.csrfToken;
        }

        if (!response.ok) {
            const message = (data && data.error) ? data.error : `Request failed (${response.status})`;
            const err = new Error(message);
            err.status = response.status;
            err.data = data;
            throw err;
        }

        return data;
    }

    function ensureGoogleFontsLoaded(fontIds) {
        const unique = [...new Set(fontIds.filter(f => FONT_GOOGLE_FAMILIES[f]))];
        if (!unique.length) return;
        const href = 'https://fonts.googleapis.com/css2?' + unique.map(f => 'family=' + FONT_GOOGLE_FAMILIES[f]).join('&') + '&display=swap';
        let link = document.getElementById('roomstore-dynamic-fonts');
        if (!link) {
            link = document.createElement('link');
            link.id = 'roomstore-dynamic-fonts';
            link.rel = 'stylesheet';
            document.head.appendChild(link);
        }
        if (link.href !== href) {
            link.href = href;
        }
    }

    function applyThemeToDocument(theme) {
        if (!theme || typeof theme !== 'object') return;
        const root = document.documentElement;
        const c = theme.colors || {};
        const t = theme.typography || {};
        const l = theme.layout || {};

        const vars = {
            '--color-primary': c.primary,
            '--color-secondary': c.secondary,
            '--color-accent': c.accent,
            '--color-background': c.background,
            '--color-background-secondary': c.secondaryBackground,
            '--color-text': c.text,
            '--color-text-muted': c.mutedText,
            '--color-header-background': c.headerBackground,
            '--color-header-text': c.headerText,
            '--color-footer-background': c.footerBackground,
            '--color-footer-text': c.footerText,
            '--color-button-background': c.primaryButtonBackground,
            '--color-button-text': c.primaryButtonText,
            '--color-button-hover': c.primaryButtonHover,
            '--color-button-secondary-bg': c.secondaryButtonBackground,
            '--color-button-secondary-text': c.secondaryButtonText,
            '--color-button-secondary-hover': c.secondaryButtonHover,
            '--color-card-background': c.cardBackground,
            '--color-border': c.border,
            '--color-announcement-bg': c.announcementBackground,
            '--color-announcement-text': c.announcementText,
            '--font-heading': FONT_STACKS[t.headingFont] || FONT_STACKS['Playfair Display'],
            '--font-body': FONT_STACKS[t.bodyFont] || FONT_STACKS['Inter'],
            '--font-size-base': `${Number(t.baseFontSize) || 15}px`,
            '--heading-scale': String(Number(t.headingScale) || 1.25),
            '--font-weight-heading': String(Number(t.headingWeight) || 600),
            '--font-weight-body': String(Number(t.bodyWeight) || 400),
            '--line-height-base': String(Number(t.lineHeight) || 1.6),
            '--header-height': `${Number(l.headerHeight) || 72}px`,
            '--logo-size': `${Number(l.logoSize) || 38}px`,
            '--radius-button': `${Number(l.buttonRadius ?? 8)}px`,
            '--radius-card': `${Number(l.cardRadius ?? 12)}px`,
            '--shadow-card': SHADOW_PRESETS[l.cardShadow] || SHADOW_PRESETS.soft,
            '--container-width': `${Number(l.containerWidth) || 1360}px`,
            '--section-spacing': `${Number(l.sectionSpacing) || 48}px`,
            '--grid-columns': String(Number(l.productGridColumns) || 4),
            '--border-card': l.borderStyle === 'none' ? 'none' : l.borderStyle === 'subtle' ? `1px solid color-mix(in srgb, ${c.border || '#DFDBD2'} 55%, transparent)` : `1px solid ${c.border || '#DFDBD2'}`
        };

        Object.entries(vars).forEach(([prop, val]) => {
            if (val !== undefined && val !== null && val !== '') {
                root.style.setProperty(prop, String(val));
            }
        });

        ensureGoogleFontsLoaded([t.headingFont, t.bodyFont]);

        if (document.body) {
            document.body.dataset.headerStyle = l.headerStyle || 'classic';
            document.body.dataset.navAppearance = l.navAppearance || 'pills';
            document.body.dataset.footerLayout = l.footerLayout || '4-column';
            document.body.dataset.borderStyle = l.borderStyle || 'solid';
        }
    }

    function showToast(message, type = 'info') {
        let region = document.getElementById('roomstore-toast-region');
        if (!region) {
            region = document.createElement('div');
            region.id = 'roomstore-toast-region';
            region.className = 'toast-region';
            region.setAttribute('aria-live', 'polite');
            region.setAttribute('aria-atomic', 'true');
            document.body.appendChild(region);
        }
        const toast = document.createElement('div');
        toast.className = `toast-item toast-${type}`;
        toast.textContent = message;
        region.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('is-leaving');
            setTimeout(() => toast.remove(), 250);
        }, 3200);
    }

    function formatETB(value, currency = 'ETB') {
        const num = Number(value);
        const safe = Number.isFinite(num) ? num : 0;
        return safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + currency;
    }

    function isSafeUrl(url) {
        if (typeof url !== 'string') return false;
        const trimmed = url.trim();
        if (!trimmed) return false;
        if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
        return trimmed.startsWith('/') || trimmed.startsWith('http://') || trimmed.startsWith('https://') || !trimmed.includes(':');
    }

    global.RoomstoreAPI = {
        request,
        get: url => request(url, { method: 'GET' }),
        post: (url, body) => request(url, { method: 'POST', body: JSON.stringify(body ?? {}) }),
        put: (url, body) => request(url, { method: 'PUT', body: JSON.stringify(body ?? {}) }),
        patch: (url, body) => request(url, { method: 'PATCH', body: JSON.stringify(body ?? {}) }),
        del: url => request(url, { method: 'DELETE' }),
        upload: (url, formData) => request(url, { method: 'POST', body: formData }),
        setCsrfToken: tok => { if (tok) cachedCsrfToken = tok; },
        applyThemeToDocument,
        ensureGoogleFontsLoaded,
        showToast,
        formatETB,
        isSafeUrl,
        FONT_STACKS
    };
    global.formatETB = formatETB;
})(window);
