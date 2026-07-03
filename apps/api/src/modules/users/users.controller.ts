import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { resolveTenantScope, scopeTenantDto, tenantScopeForIdAction } from '../../common/utils/tenant-scope';
import { CreateUserDto } from './dto/create-user.dto';
import { ResetUserPasswordDto } from './dto/reset-user-password.dto';
import { UsersService } from './users.service';

@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Permissions('users.read')
  list(@Query('tenantId') tenantId: string, @CurrentUser() user: RequestUser) {
    return this.users.list(resolveTenantScope(user, tenantId));
  }

  @Post()
  @Permissions('users.create')
  create(@Body() dto: CreateUserDto, @CurrentUser() user: RequestUser) {
    return this.users.create(scopeTenantDto(user, dto), user.sub);
  }

  @Patch(':id/activate')
  @Permissions('users.create')
  activate(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.users.setStatus(id, true, user.sub, tenantScopeForIdAction(user));
  }

  @Patch(':id/deactivate')
  @Permissions('users.create')
  deactivate(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.users.setStatus(id, false, user.sub, tenantScopeForIdAction(user));
  }

  @Patch(':id/password')
  @Permissions('users.create')
  resetPassword(@Param('id') id: string, @Body() dto: ResetUserPasswordDto, @CurrentUser() user: RequestUser) {
    return this.users.resetPassword(id, dto, user.sub, tenantScopeForIdAction(user));
  }
}
