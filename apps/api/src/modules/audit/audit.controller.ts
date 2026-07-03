import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { resolveTenantScope } from '../../common/utils/tenant-scope';
import { AuditLogService } from './audit-log.service';

@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditLogService) {}

  @Get('logs')
  @Permissions('accounting.reports.read')
  logs(@Query('tenantId') tenantId: string | undefined, @CurrentUser() user: RequestUser) {
    return this.audit.recent(user.isSuperadmin && !tenantId ? undefined : resolveTenantScope(user, tenantId));
  }
}
