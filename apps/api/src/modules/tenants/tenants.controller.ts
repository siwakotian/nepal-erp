import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { CreateBranchDto } from './dto/create-branch.dto';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { TenantsService } from './tenants.service';

@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Get()
  @Permissions('tenants.read')
  list() {
    return this.tenants.list();
  }

  @Post()
  @Permissions('tenants.create')
  create(@Body() dto: CreateTenantDto, @CurrentUser() user: RequestUser) {
    return this.tenants.create(dto, user.sub);
  }

  @Post('branches')
  @Permissions('branches.create')
  createBranch(@Body() dto: CreateBranchDto, @CurrentUser() user: RequestUser) {
    return this.tenants.createBranch(dto, user.sub);
  }

  @Patch(':id/activate')
  @Permissions('tenants.update')
  activate(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.tenants.setStatus(id, true, user.sub);
  }

  @Patch(':id/deactivate')
  @Permissions('tenants.update')
  deactivate(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.tenants.setStatus(id, false, user.sub);
  }
}
