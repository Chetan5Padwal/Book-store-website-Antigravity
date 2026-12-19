# Docker & AWS EC2 Senior DevOps Deployment, Security & Rollback Runbook

This runbook documents the verified repository architecture, hardened Docker containerization, security/privacy controls, multi-tenant isolation, AWS S3 IAM readiness, and safe zero-downtime deployment & rollback procedures for **Chetan Stationers** (`chetanstationers.in`) and any white-labeled client deployments hosted on the single AWS EC2 Ubuntu server (`3.111.135.117`, Mumbai `ap-south-1`).

> **Deployment Target:** **Docker Compose directly on a single AWS EC2 Ubuntu host** behind shared Caddy reverse proxy (`medical_store_caddy`) and shared PostgreSQL 16 (`shared_postgres`). *(This guide intentionally does NOT mix Amazon ECS task definitions with single-host EC2 Docker Compose.)*

---

## 1. Pre-Deployment Inspection Summary (Verified from Codebase)

| Component | Verified Technology & Version | Build / Start Command | Internal Port | Public Exposure |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | React 18.3 + Vite 5.1 + Tailwind 3.4 (`frontend/package.json`) | `npm run build` → outputs `frontend/dist/` | `80` (Nginx 1.27 Alpine) | **None** (proxied via Caddy `443`) |
| **Backend** | FastAPI + Uvicorn + SQLAlchemy 2 + Pydantic v2 (`backend/requirements.txt`) | `uvicorn backend.app.main:app --host 0.0.0.0 --port 8000` | `8000` (Python 3.12 Slim, non-root `appuser`) | **None** (proxied via Caddy `/api/*`, `/uploads/*`) |
| **Database** | PostgreSQL 16 (`shared_postgres`, driver `psycopg2-binary`) | Managed container on private `web_proxy` network | `5432` | **None** (internal network only) |
| **Reverse Proxy** | Caddy 2.8 Alpine (`medical_store_caddy`) | Automatic Let's Encrypt TLS + HTTP→HTTPS redirect | `80`, `443` | **Only ports 80 & 443 open publicly** |
| **API Wiring** | Frontend Axios (`VITE_API_URL=/api`) → same-origin `/api/*` → Caddy → `chetanstationers_backend:8000` | Verified in `frontend/src/services/api.js` | N/A | Same-origin HTTPS |

---

## 2. Security & Privacy Hardening Applied to Application Code

1. **Private Reports Isolated from Public `/uploads`:**
   - Daily Orders Excel registers (`chetan_stationers_daily_orders.xlsx`) are written strictly to `PRIVATE_DATA_DIR` (`/app/private_reports`, backed by dedicated Docker volume `chetan_private_reports`) and are **never** served over public `/uploads`. Startup automatically removes any legacy Excel file from `/app/uploads`.
2. **Order PII Privacy & Authorization (`GET /api/orders/{order_id}`):**
   - Orders belonging to registered accounts (`order.user_id is not None`) strictly require a valid Bearer JWT and verify `current_user.id == order.user_id` or `current_user.role in ("admin", "delivery")`. Unauthenticated callers receive `401 Unauthorized`; other customers receive `403 Forbidden`.
3. **Upload XSS & Disk-Exhaustion Protection (`POST /api/admin/upload-image`):**
   - Restricted strictly to raster images (`.jpg`, `.jpeg`, `.png`, `.webp`); `.svg` is blocked to prevent stored XSS, and file size is capped at **5 MB**.
4. **Fail-Fast Production `SECRET_KEY` Enforcement:**
   - In `ENVIRONMENT=production`, FastAPI refuses to boot if `SECRET_KEY` is shorter than 32 characters or still matches an example placeholder.
5. **Server-Locked Doorstep Normal UPI QR (₹0 Fee):**
   - `STORE_UPI_ID` never leaves the backend (omitted from `/api/contact/info`, never sent in JSON/DOM/localStorage). Delivery partners only receive a server-rendered PNG for the exact dynamic order amount and cannot view or edit the shop UPI ID.
