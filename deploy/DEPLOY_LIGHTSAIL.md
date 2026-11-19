# Deploying Chetan Stationers on AWS Lightsail (Mumbai) + Low-Cost Domain

## Step 1: Buy a Low-Cost Domain (₹500–₹700 / year)

### Best Affordable Domain Name Ideas for Chetan Stationers
Pick a short, memorable **`.in`** domain (cheapest annual renewal in India & best for local Talegaon/Maharashtra Google searches):
- `chetanstationers.in` *(Best choice — clean, trusted, Indian TLD)*
- `chetanbooks.in` *(Shorter to type & remember)*
- `chetanstationerstalegaon.in` *(Great for local Google search in Talegaon)*

### Lowest-Price Registrars (Check **Renewal Price**, Not Just Year 1!)
| Registrar | `.in` Approx. Cost / Year | `.com` Approx. Cost / Year | Notes |
| :--- | :--- | :--- | :--- |
| **Cloudflare Registrar** | — *(doesn't sell `.in`)* | **~₹900 / yr** (at-cost, zero markup) | Cheapest honest `.com` renewal |
| **Porkbun / Spaceship** | **~₹550 – ₹650 / yr** | **~₹900 – ₹950 / yr** | Low renewal + free WHOIS privacy |
| **Hostinger / BigRock / GoDaddy India** | **~₹500 – ₹750 / yr** | **~₹900 – ₹1,400 / yr** | Easy UPI payment in ₹ *(watch Year 2 renewal price!)* |

> **Tip:** Avoid `.store` / `.shop` / `.online` promo traps — they look like ₹99 in Year 1 but jump to **₹2,500–₹4,000/year** on renewal. Stick to **`.in`** or **`.com`**.

---

## Step 2: Create AWS Lightsail Server in Mumbai (\$5 / month)

1. Sign in to **AWS Lightsail**: https://lightsail.aws.amazon.com
2. Click **Create instance**:
   - **Instance location:** **Mumbai (`ap-south-1`)** *(fastest latency for Talegaon & Pune)*
   - **Platform:** **Linux/Unix**
   - **Blueprint:** **OS Only → Ubuntu 24.04 LTS**
   - **Instance plan:** **\$5 / month** (1 GB RAM, 2 vCPUs, 40 GB SSD, 2 TB transfer — first 90 days are often free on new AWS accounts!)
   - **Instance name:** `chetan-stationers-mumbai`
3. Click **Create instance** and wait ~1 minute.
4. Go to **Networking** tab of your instance:
   - Click **Attach static IP** (FREE while attached to your instance!) — note down this IP (e.g., `13.234.xx.xx`).
   - Under **IPv4 Firewall**, add a rule for **HTTPS (TCP Port 443)** alongside HTTP (80) and SSH (22).

---

## Step 3: Point Your Domain DNS to Your Lightsail Static IP

In your domain registrar's **DNS Management** panel, add these two **A records**:

| Type | Host / Name | Value | TTL |
| :--- | :--- | :--- | :--- |
| `A` | `@` | `<Your Lightsail Static IP>` | Auto / 300 |
| `A` | `www` | `<Your Lightsail Static IP>` | Auto / 300 |

*(DNS usually activates within 5–15 minutes.)*

---

## Step 4: Upload Code & Run One-Command Setup on Lightsail

1. In AWS Lightsail, click **"Connect using SSH"** (opens browser terminal directly — no SSH tool needed!).
2. Clone your GitHub repo (or upload your project folder) to `/var/www/chetan-stationers`:
   ```bash
   sudo mkdir -p /var/www/chetan-stationers
   sudo chown -R ubuntu:ubuntu /var/www/chetan-stationers
   git clone <YOUR_GITHUB_REPO_URL> /var/www/chetan-stationers
   ```
3. Run the automated setup script (replace with your real domain & email):
   ```bash
   cd /var/www/chetan-stationers
   sudo bash deploy/setup_vps.sh chetanstationers.in chetanstationers.talegaon@gmail.com
   ```
   This automatically installs Python, Node.js, Nginx, builds your React site, starts FastAPI via `systemd`, enables the firewall, schedules daily SQLite backups, and installs your free Let's Encrypt HTTPS padlock!

---

## Step 5: Add Your Live Razorpay Keys, GSTIN & Private Admin Password

1. Edit `/var/www/chetan-stationers/.env`:
   ```bash
   nano /var/www/chetan-stationers/.env
   ```
   Fill in:
   - `RAZORPAY_KEY_ID="rzp_live_..."`
   - `RAZORPAY_KEY_SECRET="..."`
   - `RAZORPAY_WEBHOOK_SECRET="..."`
   - `STORE_GSTIN="27XXXXXXXXXXXXX"`
   - Save (`Ctrl + O`, `Enter`, `Ctrl + X`).
2. Restart the backend to load the new keys:
   ```bash
   sudo systemctl restart chetan-backend
   ```
3. Create your private Admin account (and remove default `admin123`):
   ```bash
   cd /var/www/chetan-stationers
   ./.venv/bin/python create_admin.py
   ```
4. In **Razorpay Dashboard → Settings → Webhooks**, add:
   - **URL:** `https://chetanstationers.in/api/payments/webhook`
   - **Secret:** Same as `RAZORPAY_WEBHOOK_SECRET`
   - **Events:** `payment.captured`, `order.paid`, `payment.failed`
5. Log in to `https://chetanstationers.in/admin` → **Bulk CSV / Excel Import** → upload `chetan_stationers_bulk_catalogue_std1_to_12.xlsx`!

---

## Useful Maintenance Commands on VPS
- **Check backend status:** `sudo systemctl status chetan-backend`
- **View backend logs:** `sudo journalctl -u chetan-backend -f`
- **Update code after `git pull`:**
  ```bash
  cd /var/www/chetan-stationers
  git pull
  cd frontend && npm install && npm run build
  sudo systemctl restart chetan-backend
  ```
- **Check automatic daily backups:** `ls -lh /home/ubuntu/backups`
