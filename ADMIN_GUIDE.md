# Store Owner & Administrator Guide

This guide explains how to manage every aspect of **Furniture Roomstore** using the Admin Dashboard—no coding required.

## 1. Signing In to the Admin Dashboard
1. Open `/pages/admin-login.html`.
2. Enter your Administrator email and password.
3. Only authorized `Super Administrator` and `Staff Administrator` accounts can access `/pages/admin.html`.

## 2. Managing Products
1. Click **Products** in the left sidebar.
2. **Add a Product**: Click **Add Product**, fill in Name, Category, Room, Price (ETB), Stock Quantity, Description, Features (one per line), and Specifications (`Key: Value` per line).
3. **Upload Images**: Click **Upload Images to Gallery** inside the product form (supports JPEG, PNG, WebP, GIF up to 5 MB) or paste existing image URLs (one per line; the first line is the primary photo).
4. **Update Prices & Availability**: Click **Edit** on any product, update the Price or Stock Quantity, or uncheck **Available**. To mark an active promotion, check **Active Promotion** and enter an **Old Price** higher than the current price.
5. **Archive or Delete**: Click **Archive** to hide a product without losing inquiry history, or **Delete** to remove it permanently.

## 3. Managing Categories
1. Click **Categories**.
2. Click **Add Category** or **Edit** to rename, change department (`Furniture` or `Electronics`), upload a category photo, or toggle storefront visibility.
3. Use **↑** and **↓** arrows to reorder categories.
4. When deleting a category that still has products, you will be prompted to reassign those products to another category first.

## 4. Editing Homepage & Website Content
1. Click **Homepage & Content**.
2. **Announcement Bar**: Toggle visibility, edit the banner message, and set an optional link.
3. **Homepage Sections**: Enable/disable any section (Hero, Categories, Rooms, Featured Products, Promo Banner, New Arrivals, About Intro, Services, Newsletter), reorder them with **Move Up / Move Down**, and edit titles, descriptions, images, and buttons. Click **Save All Homepage Sections**.
4. **About Page & Policies**: Update the About story, mission, vision, images, newsletter copy, and policy notices.

## 5. Customizing Colors, Fonts & Layout (Theme Customizer)
1. Click **Theme Customizer**.
2. Use the **Colors**, **Typography**, and **Layout** tabs to adjust:
   - Header, footer, background, card, border, text, announcement bar, and primary/secondary button colors.
   - Heading and body font families, base font size, weights, and line height.
   - Header style/height, logo size, navigation style, button/card corner radius, card shadows, container width, section spacing, product grid columns, and footer layout.
3. Watch your changes update live in the **Live Storefront Preview** panel on the right (toggle between Desktop and Mobile views).
4. Click **Save Draft** to store work in progress without affecting visitors.
5. Click **Publish Theme** (and confirm) to apply changes to the live website for all customers.
6. Click **Discard Draft** to revert unsaved edits, or **Restore Default** to reset to the original Furniture Roomstore theme.

## 6. Customizing Header & Footer Links
1. Click **Navigation & Footer**.
2. Edit labels, destinations (e.g. `/pages/shop.html`), sort order, and visibility checkboxes, or click **Add Link**.
3. Click **Save Navigation**.

## 7. Managing Inquiries & Purchase Requests
1. Click **Inquiries & Requests**.
2. Filter by status (`New`, `Contacted`, `In Progress`, `Completed`, `Cancelled`) or type (`Purchase Requests`, `Product Inquiries`, `General Contact`).
3. Click **Inspect** to view customer contact info, delivery address, requested items, and estimated total, update the status, and record internal staff notes.

## 8. Managing Administrators & Website Settings (Super Administrator Only)
- **Website Settings**: Update business name, tagline, logo, favicon, email, phone, WhatsApp, showroom address, business hours, social links, SEO defaults, or toggle **Maintenance Mode**.
- **Staff & Roles**: Add `Staff Administrator` or `Super Administrator` accounts, change roles, or suspend accounts.
