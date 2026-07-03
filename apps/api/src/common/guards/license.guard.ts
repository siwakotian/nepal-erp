import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RequestUser } from '../types/request-user';

@Injectable()
export class LicenseGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = request.user;
    if (!user?.tenantId || user.isSuperadmin) return true;

    const license = await this.prisma.tenantLicense.findFirst({
      where: {
        tenantId: user.tenantId,
        status: { in: ['ACTIVE', 'GRACE'] },
      },
      include: { plan: true },
      orderBy: { expiresAt: 'desc' },
    });
    if (!license) throw new ForbiddenException('Active license required');

    const now = new Date();
    if (license.expiresAt > now) return true;

    const graceUntil = new Date(license.expiresAt);
    graceUntil.setDate(graceUntil.getDate() + license.plan.gracePeriodDays);
    if (graceUntil > now) {
      if (license.status !== 'GRACE') {
        await this.prisma.tenantLicense.update({
          where: { id: license.id },
          data: { status: 'GRACE' },
        });
      }
      return true;
    }

    await this.prisma.tenantLicense.update({
      where: { id: license.id },
      data: { status: 'EXPIRED' },
    });
    throw new ForbiddenException('License expired');
  }
}
