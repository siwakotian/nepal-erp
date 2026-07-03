import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { resolveTenantScope, scopeTenantDto } from '../../common/utils/tenant-scope';
import { CreateRoleDto } from './dto/create-role.dto';
import { RolesService } from './roles.service';

@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @Permissions('roles.read')
  list(@Query('tenantId') tenantId: string, @CurrentUser() user: RequestUser) {
    return this.roles.list(resolveTenantScope(user, tenantId));
  }

  @Get('permissions')
  @Permissions('roles.read')
  permissions() {
    return this.roles.permissions();
  }

  @Post()
  @Permissions('roles.create')
  create(@Body() dto: CreateRoleDto, @CurrentUser() user: RequestUser) {
    return this.roles.create(scopeTenantDto(user, dto), user.sub);
  }
}