6. **DB-Aware Health Check (`/api/health`) & Resilient Connection Pool:**
   - `GET /api/health` executes `SELECT 1` against PostgreSQL and returns `503` if the DB is unreachable. SQLAlchemy enables `pool_pre_ping=True` and `pool_recycle=300` for PostgreSQL.
7. **Auth Normalization:**
   - Registration and login normalize emails to lowercase, enforce a minimum 6-character password, and disallow role self-escalation.

---

## 3. Explanation of Container & Proxy Configuration

### `Dockerfile.backend`
- **`FROM python:3.12-slim`**: Small, maintained official Python base image.
- **`PYTHONDONTWRITEBYTECODE=1` / `PYTHONUNBUFFERED=1`**: Keeps image/runtime clean and streams logs straight to `docker logs`.
- **Layer caching**: Copies `backend/requirements.txt` and runs `pip install` *before* `COPY backend/ ./backend/` so code edits reuse the cached dependency layer.
- **Non-root user (`appuser`, UID `10001`)**: Runs Uvicorn without root privileges; only `/app/uploads` and `/app/private_reports` are owned/writable by `appuser`.
- **`HEALTHCHECK`**: Calls `http://127.0.0.1:8000/api/health` every 30s using Python stdlib (no extra `curl` binary needed).

### `Dockerfile.frontend` & `nginx.spa.conf`
- **Multi-stage build**: `node:22-alpine` compiles React/Vite into `/app/dist`; `nginx:1.27-alpine` serves only static files (no Node.js, source code, or `node_modules` in the final image).
- **`nginx.spa.conf`**: Hides Nginx version (`server_tokens off`), enables gzip, caches content-hashed `/assets/` for 1 year (`immutable`), disables caching on `index.html`, exposes `/healthz` for Docker health checks, and routes React Router paths via `try_files $uri $uri/ /index.html`.

### `docker-compose.prod.yml`
- **No `ports:` published**: Services communicate strictly over external private Docker network `web_proxy`.
- **`security_opt: ["no-new-privileges:true"]`**: Prevents privilege escalation inside containers.
- **Log rotation (`json-file`, `10m × 3`)**: Prevents container logs from filling the EC2 root volume.
- **Named volumes**: `chetan_uploads` (product images) and `chetan_private_reports` (private daily Excel registers) persist across container rebuilds.

### `deploy/Caddyfile.example`
- Automatically provisions & renews Let's Encrypt TLS certificates and redirects HTTP→HTTPS and `www`→apex.
- Sends security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, strips `Server`).
- HSTS (`Strict-Transport-Security`) is intentionally commented out until HTTPS is verified across all covered subdomains.

---

## 4. Persistence, Backups, Tenant Isolation & AWS S3 Readiness

### PostgreSQL Persistence & Daily Backup
- Each client site MUST have its own isolated PostgreSQL **user** (`usr_<client>`) and **database** (`db_<client>`) inside `shared_postgres` (or Amazon RDS PostgreSQL with `sslmode=require`). Domain routing in Caddy alone is **never** data isolation.
- Recommended nightly EC2 cron backup (02:00 IST):
  ```bash
  sudo docker exec shared_postgres pg_dump -U usr_chetanstationers db_chetanstationers | gzip > /var/backups/chetan_$(date +%F).sql.gz
  ```

### AWS S3 Private Bucket Readiness (When Migrating Off Local Docker Volumes)
- Never store static `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` inside `.env.prod` or Docker images.
- Attach an **IAM Instance Profile Role** directly to your EC2 instance with least-privilege permissions scoped strictly to the tenant's prefix inside a private S3 bucket (Block Public Access = ON, SSE-S3 or KMS encryption enabled, accessed via short-lived presigned URLs or CloudFront OAC):
  ```json
  {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "TenantScopedObjectAccess",
        "Effect": "Allow",
        "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
        "Resource": "arn:aws:s3:::chetan-stationers-private-uploads/chetanstationers/*"
      }
    ]
  }
  ```

