import { BadRequestException, Injectable } from '@nestjs/common';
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

  private async registerTerminal(tenantId: string, terminalId: string) {
    const existing = await this.prisma.posTerminal.findUnique({
      where: { tenantId_terminalId: { tenantId, terminalId } },
    });
    if (existing) {
      return this.prisma.posTerminal.update({
        where: { id: existing.id },
        data: { active: true, lastSeenAt: new Date() },
      });
    }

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
