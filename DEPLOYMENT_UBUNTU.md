# Ubuntu Server Deployment Guide

This guide deploys the ERP on Ubuntu 22.04 or 24.04 using Docker Engine and the Docker Compose plugin. The Docker install commands follow Docker's official Ubuntu and Compose plugin documentation:

- Docker Engine for Ubuntu: https://docs.docker.com/engine/install/ubuntu/
- Docker Compose plugin: https://docs.docker.com/compose/install/linux/

## 1. Server Requirements

Recommended minimum for a small pilot:

- 2 vCPU
- 4 GB RAM
- 40 GB SSD
- Ubuntu 22.04 LTS or 24.04 LTS
- Domain name pointing to the server

Open only public web ports:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

## 2. Install Docker

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
```

Optional non-root Docker access:

```bash
sudo usermod -aG docker $USER
newgrp docker
```

Verify:

```bash
docker --version
docker compose version
```

## 3. Prepare App Directory

```bash
sudo mkdir -p /opt/nepal-erp
sudo chown -R $USER:$USER /opt/nepal-erp
cd /opt/nepal-erp
```

Copy or clone this repository into `/opt/nepal-erp`.

```bash
git clone <your-repo-url> .
```

## 4. Configure Environment

```bash
cp .env.example .env
nano .env
```

Set strong production values:

```env
POSTGRES_DB="nepal_erp"
POSTGRES_USER="erp"
POSTGRES_PASSWORD="CHANGE_DB_PASSWORD"
DATABASE_URL="postgresql://erp:CHANGE_DB_PASSWORD@postgres:5432/nepal_erp?schema=public"
REDIS_URL="redis://redis:6379"
JWT_ACCESS_SECRET="use-a-long-random-secret"
JWT_REFRESH_SECRET="use-a-different-long-random-secret"
JWT_ACCESS_TTL="15m"
JWT_REFRESH_TTL="30d"
SUPERADMIN_EMAIL="admin@yourdomain.com"
SUPERADMIN_PASSWORD="change-this-before-first-login"
NEXT_PUBLIC_API_URL="https://api.yourdomain.com"
```

`POSTGRES_PASSWORD` and the password inside `DATABASE_URL` must match. If the database volume already exists, changing `POSTGRES_PASSWORD` will not change the existing database password.

Before running Prisma commands, confirm the API container can see `DATABASE_URL`:

```bash
docker compose run --rm api printenv DATABASE_URL
```

If this prints nothing, you are probably not running commands from `/opt/nepal-erp`, or `.env` does not contain `DATABASE_URL`.

If Prisma reports `P1000: Authentication failed`, compare the API password and Postgres password:

```bash
docker compose run --rm api printenv DATABASE_URL
docker compose exec postgres printenv POSTGRES_USER
docker compose exec postgres printenv POSTGRES_PASSWORD
docker compose exec postgres printenv POSTGRES_DB
```

For a fresh server, the simplest fix is to make `.env` consistent, then recreate the database volume:

```bash
docker compose down -v
docker compose up -d postgres redis
docker compose run --rm api pnpm prisma:push
docker compose run --rm api pnpm prisma:seed
docker compose up -d
```

`docker compose down -v` deletes database data. Do not use it if the server already has real business data.

For production, do not expose PostgreSQL or Redis publicly. Remove these port mappings unless you specifically need private administrative access:

```yaml
postgres:
  ports:
    - "5432:5432"
redis:
  ports:
    - "6379:6379"
```

## 5. Build and Start

```bash
docker compose build
docker compose up -d postgres redis
docker compose run --rm api pnpm prisma:generate
```

If Docker build fails with `ERR_PNPM_IGNORED_BUILDS`, pull the latest project files and rebuild without cache. The repository pins pnpm and approves the required Prisma/Nest build scripts in `package.json`.

```bash
git pull
docker compose build --no-cache
```

If Prisma reports `libssl.so.1.1: No such file or directory`, pull the latest project files and rebuild without cache. The API image installs OpenSSL and generates the Prisma client for Alpine Linux with OpenSSL 3.

For the current scaffold, if Prisma migration files have not been generated yet, initialize the database with:

```bash
docker compose run --rm api pnpm prisma:push
```

Once real migration files are committed, use production migrations instead:

```bash
docker compose run --rm api pnpm prisma:deploy
```

Seed initial data:

```bash
docker compose run --rm api pnpm prisma:seed
docker compose up -d
```

Check status:

```bash
docker compose ps
docker compose logs -f api
```

Smoke test the running API:

```bash
curl http://localhost:3001/api/health
```

Expected response:

```json
{"status":"ok","database":"ok","timestamp":"..."}
```

If `curl` returns `Recv failure: Connection reset by peer`, first confirm you are using `http://`, not `https://`, on port `3001`. The API container serves plain HTTP; HTTPS should terminate at Nginx.

Run these checks:

```bash
curl -v http://127.0.0.1:3001/api/health
docker compose exec api wget -qO- http://127.0.0.1:3001/api/health
docker compose logs --tail=100 api
```

If the inside-container `wget` works but host `curl` fails, the issue is Docker port publishing or host firewall. If both fail while the logs say Nest started, rebuild the API container from the latest files:

```bash
docker compose build --no-cache api
docker compose up -d api
```

