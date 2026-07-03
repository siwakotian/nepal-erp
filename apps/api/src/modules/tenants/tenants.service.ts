import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { AccountType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuditLogService } from '../audit/audit-log.service';
import { LicenseStatusService } from '../../common/services/license-status.service';
import { PrismaService } from '../../database/prisma.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { CreateFiscalYearDto } from './dto/create-fiscal-year.dto';
import { CreateTenantDto } from './dto/create-tenant.dto';

const starterAccounts: Array<[string, string, AccountType]> = [
  ['1000', 'Cash and Bank', AccountType.ASSET],
  ['1100', 'Accounts Receivable', AccountType.ASSET],
  ['1200', 'VAT Receivable', AccountType.ASSET],
  ['2000', 'Accounts Payable', AccountType.LIABILITY],
  ['2100', 'VAT Payable', AccountType.LIABILITY],
  ['3000', 'Owner Equity', AccountType.EQUITY],
  ['4000', 'Sales Revenue', AccountType.INCOME],
  ['5000', 'Purchase Expense', AccountType.EXPENSE],
];

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
    private readonly licenseStatus: LicenseStatusService,
  ) {}

  async list(tenantId?: string) {
    const where = tenantId ? { id: tenantId } : {};
    const tenants = await this.prisma.tenant.findMany({ where, select: { id: true } });
    for (const tenant of tenants) {
      await this.ensureTenantStarterData(tenant.id);
      await this.licenseStatus.refreshTenantLicenses(tenant.id);
    }

    return this.prisma.tenant.findMany({
      where,
      include: {
        branches: true,
        tenantModules: { include: { module: true } },
        licenses: { include: { plan: true }, orderBy: { expiresAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: CreateTenantDto, actorId?: string) {
    const existingAdmin = await this.prisma.user.findFirst({
      where: { email: { equals: dto.adminEmail, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingAdmin) throw new BadRequestException(`Admin email ${dto.adminEmail} already exists`);

    const passwordHash = await bcrypt.hash(dto.adminPassword, 10);
    const tenant = await this.prisma.$transaction(async (tx) => {
      const created = await tx.tenant.create({
        data: {
          name: dto.name,
          legalName: dto.legalName,
          panVatNumber: dto.panVatNumber,
          defaultCalendar: dto.defaultCalendar,
          branches: { create: { name: 'Head Office', code: 'HO' } },
        },
      });
      const fiscalYear = await tx.fiscalYear.create({
        data: {
          tenantId: created.id,
          label: '2082/83',
          startAd: new Date('2025-07-17'),
          endAd: new Date('2026-07-16'),
          startBs: '2082-04-01',
          endBs: '2083-03-31',
        },
      });
      await tx.tenant.update({
        where: { id: created.id },
        data: { defaultFiscalYearId: fiscalYear.id },
      });
      await tx.chartOfAccount.createMany({
        data: starterAccounts.map(([code, name, type]) => ({
          tenantId: created.id,
          code,
          name,
          type,
        })),
      });
      await tx.customer.create({
        data: { tenantId: created.id, name: 'Walk-in Customer', panVatNo: '999999999' },
      });
      await tx.vendor.create({
        data: { tenantId: created.id, name: 'General Supplier', panVatNo: '888888888' },
      });
      await tx.warehouse.create({
        data: { tenantId: created.id, name: 'Main Warehouse', code: 'MAIN' },
      });
      await tx.item.create({
        data: {
          tenantId: created.id,
          sku: 'DEMO-ITEM',
          name: 'Demo Trading Item',
          unit: 'pcs',
          saleRate: 1000,
          purchaseRate: 800,
          vatRate: 13,
        },
      });
      const admin = await tx.user.create({
        data: {
          tenantId: created.id,
          email: dto.adminEmail,
          fullName: dto.adminName,
          passwordHash,
        },
      });
      const role = await tx.role.create({
        data: {
          tenantId: created.id,
          name: 'Admin',
          system: true,
        },
      });
      const permissions = await tx.permission.findMany();
      if (permissions.length) {
        await tx.rolePermission.createMany({
          data: permissions.map((permission) => ({
            roleId: role.id,
            permissionId: permission.id,
          })),
        });
      }
      await tx.userRole.create({
        data: {
          userId: admin.id,
          roleId: role.id,
        },
      });
      const modules = await tx.module.findMany({ where: { defaultEnabled: true } });
      if (modules.length) {
        await tx.tenantModule.createMany({
          data: modules.map((module) => ({
            tenantId: created.id,
            moduleId: module.id,
            enabled: true,
            enabledAt: new Date(),
          })),
        });
      }
      const starterPlan = await tx.licensePlan.findFirst({ where: { name: 'Starter Nepal ERP' } });
      if (starterPlan) {
        const startsAt = new Date();
        const expiresAt = new Date(startsAt);
        expiresAt.setFullYear(expiresAt.getFullYear() + 1);
        await tx.tenantLicense.create({
          data: {
            tenantId: created.id,
            planId: starterPlan.id,
            startsAt,
            expiresAt,
          },
        });
      }
      return created;
    });

    await this.audit.record({
      tenantId: tenant.id,
      userId: actorId,
      action: 'tenant.created',
      entity: 'Tenant',
      entityId: tenant.id,
    });
    return tenant;
  }

  setStatus(id: string, active: boolean, actorId?: string) {
    return this.prisma.tenant
      .update({ where: { id }, data: { status: active ? 'ACTIVE' : 'INACTIVE' } })
      .then(async (tenant) => {
        await this.audit.record({
          tenantId: tenant.id,
          userId: actorId,
          action: active ? 'tenant.activated' : 'tenant.deactivated',
          entity: 'Tenant',
          entityId: tenant.id,
        });
        return tenant;
      });
  }

  async createBranch(dto: CreateBranchDto, actorId?: string) {
    const [currentBranches, activeLicense, existingBranch] = await Promise.all([
      this.prisma.branch.count({ where: { tenantId: dto.tenantId, active: true } }),
      this.prisma.tenantLicense.findFirst({
        where: { tenantId: dto.tenantId, status: 'ACTIVE' },
        include: { plan: true },
        orderBy: { expiresAt: 'desc' },
      }),
      this.prisma.branch.findFirst({
        where: { tenantId: dto.tenantId, code: { equals: dto.code, mode: 'insensitive' } },
        select: { id: true },
      }),
    ]);
    if (existingBranch) throw new BadRequestException(`Branch code ${dto.code} already exists`);
    if (activeLicense && currentBranches >= activeLicense.plan.branchLimit) {
      throw new BadRequestException(`Branch limit reached for ${activeLicense.plan.name}`);
    }

    const branch = await this.prisma.branch.create({
      data: {
        tenantId: dto.tenantId,
        name: dto.name,
        code: dto.code,
        address: dto.address,
      },
    });
    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'branch.created',
      entity: 'Branch',
      entityId: branch.id,
      metadata: { code: branch.code, name: branch.name },
    });
    return branch;
  }

  async setBranchStatus(id: string, active: boolean, actorId?: string, actorTenantId?: string) {
    const branch = await this.prisma.branch.findUnique({ where: { id } });
    if (!branch) throw new BadRequestException('Branch not found');
    if (actorTenantId && branch.tenantId !== actorTenantId) throw new ForbiddenException('Cannot access another tenant');
    if (active && !branch.active) {
      const [activeBranches, activeLicense] = await Promise.all([
        this.prisma.branch.count({ where: { tenantId: branch.tenantId, active: true } }),
        this.prisma.tenantLicense.findFirst({
          where: { tenantId: branch.tenantId, status: 'ACTIVE' },
          include: { plan: true },
          orderBy: { expiresAt: 'desc' },
        }),
      ]);
      if (activeLicense && activeBranches >= activeLicense.plan.branchLimit) {
        throw new BadRequestException(`Branch limit reached for ${activeLicense.plan.name}`);
      }
    }
    if (!active && branch.active) {
      const activeBranches = await this.prisma.branch.count({ where: { tenantId: branch.tenantId, active: true } });
      if (activeBranches <= 1) throw new BadRequestException('At least one active branch is required');
    }

    const updated = await this.prisma.branch.update({ where: { id }, data: { active } });
    await this.audit.record({
      tenantId: updated.tenantId,
      userId: actorId,
      action: active ? 'branch.activated' : 'branch.deactivated',
      entity: 'Branch',
      entityId: updated.id,
      metadata: { code: updated.code, name: updated.name },
    });
    return updated;
  }

  fiscalYears(tenantId: string) {
    return this.prisma.fiscalYear.findMany({
      where: { tenantId },
      orderBy: { startAd: 'desc' },
    });
  }

  async createFiscalYear(dto: CreateFiscalYearDto, actorId?: string) {
    const startAd = new Date(dto.startAd);
    const endAd = new Date(dto.endAd);
    if (Number.isNaN(startAd.getTime()) || Number.isNaN(endAd.getTime())) {
      throw new BadRequestException('Fiscal year dates are invalid');
    }
    if (startAd >= endAd) throw new BadRequestException('Fiscal year end date must be after start date');

    const existing = await this.prisma.fiscalYear.findFirst({
      where: {
        tenantId: dto.tenantId,
        OR: [
          { label: dto.label },
          {
            startAd: { lte: endAd },
            endAd: { gte: startAd },
          },
        ],
      },
    });
    if (existing?.label === dto.label) throw new BadRequestException(`Fiscal year ${dto.label} already exists`);
    if (existing) throw new BadRequestException(`Fiscal year overlaps with ${existing.label}`);

    const fiscalYear = await this.prisma.fiscalYear.create({
      data: {
        tenantId: dto.tenantId,
        label: dto.label,
        startAd,
        endAd,
        startBs: dto.startBs,
        endBs: dto.endBs,
      },
    });
    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'fiscal_year.created',
      entity: 'FiscalYear',
      entityId: fiscalYear.id,
      metadata: { label: fiscalYear.label },
    });
    return fiscalYear;
  }

  async setDefaultFiscalYear(tenantId: string, fiscalYearId: string, actorId?: string) {
    const fiscalYear = await this.prisma.fiscalYear.findFirst({
      where: { id: fiscalYearId, tenantId },
    });
    if (!fiscalYear) throw new BadRequestException('Fiscal year not found for company');
    if (fiscalYear.closed) throw new BadRequestException(`Cannot set closed fiscal year ${fiscalYear.label} as default`);

    const tenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { defaultFiscalYearId: fiscalYearId },
    });
    await this.audit.record({
      tenantId,
      userId: actorId,
      action: 'fiscal_year.default_set',
      entity: 'FiscalYear',
      entityId: fiscalYearId,
      metadata: { label: fiscalYear.label },
    });
    return tenant;
  }

  async setFiscalYearClosed(tenantId: string, fiscalYearId: string, closed: boolean, actorId?: string) {
    const fiscalYear = await this.prisma.fiscalYear.findFirst({
      where: { id: fiscalYearId, tenantId },
    });
    if (!fiscalYear) throw new BadRequestException('Fiscal year not found for company');

    const updated = await this.prisma.fiscalYear.update({
      where: { id: fiscalYearId },
      data: { closed },
    });
    await this.audit.record({
      tenantId,
      userId: actorId,
      action: closed ? 'fiscal_year.closed' : 'fiscal_year.reopened',
      entity: 'FiscalYear',
      entityId: fiscalYearId,
      metadata: { label: fiscalYear.label },
    });
    return updated;
  }

  private async ensureTenantStarterData(tenantId: string) {
    const fiscalYear = await this.prisma.fiscalYear.upsert({
      where: { tenantId_label: { tenantId, label: '2082/83' } },
      update: {},
      create: {
        tenantId,
        label: '2082/83',
        startAd: new Date('2025-07-17'),
        endAd: new Date('2026-07-16'),
        startBs: '2082-04-01',
        endBs: '2083-03-31',
      },
    });
    await this.prisma.tenant.updateMany({
      where: { id: tenantId, defaultFiscalYearId: null },
      data: { defaultFiscalYearId: fiscalYear.id },
    });

    for (const [code, name, type] of starterAccounts) {
      await this.prisma.chartOfAccount.upsert({
        where: { tenantId_code: { tenantId, code } },
        update: {},
        create: { tenantId, code, name, type },
      });
    }

    const customerCount = await this.prisma.customer.count({ where: { tenantId } });
    if (customerCount === 0) {
      await this.prisma.customer.create({
        data: { tenantId, name: 'Walk-in Customer', panVatNo: '999999999' },
      });
    }

    const vendorCount = await this.prisma.vendor.count({ where: { tenantId } });
    if (vendorCount === 0) {
      await this.prisma.vendor.create({
        data: { tenantId, name: 'General Supplier', panVatNo: '888888888' },
      });
    }

    await this.prisma.warehouse.upsert({
      where: { tenantId_code: { tenantId, code: 'MAIN' } },
      update: {},
      create: { tenantId, name: 'Main Warehouse', code: 'MAIN' },
    });
    await this.prisma.item.upsert({
      where: { tenantId_sku: { tenantId, sku: 'DEMO-ITEM' } },
      update: {},
      create: {
        tenantId,
        sku: 'DEMO-ITEM',
        name: 'Demo Trading Item',
        unit: 'pcs',
        saleRate: 1000,
        purchaseRate: 800,
        vatRate: 13,
      },
    });

    const adminRole = await this.prisma.role.findUnique({
      where: { tenantId_name: { tenantId, name: 'Admin' } },
    });
    if (adminRole) {
      const permissions = await this.prisma.permission.findMany();
      for (const permission of permissions) {
        await this.prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: adminRole.id, permissionId: permission.id } },
          update: {},
          create: { roleId: adminRole.id, permissionId: permission.id },
        });
      }
    }
  }
}
