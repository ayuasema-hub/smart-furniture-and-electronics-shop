# System Architecture

## Technology Stack

- **Runtime**: Node.js (`>=22.0.0`, tested on Node `v24.21.0`) with ES Modules.
- **Web Framework**: Express 4 (`server/app.js`, `server/server.js`).
- **Database**: SQLite via Node's built-in `node:sqlite` (`DatabaseSync`) with WAL journaling and `PRAGMA foreign_keys = ON`.
- **Frontend**: Vanilla HTML5, centralized CSS Custom Properties (`css/style.css`, `css/theme-system.css`, `css/admin.css`), and modular browser JavaScript (`js/api.js`, `js/main.js`, `js/render.js`, `js/pages/*.js`) with zero inline `<script>` tags.
- **Security Middleware**: `helmet` (CSP, HSTS-ready, frame ancestors), `cookie-parser`, `express-rate-limit`, `multer` 2.x (memory buffer + magic-byte verification).

## Architectural Layers

1. **HTTP & Static Layer (`server/app.js`)**
   - Enforces security headers (`script-src 'self'`).
   - Serves only safe public frontend directories (`/css`, `/js`, `/asset`, `/pages`, `/index.html`, `/uploads`), preventing access to `server/`, `data/`, `logs/`, or `.env`.
   - Protects `/pages/admin.html` at the HTTP layer (redirects unauthenticated or non-admin requests to `/pages/admin-login.html`).
   - Enforces maintenance mode when toggled by a Super Administrator.
   - Generates dynamic `/robots.txt` and `/sitemap.xml`.

2. **Authentication & Authorization (`server/middleware/auth.js`, `server/routes/auth.js`)**
   - Passwords hashed using `crypto.scryptSync` with 16-byte random salt and verified with `crypto.timingSafeEqual`.
   - Server-stored session tokens hashed with SHA-256 (`sessions` table) and issued via `HttpOnly`, `SameSite=Lax` cookies (`fr_session`).
   - CSRF protection via double-submit cookie (`fr_csrf`) + `X-CSRF-Token` header validation on state-changing requests.
   - Three roles: `super_admin`, `staff_admin`, and `customer`.

3. **API Modules**
   - `server/routes/public.js`: `/api/health`, `/api/bootstrap`, `/api/categories`, `/api/products`, `/api/products/:idOrSlug`, `/api/inquiries`, `/api/newsletter`.
   - `server/routes/customer.js`: `/api/customer/cart`, `/api/customer/wishlist`, `/api/customer/inquiries`.
   - `server/routes/admin.js`: `/api/admin/overview`, `/api/admin/products`, `/api/admin/categories`, `/api/admin/media`, `/api/admin/content`, `/api/admin/navigation`, `/api/admin/theme/*`, `/api/admin/inquiries`, `/api/admin/customers`, `/api/admin/newsletter`, `/api/admin/settings`, `/api/admin/staff`, `/api/admin/audit-logs`.

4. **Dynamic Theme Engine (`server/utils/theme.js`, `js/api.js`, `css/theme-system.css`)**
   - Stores `default`, `published`, and `draft` JSON theme configurations in `theme_configurations`.
   - Validates every color (`#RRGGBB`), font family (8 curated Google Fonts), numeric bound, and layout enum server-side—never allowing raw CSS or JavaScript injection.
   - Customer pages load the `published` theme on `/api/bootstrap` and apply all CSS variables (`--color-*`, `--font-*`, `--header-height`, `--radius-*`, `--container-width`, `--grid-columns`, etc.).
   - Admin Theme Customizer previews changes live inside an `<iframe>` via `postMessage` (`ROOMSTORE_THEME_PREVIEW`) and `?themePreview=draft`.
