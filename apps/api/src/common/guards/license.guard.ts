import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { LicenseStatus } from '@prisma/client';
import { LicenseStatusService } from '../services/license-status.service';
import { PrismaService } from '../../database/prisma.service';
import { RequestUser } from '../types/request-user';

const usableLicenseStatuses: LicenseStatus[] = [LicenseStatus.ACTIVE, LicenseStatus.GRACE];

@Injectable()
export class LicenseGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly licenseStatus: LicenseStatusService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = request.user;
    if (!user?.tenantId || user.isSuperadmin) return true;

    const license = await this.prisma.tenantLicense.findFirst({
      where: {
        tenantId: user.tenantId,
        status: { in: usableLicenseStatuses },
      },
      include: { plan: true },
      orderBy: { expiresAt: 'desc' },
    });
    if (!license) throw new ForbiddenException('Active license required');

    const refreshed = await this.licenseStatus.refreshLicense(license);
    if (usableLicenseStatuses.includes(refreshed.status)) return true;
    throw new ForbiddenException('License expired');
  }
}