Default ports before Nginx:

- Web admin: `http://SERVER_IP:3000`
- API: `http://SERVER_IP:3001/api`

## 6. First Login

After the API and web admin are running, open:

```text
http://SERVER_IP:3000
```

The web admin login calls the API at the same host on port `3001` when `NEXT_PUBLIC_API_URL` is not baked into the frontend build.

Seeded local credentials:

```text
Email: superadmin@local.erp
Password: ChangeMe123!
```

If you changed `SUPERADMIN_EMAIL` or `SUPERADMIN_PASSWORD` before running `pnpm prisma:seed`, use those values instead.

If login says `Invalid credentials`, reset the superadmin password from the current `.env` values:

```bash
docker compose run --rm api pnpm user:reset-superadmin
```

Then log in with:

```text
Email: value of SUPERADMIN_EMAIL
Password: value of SUPERADMIN_PASSWORD
```

After frontend or API code changes, rebuild both services:

```bash
docker compose build api web-admin
docker compose up -d api web-admin
```

If the browser console shows React error `#418` or API calls return `401 Unauthorized` after a rebuild, clear the old browser session and hard-refresh:

```text
Developer tools -> Application -> Local storage -> clear nepal-erp-session
```

Then reload the page and sign in again.

The Developer Panel includes live controls for:

- creating a new company with first admin user
- selecting a company/tenant
- activating or deactivating a company
- assigning or renewing a license plan
- enabling or disabling modules and industry add-ons
- creating and reviewing chart-of-account ledgers
- creating and reviewing VAT/PAN customer and vendor records
- posting one-line sales and purchase invoices into accounting journals
- updating stock automatically from posted sales and purchase invoices
- blocking sales invoices that would make warehouse stock negative
- posting customer receipts and vendor payments into accounting journals
- posting manual journal vouchers into accounting journals
- reviewing the journal voucher register
- reviewing Cash/Bank Book movement and running balance
- reviewing posted sales/purchase invoices and trial balance reports
- reviewing Profit & Loss and Balance Sheet summaries
- reviewing account-level general ledger drill-down
- reviewing sales and purchase VAT book summaries
- reviewing recent audit activity for tenant operations
- creating tenant users and assigning roles
- creating custom roles with selected permissions
- activating/deactivating users and resetting passwords
- creating company branches within license limits
- creating fiscal years and setting the default posting year
- cancelling sales and purchase invoices with reversal journals
- creating and reviewing inventory items and warehouses
- posting stock adjustments and reviewing stock ledger balances
- transferring stock between warehouses
- filtering stock ledger by item and warehouse
- reviewing running stock balance in the stock ledger
- reviewing stock valuation by item purchase rate
- reviewing warehouse-wise stock balances
- provisioning new companies with starter fiscal year, ledgers, parties, warehouse, and demo item
- viewing branch, user, POS terminal, VAT/PAN, and calendar status

When a company is created from the panel, the API creates a head-office branch, enables default modules, assigns an Admin role to the first user, and assigns the Starter license if the seed data exists.

## 7. Nginx Reverse Proxy

Install Nginx and Certbot:

```bash
sudo apt-get install -y nginx certbot python3-certbot-nginx
```

Create `/etc/nginx/sites-available/nepal-erp`:

```nginx
server {
    listen 80;
    server_name erp.yourdomain.com;

    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name api.yourdomain.com;

    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable it:

```bash
sudo ln -s /etc/nginx/sites-available/nepal-erp /etc/nginx/sites-enabled/nepal-erp
sudo nginx -t
sudo systemctl reload nginx
```

Issue SSL:

```bash
sudo certbot --nginx -d erp.yourdomain.com -d api.yourdomain.com
```

## 8. Update Deployment

```bash
cd /opt/nepal-erp
git pull
docker compose build api web-admin
docker compose run --rm api pnpm prisma:deploy
docker compose up -d
docker compose logs -f api
```

If migrations are not committed yet, use `pnpm prisma:push` instead of `pnpm prisma:deploy`.

## 9. Backup and Restore

Create backup directory:

```bash
sudo mkdir -p /opt/backups/nepal-erp
sudo chown -R $USER:$USER /opt/backups/nepal-erp
```

Backup PostgreSQL:

```bash
docker compose exec -T postgres pg_dump -U erp -d nepal_erp > /opt/backups/nepal-erp/nepal_erp_$(date +%F_%H-%M).sql
```

Restore PostgreSQL:

```bash
docker compose exec -T postgres psql -U erp -d nepal_erp < /opt/backups/nepal-erp/YOUR_BACKUP.sql
```

Schedule daily backup:

```bash
crontab -e
```

Add:

```cron
0 2 * * * cd /opt/nepal-erp && docker compose exec -T postgres pg_dump -U erp -d nepal_erp > /opt/backups/nepal-erp/nepal_erp_$(date +\%F_\%H-\%M).sql
```

## 10. Production Checklist

- Use long random JWT secrets.
- Change the default superadmin password.
- Keep PostgreSQL and Redis private.
- Enable HTTPS before real users log in.
- Run database backup restore tests.
- Commit Prisma migrations before production releases.
- Monitor `docker compose logs`.
- Keep Ubuntu packages and Docker updated.
