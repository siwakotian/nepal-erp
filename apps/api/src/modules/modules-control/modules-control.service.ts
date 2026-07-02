import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { SetTenantModuleDto } from './dto/set-tenant-module.dto';

@Injectable()
export class ModulesControlService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  listCatalog() {
    return this.prisma.module.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] });
  }

  async setTenantModule(dto: SetTenantModuleDto, actorId?: string) {
    const module = await this.prisma.module.findUnique({ where: { key: dto.moduleKey } });
    if (!module) throw new NotFoundException('Module not found');

    const record = await this.prisma.tenantModule.upsert({
      where: { tenantId_moduleId: { tenantId: dto.tenantId, moduleId: module.id } },
      create: {
        tenantId: dto.tenantId,
        moduleId: module.id,
        enabled: dto.enabled,
        enabledAt: dto.enabled ? new Date() : null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
      update: {
        enabled: dto.enabled,
        enabledAt: dto.enabled ? new Date() : null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: dto.enabled ? 'module.enabled' : 'module.disabled',
      entity: 'TenantModule',
      entityId: record.id,
      metadata: { moduleKey: dto.moduleKey },
    });
    return record;
  }
}
