# Nepal Accounting ERP Core System

Foundation for a Nepal-focused modular, multi-tenant ERP platform. The first implementation uses a modular monolith with NestJS, Prisma/PostgreSQL, Redis/BullMQ, Next.js, and a Tauri POS shell prepared for offline SQLite sync.

## Apps

- `apps/api` - NestJS API with auth, tenancy, RBAC, licensing, module control, accounting, inventory, POS sync, audit logging, and Nepali calendar utilities.
- `apps/web-admin` - Next.js admin shell with developer panel, tenant/module controls, accounting shortcuts, and shared date helpers.
- `apps/desktop-pos` - Tauri + React POS skeleton with SQLite-oriented domain folders and sync queue abstractions.

## Quick Start

```bash
cp .env.example .env
corepack enable
pnpm install
docker compose up -d postgres redis
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Docker-only:

```bash
cp .env.example .env
docker compose up --build
```

Ubuntu server deployment:

See [DEPLOYMENT_UBUNTU.md](./DEPLOYMENT_UBUNTU.md) for production deployment, Nginx, SSL, migrations, backup, and update steps.

## Design Rules Captured

- All business tables include `tenantId`.
- Dates are stored as Gregorian A.D. `DateTime`; B.S. display values and fiscal-year links are stored where required.
- Access checks combine tenant context, active license, enabled module, role, and permission.
- Sales and purchase invoices post double-entry journal entries.
- Audit logging is centralized through `AuditLogService`.
- POS has an offline-first local data/sync structure ready for SQLite and later conflict handling.

## Default Seed

- Superadmin user: `superadmin@local.erp`
- Password: value of `SUPERADMIN_PASSWORD` or `ChangeMe123!`
- Demo tenant: `Demo Trading Pvt. Ltd.`
