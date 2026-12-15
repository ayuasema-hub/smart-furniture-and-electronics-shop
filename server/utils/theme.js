export const ALLOWED_FONTS = [
    { id: 'Inter', label: 'Inter (Modern Sans)', stack: "'Inter', system-ui, -apple-system, sans-serif", category: 'sans' },
    { id: 'Playfair Display', label: 'Playfair Display (Editorial Serif)', stack: "'Playfair Display', Georgia, serif", category: 'serif' },
    { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (Clean Geometric)', stack: "'Plus Jakarta Sans', system-ui, sans-serif", category: 'sans' },
    { id: 'DM Sans', label: 'DM Sans (Contemporary)', stack: "'DM Sans', system-ui, sans-serif", category: 'sans' },
    { id: 'Outfit', label: 'Outfit (Minimalist Modern)', stack: "'Outfit', system-ui, sans-serif", category: 'sans' },
    { id: 'Lora', label: 'Lora (Warm Serif)', stack: "'Lora', Georgia, serif", category: 'serif' },
    { id: 'Merriweather', label: 'Merriweather (Classic Serif)', stack: "'Merriweather', Georgia, serif", category: 'serif' },
    { id: 'Source Sans 3', label: 'Source Sans 3 (Crisp Readable)', stack: "'Source Sans 3', system-ui, sans-serif", category: 'sans' }
];

export const ALLOWED_FONT_IDS = new Set(ALLOWED_FONTS.map(f => f.id));

export const DEFAULT_THEME = {
    colors: {
        primary: '#191919',
        secondary: '#3A352F',
        accent: '#C5A059',
        background: '#F5F2EB',
        secondaryBackground: '#FFFFFF',
        text: '#1E1E1E',
        mutedText: '#6C6A65',
        headerBackground: '#191919',
        headerText: '#FFFFFF',
        footerBackground: '#141414',
        footerText: '#D4D2CD',
        primaryButtonBackground: '#C5A059',
        primaryButtonText: '#191919',
        primaryButtonHover: '#B08D48',
        secondaryButtonBackground: '#191919',
        secondaryButtonText: '#FFFFFF',
        secondaryButtonHover: '#333333',
        cardBackground: '#FFFFFF',
        border: '#DFDBD2',
        announcementBackground: '#C5A059',
        announcementText: '#191919'
    },
    typography: {
        headingFont: 'Playfair Display',
        bodyFont: 'Inter',
        baseFontSize: 15,
        headingScale: 1.25,
        headingWeight: 600,
        bodyWeight: 400,
        lineHeight: 1.6
    },
    layout: {
        headerStyle: 'classic',       // 'classic' | 'centered' | 'compact'
        headerHeight: 72,             // 56..96 px
        logoSize: 38,                 // 28..56 px
        navAppearance: 'pills',       // 'pills' | 'underline' | 'minimal'
        buttonRadius: 8,              // 0..24 px
        cardRadius: 12,               // 0..24 px
        cardShadow: 'soft',           // 'none' | 'subtle' | 'soft' | 'elevated'
        containerWidth: 1360,         // 1120..1480 px
        sectionSpacing: 48,           // 24..80 px
        productGridColumns: 4,        // 2..4
        footerLayout: '4-column',     // '4-column' | '3-column' | 'compact'
        borderStyle: 'solid'          // 'solid' | 'subtle' | 'none'
    }
};

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function normalizeHex(input, fallback) {
    if (typeof input !== 'string') return fallback;
    const trimmed = input.trim();
    if (!HEX_COLOR_RE.test(trimmed)) return fallback;
    if (trimmed.length === 4) {
        const r = trimmed[1];
        const g = trimmed[2];
        const b = trimmed[3];
        return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
    }
    return trimmed.toUpperCase();
}

function clampNumber(value, min, max, fallback, decimals = 0) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    const clamped = Math.min(max, Math.max(min, num));
    if (decimals === 0) return Math.round(clamped);
    const factor = 10 ** decimals;
    return Math.round(clamped * factor) / factor;
}

function enumValue(value, allowed, fallback) {
    return allowed.includes(value) ? value : fallback;
}

