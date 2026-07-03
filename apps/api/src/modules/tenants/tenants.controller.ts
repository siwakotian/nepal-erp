import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { CreateBranchDto } from './dto/create-branch.dto';
import { CreateFiscalYearDto } from './dto/create-fiscal-year.dto';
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

  @Patch('branches/:id/activate')
  @Permissions('branches.create')
  activateBranch(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.tenants.setBranchStatus(id, true, user.sub);
  }

  @Patch('branches/:id/deactivate')
  @Permissions('branches.create')
  deactivateBranch(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.tenants.setBranchStatus(id, false, user.sub);
  }

  @Get(':id/fiscal-years')
  @Permissions('fiscal-years.manage')
  fiscalYears(@Param('id') id: string) {
    return this.tenants.fiscalYears(id);
  }

  @Post('fiscal-years')
  @Permissions('fiscal-years.manage')
  createFiscalYear(@Body() dto: CreateFiscalYearDto, @CurrentUser() user: RequestUser) {
    return this.tenants.createFiscalYear(dto, user.sub);
  }

  @Patch(':id/fiscal-years/:fiscalYearId/default')
  @Permissions('fiscal-years.manage')
  setDefaultFiscalYear(
    @Param('id') id: string,
    @Param('fiscalYearId') fiscalYearId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.tenants.setDefaultFiscalYear(id, fiscalYearId, user.sub);
  }

  @Patch(':id/fiscal-years/:fiscalYearId/close')
  @Permissions('fiscal-years.manage')
  closeFiscalYear(
    @Param('id') id: string,
    @Param('fiscalYearId') fiscalYearId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.tenants.setFiscalYearClosed(id, fiscalYearId, true, user.sub);
  }

  @Patch(':id/fiscal-years/:fiscalYearId/reopen')
  @Permissions('fiscal-years.manage')
  reopenFiscalYear(
    @Param('id') id: string,
    @Param('fiscalYearId') fiscalYearId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.tenants.setFiscalYearClosed(id, fiscalYearId, false, user.sub);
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
