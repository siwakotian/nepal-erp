import { PrismaClient, AccountType, CalendarPreference, ModuleCategory } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const permissions = [
  'tenants.read',
  'tenants.create',
  'tenants.update',
  'branches.create',
  'fiscal-years.manage',
  'modules.read',
  'modules.manage',
  'licensing.read',
  'licensing.manage',
  'users.read',
  'users.create',
  'roles.read',
  'roles.create',
  'accounting.accounts.create',
  'accounting.parties.create',
  'accounting.journals.create',
  'accounting.sales.create',
  'accounting.purchases.create',
  'accounting.receipts.create',
  'accounting.payments.create',
  'accounting.reports.read',
  'inventory.items.create',
  'inventory.warehouses.create',
  'inventory.stock.adjust',
  'inventory.reports.read',
  'pos.sync',
];

const modules = [
  ['accounting', 'Financial Accounting', ModuleCategory.CORE, true],
  ['inventory', 'Inventory & Warehouse', ModuleCategory.CORE, true],
  ['pos', 'POS', ModuleCategory.CORE, true],
  ['hrms', 'HRMS', ModuleCategory.CORE, false],
  ['payroll', 'Payroll', ModuleCategory.CORE, false],
  ['crm', 'CRM', ModuleCategory.CORE, false],
  ['reports', 'MIS Reporting', ModuleCategory.CORE, true],
  ['school', 'School Management System', ModuleCategory.INDUSTRY, false],
  ['hospital', 'Hospital & Pharmacy', ModuleCategory.INDUSTRY, false],
  ['restaurant', 'Restaurant & Hospitality', ModuleCategory.INDUSTRY, false],
  ['retail', 'Retail & Supermarket', ModuleCategory.INDUSTRY, false],
  ['construction', 'Civil Engineering Project Management', ModuleCategory.INDUSTRY, false],
  ['legal', 'Lawyer Firm Management', ModuleCategory.INDUSTRY, false],
] as const;

