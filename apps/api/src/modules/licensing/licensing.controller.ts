import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { scopeTenantDto } from '../../common/utils/tenant-scope';
import { AssignLicenseDto } from './dto/assign-license.dto';
import { LicensingService } from './licensing.service';

@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('developer/licensing')
export class LicensingController {
  constructor(private readonly licensing: LicensingService) {}

  @Get('plans')
  @Permissions('licensing.read')
  plans() {
    return this.licensing.plans();
  }

  @Post('assign')
  @Permissions('licensing.manage')
  assign(@Body() dto: AssignLicenseDto, @CurrentUser() user: RequestUser) {
    return this.licensing.assign(scopeTenantDto(user, dto), user.sub);
  }
}
