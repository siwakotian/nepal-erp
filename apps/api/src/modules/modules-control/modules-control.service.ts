import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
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

  private async ensureCanDisableModule(tenantId: string, moduleKey: string) {
    if (moduleKey === 'accounting') {
      const [journals, salesInvoices, purchaseInvoices, receipts, payments] = await Promise.all([
        this.prisma.journalEntry.count({ where: { tenantId } }),
        this.prisma.salesInvoice.count({ where: { tenantId } }),
        this.prisma.purchaseInvoice.count({ where: { tenantId } }),
        this.prisma.receipt.count({ where: { tenantId } }),
        this.prisma.payment.count({ where: { tenantId } }),
      ]);
      if (journals + salesInvoices + purchaseInvoices + receipts + payments > 0) {
        throw new BadRequestException('Cannot disable accounting while accounting transactions exist');
      }
    }

    if (moduleKey === 'inventory') {
      const movements = await this.prisma.stockMovement.count({ where: { tenantId } });
      if (movements > 0) throw new BadRequestException('Cannot disable inventory while stock movements exist');
    }

    if (moduleKey === 'pos') {
      const terminals = await this.prisma.posTerminal.count({ where: { tenantId, active: true } });
      if (terminals > 0) throw new BadRequestException('Cannot disable POS while active terminals exist');
    }
  }

  async setTenantModule(dto: SetTenantModuleDto, actorId?: string) {
    const module = await this.prisma.module.findUnique({ where: { key: dto.moduleKey } });
    if (!module) throw new NotFoundException('Module not found');
    if (!dto.enabled) await this.ensureCanDisableModule(dto.tenantId, dto.moduleKey);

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
