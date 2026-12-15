# Testing & Quality Assurance Report

## 1. Automated Integration & Security Test Suite (`npm test`)

Executed via `node --test tests/*.test.js` after final edits against isolated temporary SQLite databases and live Express HTTP servers (`tests/platform.test.js` and `tests/pages.test.js`).

**Result: 6 / 6 test cases passed (0 failures, 0 skipped).**

### Verified Coverage

1. **JavaScript Syntax Verification (`tests/pages.test.js`)**
   - Verified every `.js` file across `js/` and `server/` passes `node --check`.
2. **All HTML Pages & Asset Integrity (`tests/pages.test.js`)**
   - Verified HTTP `200` on all 18 public pages (`/index.html`, `/pages/shop.html`, `/pages/product.html?id=p001`, `/pages/cart.html`, `/pages/checkout.html`, `/pages/order-success.html`, `/pages/about.html`, `/pages/contact.html`, `/pages/login.html`, `/pages/furniture.html`, `/pages/electronics.html`, `/pages/search.html`, `/pages/delivery.html`, `/pages/returns.html`, `/pages/faq.html`, `/pages/privacy.html`, `/pages/terms.html`, `/pages/admin-login.html`) plus authenticated `/pages/admin.html`.
   - Verified zero inline `<script>` tags across all HTML pages (compatible with strict `script-src 'self'` CSP).
   - Verified all referenced local `/css/*` and `/js/*` assets return HTTP `200`.
3. **Public Storefront API, Search & SEO (`tests/platform.test.js`)**
   - `/api/health` returns `200 {"status":"ok"}`.
   - `/api/bootstrap` returns published theme, 9+ visible categories, and enabled homepage sections.
   - `/robots.txt` and `/sitemap.xml` render valid SEO output without leaking admin URLs (`X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: no-store` enforced on admin/auth/customer routes).
   - Verified no public storefront page exposes links to `admin-login`.
   - `/api/products` search alias handling (`couch` -> `sofa`), department filter, price sorting (`price-low`), pagination, and `/api/products/:idOrSlug` + related items work as expected.
   - SQL injection payload in product lookup returns clean `404`.
4. **Authentication, RBAC & CSRF Protection (`tests/platform.test.js`)**
   - Unauthenticated `/pages/admin.html` redirects (`302`) to `/pages/admin-login.html`.
   - Unauthenticated `/api/admin/overview` returns `401`.
   - Customer registration (`201`) and login work; customer role accessing `/api/admin/overview` returns `403`.
   - `staff_admin` accessing Super Admin route `/api/admin/settings` returns `403`.
   - Authenticated `POST` without `X-CSRF-Token` header returns `403`.
   - Customer wishlist and server-side cart sync persist accurately.
5. **Purchase Requests, Contact Inquiries & Newsletter (`tests/platform.test.js`)**
   - Submitting a `purchase_request` ignores client-supplied `unitPrice` and computes authoritative totals (`97000` ETB for 2 × `p001` at `48500` ETB) from the database, returning a `FR-...` reference code (`201`).
   - Newsletter subscription persists (`201`).
6. **Admin CRUD, Upload Validation & Theme Customization Acceptance Test (`tests/platform.test.js`)**
   - Disguised non-PNG upload claiming `image/png` is rejected (`400`) by magic-byte verification; valid PNG upload succeeds (`201`) and returns `/uploads/...`.
   - Non-empty category deletion is blocked (`409`).
   - Product create, update, archive (hidden from public `/api/products/:id`), and delete succeed.
   - Unsafe `javascript:` navigation destination is rejected (`400`).
   - **Theme Customization Workflow**:
     1. Admin saves draft with header `#1B3B2B`, primary button `#E67E22`, footer `#0F1F17`, body font `DM Sans`.
     2. Public `/api/bootstrap` still serves `#191919` until published; `/api/bootstrap?themePreview=draft` serves `#1B3B2B`.
     3. Admin publishes theme -> `/api/bootstrap` serves `#1B3B2B`, `#E67E22`, `#0F1F17`, and `DM Sans`.
     4. Admin restores default theme -> `/api/bootstrap` returns `#191919` and `Inter`.

## 2. Live Browser UI Verification Status & Limitations

- Attempted automated Chrome DevTools verification against `http://127.0.0.1:3000`.
- **Blocked by local environment**: Chrome remote debugging was not active (`ENOENT: DevToolsActivePort` missing in local Chrome User Data), so automated visual/DOM clicking in a live Chrome window could not run in this environment.
- **What remains to verify visually in a browser**: Opening `http://localhost:3000` in Chrome/Edge to visually inspect desktop and mobile layouts, live iframe postMessage preview responsiveness, and computed CSS styles across pages.
