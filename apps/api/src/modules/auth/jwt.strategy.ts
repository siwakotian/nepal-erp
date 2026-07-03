import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: RequestUser): Promise<RequestUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        tenantId: true,
        email: true,
        active: true,
        isSuperadmin: true,
        tenant: { select: { status: true } },
        userRoles: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
          },
        },
      },
    });

    if (!user?.active) throw new UnauthorizedException('Invalid session');
    if (!user.isSuperadmin && user.tenantId && user.tenant?.status !== 'ACTIVE') {
      throw new UnauthorizedException('Company is inactive');
    }

    return {
      ...payload,
      tenantId: user.tenantId ?? undefined,
      email: user.email,
      isSuperadmin: user.isSuperadmin,
      permissions: [
        ...new Set(
          user.userRoles.flatMap((userRole) =>
            userRole.role.permissions.map((rolePermission) => rolePermission.permission.key),
          ),
        ),
      ],
    };
  }
}
