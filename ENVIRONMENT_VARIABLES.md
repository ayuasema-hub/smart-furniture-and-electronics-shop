# Environment Variables Reference

Configure these values in `.env` (copied from `.env.example`). Never commit `.env` to version control.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `development` | Set to `production` in live deployments. Disables dev-only behaviors (such as returning password reset tokens in API responses). |
| `PORT` | No | `3000` | HTTP port the Express server listens on. |
| `HOST` | No | `127.0.0.1` | Bind address (`127.0.0.1` behind Nginx/Caddy, `0.0.0.0` in Docker). |
| `SITE_URL` | Yes | `http://localhost:3000` | Public canonical origin used in `/sitemap.xml` and `/robots.txt`. |
| `DATABASE_PATH` | No | `./data/roomstore.db` | Path to the SQLite database file. |
| `SESSION_SECRET` | Yes | *(insecure dev default)* | High-entropy secret string (64+ hex characters) for production deployments. |
| `SESSION_TTL_HOURS` | No | `24` | Session cookie lifetime in hours (`1` to `720`). |
| `COOKIE_SECURE` | Yes (prod) | `false` | Set to `true` when serving over HTTPS so session cookies are transmitted only over TLS. |
| `TRUST_PROXY` | Yes (proxy) | `false` | Set to `true` behind Nginx/Caddy/load balancer so `req.ip` and rate limiting use `X-Forwarded-For`. |
| `ADMIN_INITIAL_NAME` | Bootstrap | `Store Owner` | Display name for the initial Super Administrator created by `npm run init-admin`. |
| `ADMIN_INITIAL_EMAIL` | Bootstrap | `admin@furnitureroomstore.local` | Login email for the initial Super Administrator. |
| `ADMIN_INITIAL_PASSWORD` | Bootstrap | `ChangeMeNow!2026` | Initial Super Administrator password (minimum 8 chars; use a strong unique password in production). |
| `UPLOAD_DIR` | No | `./uploads` | Directory where validated uploaded images are stored. |
| `MAX_UPLOAD_MB` | No | `5` | Maximum upload file size per image in megabytes (`1` to `20`). |