### AWS Security Group (Firewall) Baseline
- **Inbound:** Allow ONLY `80/tcp` (HTTP redirect), `443/tcp` (HTTPS), and `22/tcp` (SSH restricted to your IP or EC2 Instance Connect range).
- **Never open** `5432` (PostgreSQL), `8000` (FastAPI), or `2019` (Caddy admin API) publicly.

---

## 5. Safe Deployment, Verification & Rollback Procedure (EC2)

> **Production Safety Rule:** Never overwrite live `.env.prod`, `docker-compose.yml`, or delete Docker volumes without taking a DB backup and confirming impact. Updating `/opt/chetanstationers` only restarts `chetanstationers_backend` and `chetanstationers_frontend` (~5 seconds brief reconnect for that single site) and **does not interrupt any other client website** on EC2.

### A. Pre-Deploy Backup & Image Tag (for Instant Rollback)
```bash
cd /opt/chetanstationers
sudo docker tag chetanstationers-chetanstationers_backend:latest chetanstationers-backend:rollback-$(date +%Y%m%d%H%M)
sudo docker tag chetanstationers-chetanstationers_frontend:latest chetanstationers-frontend:rollback-$(date +%Y%m%d%H%M)
```

### B. Pull Verified Code & Build Safely
```bash
cd /opt/chetanstationers
sudo git fetch origin main
sudo git checkout origin/main -- backend/ frontend/ Dockerfile.backend Dockerfile.frontend nginx.spa.conf .dockerignore
sudo chmod 600 .env.prod
sudo docker compose up -d --build
```
*(Note: If switching to the new non-root `Dockerfile.backend` on an existing `chetan_uploads` volume, ensure volume ownership matches UID `10001` once: `sudo docker compose exec -u root chetanstationers_backend chown -R 10001:10001 /app/uploads /app/private_reports`.)*

### C. Post-Deploy Verification Checklist
```bash
# 1. Confirm both containers are Up & Healthy (and other sites untouched)
sudo docker ps

# 2. Check backend health (must report database: connected)
curl -fsS https://chetanstationers.in/api/health

# 3. Verify Razorpay config is live and secrets are NOT leaked
curl -fsS https://chetanstationers.in/api/payments/config

# 4. Verify Store UPI ID is NOT exposed publicly
curl -fsS https://chetanstationers.in/api/contact/info | grep -i upi && echo "LEAK!" || echo "OK: UPI hidden"

# 5. Verify daily Excel register is NOT publicly reachable over /uploads
curl -s -o /dev/null -w "%{http_code}\n" https://chetanstationers.in/uploads/chetan_stationers_daily_orders.xlsx
# Expected: 404

# 6. Inspect container logs for any startup errors
sudo docker logs --tail=50 chetanstationers_backend
sudo docker logs --tail=30 chetanstationers_frontend
```

### D. Instant Rollback Procedure
If a deployment ever fails health checks:
```bash
cd /opt/chetanstationers
sudo docker tag chetanstationers-backend:rollback-<TIMESTAMP> chetanstationers-chetanstationers_backend:latest
sudo docker tag chetanstationers-frontend:rollback-<TIMESTAMP> chetanstationers-chetanstationers_frontend:latest
sudo docker compose up -d --no-build
```

### E. Quick Troubleshooting
- **`{"detail":"Not Found"}` on homepage after backend rebuild:** Verify `/api/internal/caddy-gate` exists in `backend/app/main.py` and reload Caddy cleanly without downtime:
  `sudo docker exec medical_store_caddy caddy reload --config /etc/caddy/Caddyfile`
- **Container exits immediately with `Refusing to start in production with a weak or default SECRET_KEY`:** Generate a strong secret (`openssl rand -hex 32`), put it in `.env.prod`, and run `sudo docker compose up -d chetanstationers_backend`.
- **Upload permission denied after switching to non-root `appuser`:** Run `sudo docker compose exec -u root chetanstationers_backend chown -R 10001:10001 /app/uploads /app/private_reports`.
