import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { SetTenantModuleDto } from './dto/set-tenant-module.dto';
import { ModulesControlService } from './modules-control.service';

@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('developer/modules')
export class ModulesControlController {
  constructor(private readonly modules: ModulesControlService) {}

  @Get()
  @Permissions('modules.read')
  catalog() {
    return this.modules.listCatalog();
  }

  @Post('tenant')
  @Permissions('modules.manage')
  setTenantModule(@Body() dto: SetTenantModuleDto, @CurrentUser() user: RequestUser) {
    return this.modules.setTenantModule(dto, user.sub);
  }
}
