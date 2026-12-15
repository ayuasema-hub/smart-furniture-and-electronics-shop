# Database Design

The platform uses a relational SQLite database stored at `DATABASE_PATH` (default `./data/roomstore.db`), managed by versioned SQL migrations in `server/db/migrations/`.

## Entity-Relationship Overview

### Identity & Access
- **`roles`**: Defines `super_admin`, `staff_admin`, and `customer`.
- **`users`**: Stores `id`, `role_id` (FK -> `roles.id`), `name`, unique `email`, `phone`, `password_hash`, `status` (`active` | `suspended`), timestamps, and `last_login_at`.
- **`sessions`**: Stores SHA-256 `token_hash`, `user_id` (FK -> `users.id` ON DELETE CASCADE), `expires_at`, `ip_address`, `user_agent`.
- **`password_resets`**: Stores time-limited single-use reset token hashes for customer accounts.

### Catalogue & Inventory
- **`categories`**: `id`, unique `slug`, `name`, `department` (`furniture` | `electronics`), `description`, `image_url`, `is_visible`, `sort_order`.
- **`products`**: `id`, unique `slug`, `name`, `brand`, `category_id` (FK -> `categories.id` ON DELETE RESTRICT), `room`, `price` (`CHECK price > 0`), `old_price`, flags (`is_promotional`, `is_featured`, `is_new_arrival`, `is_available`, `is_archived`), `stock_qty`, `short_description`, `description`, `features_json`, `sort_order`.
- **`product_images`**: `id`, `product_id` (FK -> `products.id` ON DELETE CASCADE), `image_url`, `alt_text`, `is_primary`, `sort_order`.
- **`product_specifications`**: `id`, `product_id` (FK -> `products.id` ON DELETE CASCADE), `spec_key`, `spec_value`, `sort_order`.

### Customer Activity & Inquiries
- **`cart_items`**: `user_id` + `product_id` unique composite key, `quantity` (`1..99`).
- **`wishlists`**: `user_id` + `product_id` unique composite key.
- **`inquiries`**: `reference_code` (unique), optional `user_id`, `type` (`purchase_request` | `product_inquiry` | `general_contact`), contact & delivery fields, `status` (`new` | `contacted` | `in_progress` | `completed` | `cancelled`), `internal_notes`, `total_estimated`.
- **`inquiry_items`**: Line items linked to `inquiry_id` (ON DELETE CASCADE) and `product_id` (ON DELETE SET NULL), preserving snapshot `product_name`, `unit_price`, `quantity`, `subtotal`.
- **`newsletter_subscribers`**: Unique `email` and `status`.

### CMS, Theme & Auditing
- **`website_settings`**: Key-value JSON store for `general`, `announcement`, `about`, `newsletter`, and `policies`.
- **`theme_configurations`**: Stores `default`, `published`, and `draft` validated theme JSON configurations with `updated_by` and `published_at`.
- **`homepage_sections`**: Ordered storefront blocks (`hero`, `categories`, `rooms`, `featured_products`, `promo_banner`, `new_arrivals`, `about_intro`, `benefits`, `newsletter`) with enable toggle and JSON config.
- **`navigation_items`**: Header and footer link rows (`header`, `footer_shop`, `footer_support`, `footer_company`).
- **`media_assets`**: Metadata for uploaded files in `/uploads`.
- **`audit_logs`**: Tracks administrative logins, product/category edits, theme publishes, inquiry updates, and settings/staff changes.

## Migrations & Seeding

- Run migrations: `npm run migrate`
- Seed initial catalogue & defaults (idempotent): `npm run seed`
- Bootstrap initial Super Administrator from `.env`: `npm run init-admin`
