import { Injectable } from '@nestjs/common';
import { AuditLogService } from '../audit/audit-log.service';
import { PosSyncDto } from './dto/pos-sync.dto';

@Injectable()
export class PosService {
  constructor(private readonly audit: AuditLogService) {}

  async sync(dto: PosSyncDto, actorId?: string) {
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
