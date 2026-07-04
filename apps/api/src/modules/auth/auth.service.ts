import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private async sessionForUser(userId: string, refreshTokenToCompare?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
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
    if (refreshTokenToCompare && (!user.refreshHash || !(await bcrypt.compare(refreshTokenToCompare, user.refreshHash)))) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const permissions = user.userRoles.flatMap((userRole) =>
      userRole.role.permissions.map((rolePermission) => rolePermission.permission.key),
    );
    const payload = {
      sub: user.id,
      tenantId: user.tenantId ?? undefined,
      email: user.email,
      isSuperadmin: user.isSuperadmin,
      permissions: [...new Set(permissions)],
    };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.config.get<string>('JWT_ACCESS_TTL', '15m'),
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.config.get<string>('JWT_REFRESH_TTL', '30d'),
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshHash: await bcrypt.hash(refreshToken, 10) },
    });

    return { accessToken, refreshToken, user: payload };
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user?.active || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.sessionForUser(user.id);
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) throw new UnauthorizedException('Refresh token required');
    const payload = await this.jwt
      .verifyAsync<{ sub: string }>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      })
      .catch(() => {
        throw new UnauthorizedException('Invalid refresh token');
      });

    return this.sessionForUser(payload.sub, refreshToken);
  }
}
