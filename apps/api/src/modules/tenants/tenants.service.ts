import { Injectable } from '@nestjs/common';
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
          users: {
            create: {
              email: dto.adminEmail,
              fullName: dto.adminName,
              passwordHash,
            },
          },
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