async function main() {
  for (const key of permissions) {
    await prisma.permission.upsert({
      where: { key },
      update: {},
      create: { key, description: key.replaceAll('.', ' ') },
    });
  }

  for (const [key, name, category, defaultEnabled] of modules) {
    await prisma.module.upsert({
      where: { key },
      update: { name, category, defaultEnabled },
      create: { key, name, category, defaultEnabled },
    });
  }

  const plan = await prisma.licensePlan.upsert({
    where: { name: 'Starter Nepal ERP' },
    update: {},
    create: {
      name: 'Starter Nepal ERP',
      userLimit: 10,
      branchLimit: 2,
      posTerminalLimit: 2,
      backupAllowed: true,
      apiAccessAllowed: false,
      gracePeriodDays: 7,
    },
  });

  const superadmin = await prisma.user.upsert({
    where: { email: process.env.SUPERADMIN_EMAIL ?? 'superadmin@local.erp' },
    update: {
      isSuperadmin: true,
      active: true,
      passwordHash: await bcrypt.hash(process.env.SUPERADMIN_PASSWORD ?? 'ChangeMe123!', 10),
    },
    create: {
      email: process.env.SUPERADMIN_EMAIL ?? 'superadmin@local.erp',
      fullName: 'Platform Superadmin',
      passwordHash: await bcrypt.hash(process.env.SUPERADMIN_PASSWORD ?? 'ChangeMe123!', 10),
      isSuperadmin: true,
    },
  });

  const tenant = await prisma.tenant.upsert({
    where: { id: 'demo-tenant' },
    update: {},
    create: {
      id: 'demo-tenant',
      name: 'Demo Trading Pvt. Ltd.',
      legalName: 'Demo Trading Pvt. Ltd.',
      panVatNumber: '600000000',
      defaultCalendar: CalendarPreference.BOTH,
      branches: { create: { name: 'Head Office', code: 'HO' } },
      customers: { create: { name: 'Walk-in Customer', panVatNo: '999999999' } },
      vendors: { create: { name: 'General Supplier', panVatNo: '888888888' } },
      warehouses: { create: { name: 'Main Warehouse', code: 'MAIN' } },
    },
  });

  const existingDemoLicense = await prisma.tenantLicense.findFirst({
    where: { tenantId: tenant.id, planId: plan.id },
  });
  if (existingDemoLicense) {
    await prisma.tenantLicense.update({
      where: { id: existingDemoLicense.id },
      data: {
        startsAt: new Date('2024-07-16'),
        expiresAt: new Date('2027-07-15'),
        status: 'ACTIVE',
      },
    });
  } else {
    await prisma.tenantLicense.create({
      data: {
        tenantId: tenant.id,
        planId: plan.id,
        startsAt: new Date('2024-07-16'),
        expiresAt: new Date('2027-07-15'),
      },
    });
  }

  const fiscalYear = await prisma.fiscalYear.upsert({
    where: { tenantId_label: { tenantId: tenant.id, label: '2081/82' } },
    update: {},
    create: {
      tenantId: tenant.id,
      label: '2081/82',
      startAd: new Date('2024-07-16'),
      endAd: new Date('2025-07-15'),
      startBs: '2081-04-01',
      endBs: '2082-03-31',
    },
  });

  await prisma.tenant.update({
    where: { id: tenant.id },
    data: { defaultFiscalYearId: fiscalYear.id },
  });

  const defaultModules = await prisma.module.findMany({ where: { defaultEnabled: true } });
  for (const module of defaultModules) {
    await prisma.tenantModule.upsert({
      where: { tenantId_moduleId: { tenantId: tenant.id, moduleId: module.id } },
      update: { enabled: true, enabledAt: new Date() },
      create: { tenantId: tenant.id, moduleId: module.id, enabled: true, enabledAt: new Date() },
    });
  }

  const role = await prisma.role.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Admin' } },
    update: {},
    create: { tenantId: tenant.id, name: 'Admin', system: true },
  });
  const allPermissions = await prisma.permission.findMany();
  for (const permission of allPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
      update: {},
      create: { roleId: role.id, permissionId: permission.id },
    });
  }

  const admin = await prisma.user.upsert({
    where: { email: 'admin@demo.erp' },
    update: {},
    create: {
      tenantId: tenant.id,
      email: 'admin@demo.erp',
      fullName: 'Demo Admin',
      passwordHash: await bcrypt.hash('ChangeMe123!', 10),
    },
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: role.id } },
    update: {},
    create: { userId: admin.id, roleId: role.id },
  });

  const accounts: Array<[string, string, AccountType]> = [
    ['1000', 'Cash and Bank', AccountType.ASSET],
    ['1100', 'Accounts Receivable', AccountType.ASSET],
    ['1200', 'VAT Receivable', AccountType.ASSET],
    ['2000', 'Accounts Payable', AccountType.LIABILITY],
    ['2100', 'VAT Payable', AccountType.LIABILITY],
    ['3000', 'Owner Equity', AccountType.EQUITY],
    ['4000', 'Sales Revenue', AccountType.INCOME],
    ['5000', 'Purchase Expense', AccountType.EXPENSE],
  ];
  for (const [code, name, type] of accounts) {
    await prisma.chartOfAccount.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code } },
      update: {},
      create: { tenantId: tenant.id, code, name, type },
    });
  }

  await prisma.item.upsert({
    where: { tenantId_sku: { tenantId: tenant.id, sku: 'DEMO-ITEM' } },
    update: {},
    create: {
      tenantId: tenant.id,
      sku: 'DEMO-ITEM',
      name: 'Demo Trading Item',
      unit: 'pcs',
      saleRate: 1000,
      purchaseRate: 800,
      vatRate: 13,
    },
  });

  await prisma.auditLog.create({
    data: {
      tenantId: tenant.id,
      userId: superadmin.id,
      action: 'seed.completed',
      entity: 'System',
      metadata: { tenant: tenant.name },
    },
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
