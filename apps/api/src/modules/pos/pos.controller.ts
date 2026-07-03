import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireModule } from '../../common/decorators/module-key.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { LicenseGuard } from '../../common/guards/license.guard';
import { ModuleEnabledGuard } from '../../common/guards/module-enabled.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { resolveTenantScope, scopeTenantDto, tenantScopeForIdAction } from '../../common/utils/tenant-scope';
import { PosSyncDto } from './dto/pos-sync.dto';
import { PosService } from './pos.service';

@RequireModule('pos')
@UseGuards(AuthGuard('jwt'), LicenseGuard, ModuleEnabledGuard, PermissionsGuard)
@Controller('pos')
export class PosController {
  constructor(private readonly pos: PosService) {}

  @Get('terminals')
  @Permissions('pos.sync')
  terminals(@Query('tenantId') tenantId: string, @CurrentUser() user: RequestUser) {
    return this.pos.terminals(resolveTenantScope(user, tenantId));
  }

  @Patch('terminals/:id/activate')
  @Permissions('pos.sync')
  activateTerminal(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.pos.setTerminalStatus(id, true, user.sub, tenantScopeForIdAction(user));
  }

  @Patch('terminals/:id/deactivate')
  @Permissions('pos.sync')
  deactivateTerminal(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.pos.setTerminalStatus(id, false, user.sub, tenantScopeForIdAction(user));
  }

  @Post('sync')
  @Permissions('pos.sync')
  sync(@Body() dto: PosSyncDto, @CurrentUser() user: RequestUser) {
    return this.pos.sync(scopeTenantDto(user, dto), user.sub);
  }
}
