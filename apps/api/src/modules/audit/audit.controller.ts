import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { AuditLogService } from './audit-log.service';

@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditLogService) {}

  @Get('logs')
  @Permissions('accounting.reports.read')
  logs(@Query('tenantId') tenantId?: string) {
    return this.audit.recent(tenantId);
  }
}
