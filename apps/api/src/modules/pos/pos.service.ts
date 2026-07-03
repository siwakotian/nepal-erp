import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { PosSyncDto } from './dto/pos-sync.dto';

@Injectable()
export class PosService {
  constructor(
    private readonly audit: AuditLogService,
    private readonly prisma: PrismaService,
  ) {}

  terminals(tenantId: string) {
    return this.prisma.posTerminal.findMany({
      where: { tenantId },
      orderBy: [{ lastSeenAt: 'desc' }, { terminalId: 'asc' }],
    });
  }

  private async ensureTerminalLimit(tenantId: string) {
    const [activeTerminals, activeLicense] = await Promise.all([
      this.prisma.posTerminal.count({ where: { tenantId, active: true } }),
      this.prisma.tenantLicense.findFirst({
        where: { tenantId, status: 'ACTIVE' },
        include: { plan: true },
        orderBy: { expiresAt: 'desc' },
      }),
    ]);
    if (activeLicense && activeTerminals >= activeLicense.plan.posTerminalLimit) {
      throw new BadRequestException(`POS terminal limit reached for ${activeLicense.plan.name}`);
    }
  }

  async setTerminalStatus(id: string, active: boolean, actorId?: string, actorTenantId?: string) {
    const terminal = await this.prisma.posTerminal.findUnique({ where: { id } });
    if (!terminal) throw new BadRequestException('POS terminal not found');
    if (actorTenantId && terminal.tenantId !== actorTenantId) throw new ForbiddenException('Cannot access another tenant');
    if (active && !terminal.active) await this.ensureTerminalLimit(terminal.tenantId);

    const updated = await this.prisma.posTerminal.update({ where: { id }, data: { active } });
    await this.audit.record({
      tenantId: updated.tenantId,
      userId: actorId,
      action: active ? 'pos_terminal.activated' : 'pos_terminal.deactivated',
      entity: 'PosTerminal',
      entityId: updated.terminalId,
      metadata: { id: updated.id },
    });
    return updated;
  }

  private async registerTerminal(tenantId: string, terminalId: string) {
    const existing = await this.prisma.posTerminal.findUnique({
      where: { tenantId_terminalId: { tenantId, terminalId } },
    });
    if (existing) {
      if (!existing.active) await this.ensureTerminalLimit(tenantId);
      return this.prisma.posTerminal.update({
        where: { id: existing.id },
        data: { active: true, lastSeenAt: new Date() },
      });
    }

    await this.ensureTerminalLimit(tenantId);

    return this.prisma.posTerminal.create({
      data: { tenantId, terminalId, lastSeenAt: new Date() },
    });
  }

  async sync(dto: PosSyncDto, actorId?: string) {
    await this.registerTerminal(dto.tenantId, dto.terminalId);

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'pos.sync.received',
      entity: 'PosTerminal',
      entityId: dto.terminalId,
      metadata: { operationCount: dto.operations.length },
    });

    return {
      accepted: dto.operations.map((operation) => operation.id),
      rejected: [],
      serverTime: new Date().toISOString(),
    };
  }
}
