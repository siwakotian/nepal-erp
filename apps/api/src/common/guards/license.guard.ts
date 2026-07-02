import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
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
        expiresAt: { gt: new Date() },
      },
    });
    return Boolean(license);
  }
}
