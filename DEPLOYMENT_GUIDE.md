# Deployment Guide

## 1. Prerequisites
- **Node.js**: Version 22.0.0 or higher (uses built-in `node:sqlite`).
- **Reverse Proxy**: Nginx, Caddy, or a managed Node host providing TLS/HTTPS termination.
- **Persistent Disk**: Required for `data/roomstore.db` (SQLite) and `uploads/` (uploaded product & CMS images).

## 2. Production Setup Steps
1. Clone or upload the repository to your production server.
2. Install production dependencies:
   ```bash
   npm ci --omit=dev
   ```
3. Configure `.env` from `.env.example` (never commit `.env` to Git):
   - Set `NODE_ENV=production`
   - Set `PORT=3000` and `HOST=127.0.0.1` (behind reverse proxy) or `0.0.0.0` (if containerised)
   - Set `SITE_URL=https://yourdomain.com`
   - Generate a 64+ character random `SESSION_SECRET`
   - Set `COOKIE_SECURE=true` and `TRUST_PROXY=true` (when behind HTTPS reverse proxy)
   - Set strong `ADMIN_INITIAL_EMAIL` and `ADMIN_INITIAL_PASSWORD`
4. Run migrations, seed, and create the initial Super Administrator:
   ```bash
   npm run setup
   ```
5. Start the server using a process manager (e.g., `pm2` with [`ecosystem.config.cjs`](ecosystem.config.cjs) or `systemd`):
   ```bash
   pm2 start ecosystem.config.cjs
   ```

### Alternative: Docker Deployment
A production [`Dockerfile`](Dockerfile) and [`.dockerignore`](.dockerignore) are included. Mount persistent volumes for `/app/data` and `/app/uploads`, pass production `.env` variables, and run `node server/db/init-admin.js` once inside the container to bootstrap your initial Super Administrator.

## 3. Nginx Reverse Proxy & HTTPS Example
```nginx
server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 4. Health Check, Logs & Backups
- **Health Check Endpoint**: `GET /api/health` returns `200 {"status":"ok","timestamp":"..."}`.
- **Logs**: Written to `logs/error.log` and `logs/access.log`. Rotate logs with `logrotate` or `pm2-logrotate`.
- **Backups**: Schedule daily backups of both `./data/roomstore.db` (using SQLite online backup or consistent snapshot) and `./uploads/`. Test restoration periodically.
