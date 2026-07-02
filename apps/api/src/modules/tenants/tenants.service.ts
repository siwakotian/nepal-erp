import { Injectable } from '@nestjs/common';
import { AccountType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { CreateTenantDto } from './dto/create-tenant.dto';

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  list() {
    return this.prisma.tenant.findMany({
      include: {
        branches: true,
        tenantModules: { include: { module: true } },
        licenses: { include: { plan: true }, orderBy: { expiresAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: CreateTenantDto, actorId?: string) {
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
}