export function validateAndNormalizeTheme(input, { strict = false } = {}) {
    const errors = [];
    const src = input && typeof input === 'object' ? input : {};
    const srcColors = src.colors && typeof src.colors === 'object' ? src.colors : {};
    const srcTypo = src.typography && typeof src.typography === 'object' ? src.typography : {};
    const srcLayout = src.layout && typeof src.layout === 'object' ? src.layout : {};

    const colors = {};
    for (const [key, defVal] of Object.entries(DEFAULT_THEME.colors)) {
        const raw = srcColors[key];
        if (strict && raw !== undefined && !HEX_COLOR_RE.test(String(raw).trim())) {
            errors.push(`Invalid hex color for colors.${key}`);
        }
        colors[key] = normalizeHex(raw, defVal);
    }

    if (strict && srcTypo.headingFont !== undefined && !ALLOWED_FONT_IDS.has(srcTypo.headingFont)) {
        errors.push('Invalid headingFont selection');
    }
    if (strict && srcTypo.bodyFont !== undefined && !ALLOWED_FONT_IDS.has(srcTypo.bodyFont)) {
        errors.push('Invalid bodyFont selection');
    }

    const typography = {
        headingFont: ALLOWED_FONT_IDS.has(srcTypo.headingFont) ? srcTypo.headingFont : DEFAULT_THEME.typography.headingFont,
        bodyFont: ALLOWED_FONT_IDS.has(srcTypo.bodyFont) ? srcTypo.bodyFont : DEFAULT_THEME.typography.bodyFont,
        baseFontSize: clampNumber(srcTypo.baseFontSize, 13, 19, DEFAULT_THEME.typography.baseFontSize, 0),
        headingScale: clampNumber(srcTypo.headingScale, 1.1, 1.5, DEFAULT_THEME.typography.headingScale, 2),
        headingWeight: enumValue(Number(srcTypo.headingWeight), [500, 600, 700], DEFAULT_THEME.typography.headingWeight),
        bodyWeight: enumValue(Number(srcTypo.bodyWeight), [300, 400, 500], DEFAULT_THEME.typography.bodyWeight),
        lineHeight: clampNumber(srcTypo.lineHeight, 1.3, 1.9, DEFAULT_THEME.typography.lineHeight, 2)
    };

    const layout = {
        headerStyle: enumValue(srcLayout.headerStyle, ['classic', 'centered', 'compact'], DEFAULT_THEME.layout.headerStyle),
        headerHeight: clampNumber(srcLayout.headerHeight, 56, 96, DEFAULT_THEME.layout.headerHeight, 0),
        logoSize: clampNumber(srcLayout.logoSize, 28, 56, DEFAULT_THEME.layout.logoSize, 0),
        navAppearance: enumValue(srcLayout.navAppearance, ['pills', 'underline', 'minimal'], DEFAULT_THEME.layout.navAppearance),
        buttonRadius: clampNumber(srcLayout.buttonRadius, 0, 24, DEFAULT_THEME.layout.buttonRadius, 0),
        cardRadius: clampNumber(srcLayout.cardRadius, 0, 24, DEFAULT_THEME.layout.cardRadius, 0),
        cardShadow: enumValue(srcLayout.cardShadow, ['none', 'subtle', 'soft', 'elevated'], DEFAULT_THEME.layout.cardShadow),
        containerWidth: clampNumber(srcLayout.containerWidth, 1120, 1480, DEFAULT_THEME.layout.containerWidth, 0),
        sectionSpacing: clampNumber(srcLayout.sectionSpacing, 24, 80, DEFAULT_THEME.layout.sectionSpacing, 0),
        productGridColumns: clampNumber(srcLayout.productGridColumns, 2, 4, DEFAULT_THEME.layout.productGridColumns, 0),
        footerLayout: enumValue(srcLayout.footerLayout, ['4-column', '3-column', 'compact'], DEFAULT_THEME.layout.footerLayout),
        borderStyle: enumValue(srcLayout.borderStyle, ['solid', 'subtle', 'none'], DEFAULT_THEME.layout.borderStyle)
    };

    return {
        valid: errors.length === 0,
        errors,
        theme: { colors, typography, layout }
    };
}

export function getFontStack(fontId) {
    const found = ALLOWED_FONTS.find(f => f.id === fontId);
    return found ? found.stack : ALLOWED_FONTS[0].stack;
}
