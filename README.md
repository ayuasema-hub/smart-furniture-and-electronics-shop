# Furniture Roomstore — Full-Stack E-Commerce Platform

Furniture Roomstore is a database-backed, administrator-controlled e-commerce platform for furniture and home electronics. Customers can browse products, filter and search the live catalogue, inspect product details, save favorites, manage a persistent shopping cart, and submit direct purchase requests or inquiries without online payment processing. Store administrators manage products, categories, homepage sections, navigation links, inquiries, staff roles, and the live visual theme from a secured dashboard.

## Key Capabilities

- **Customer Storefront**: Dynamic homepage, faceted shop filtering & pagination, product detail gallery & specifications, cart management, favorites (wishlist), recently viewed products, purchase request submission, contact form, newsletter signup, and customer accounts with password recovery.
- **Admin Dashboard**: Real-time business overview, product CRUD + multi-image upload, category CRUD + safe deletion/reassignment, homepage & content CMS, navigation & footer editor, inquiry & purchase request pipeline, customer management, media library, general website settings, Super Admin / Staff Admin RBAC, and audit logging.
- **Dynamic Theme Customization Center**: Live iframe preview with 21 color controls, curated Google Fonts typography, header/footer/grid layout options, draft/publish workflow, validation, and one-click default theme restoration—stored persistently in SQLite.
- **Security**: `scrypt` password hashing with per-user salts, HTTP-only session cookies, CSRF double-submit header verification, parameterized SQLite queries, strict CSP (`script-src 'self'`), rate limiting, magic-byte image upload validation, and audit logging.

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env` from `.env.example` and set `SESSION_SECRET`, `ADMIN_INITIAL_EMAIL`, and `ADMIN_INITIAL_PASSWORD`:
   ```bash
   cp .env.example .env
   ```
3. Run database migrations, initial seed, and Super Administrator bootstrap:
   ```bash
   npm run setup
   ```
4. Start the server:
   ```bash
   npm start
   ```
5. Open `http://localhost:3000` for the storefront or `http://localhost:3000/pages/admin-login.html` for the admin dashboard.

## Running Tests

```bash
npm test
```

## Documentation Index

- [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) — Application architecture, security model, and API overview.
- [DATABASE_DESIGN.md](DATABASE_DESIGN.md) — Relational schema, foreign keys, indexes, and migration workflow.
- [ADMIN_GUIDE.md](ADMIN_GUIDE.md) — Step-by-step guide for store owners (no coding required).
- [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) — Production build, reverse proxy, HTTPS, backups, and operations.
- [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) — Reference for all environment variables.
- [TESTING_REPORT.md](TESTING_REPORT.md) — Executed tests, acceptance verification, and known limitations.
