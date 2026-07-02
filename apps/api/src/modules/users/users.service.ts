import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { ResetUserPasswordDto } from './dto/reset-user-password.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  list(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId },
      select: {
        id: true,
        tenantId: true,
        email: true,
        fullName: true,
        active: true,
        isSuperadmin: true,
        createdAt: true,
        userRoles: { include: { role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: CreateUserDto, actorId?: string) {
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const roleId =
      dto.roleId ||
      (
        await this.prisma.role.findFirst({
          where: { tenantId: dto.tenantId, name: 'Admin' },
          select: { id: true },
        })
      )?.id;

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          tenantId: dto.tenantId,
          email: dto.email,
          fullName: dto.fullName,
          passwordHash,
        },
      });
      if (roleId) {
        await tx.userRole.create({
          data: { userId: created.id, roleId },
        });
      }
      return created;
    });

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'user.created',
      entity: 'User',
      entityId: user.id,
      metadata: { email: user.email },
    });

    return this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        tenantId: true,
        email: true,
        fullName: true,
        active: true,
        isSuperadmin: true,
        createdAt: true,
        userRoles: { include: { role: true } },
      },
    });
  }

  async setStatus(id: string, active: boolean, actorId?: string) {
    const user = await this.prisma.user.update({
      where: { id },
      data: { active },
      select: { id: true, tenantId: true, email: true, fullName: true, active: true },
    });
    await this.audit.record({
      tenantId: user.tenantId,
      userId: actorId,
      action: active ? 'user.activated' : 'user.deactivated',
      entity: 'User',
      entityId: user.id,
      metadata: { email: user.email },
    });
    return user;
  }

  async resetPassword(id: string, dto: ResetUserPasswordDto, actorId?: string) {
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.update({
      where: { id },
      data: { passwordHash, refreshHash: null },
      select: { id: true, tenantId: true, email: true, fullName: true, active: true },
    });
    await this.audit.record({
      tenantId: user.tenantId,
      userId: actorId,
      action: 'user.password_reset',
      entity: 'User',
      entityId: user.id,
      metadata: { email: user.email },
    });
    return user;
  }
}
