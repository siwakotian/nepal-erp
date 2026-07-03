import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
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

  private async ensureUserLimit(tenantId: string) {
    const [activeUsers, activeLicense] = await Promise.all([
      this.prisma.user.count({ where: { tenantId, active: true, isSuperadmin: false } }),
      this.prisma.tenantLicense.findFirst({
        where: { tenantId, status: 'ACTIVE' },
        include: { plan: true },
        orderBy: { expiresAt: 'desc' },
      }),
    ]);
    if (activeLicense && activeUsers >= activeLicense.plan.userLimit) {
      throw new BadRequestException(`User limit reached for ${activeLicense.plan.name}`);
    }
  }

  async create(dto: CreateUserDto, actorId?: string) {
    await this.ensureUserLimit(dto.tenantId);
    const existingUser = await this.prisma.user.findFirst({
      where: { email: { equals: dto.email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingUser) throw new BadRequestException(`User email ${dto.email} already exists`);

    const passwordHash = await bcrypt.hash(dto.password, 10);
    let roleId = dto.roleId;
    if (roleId) {
      const role = await this.prisma.role.findFirst({
        where: { id: roleId, tenantId: dto.tenantId },
        select: { id: true },
      });
      if (!role) throw new BadRequestException('Role does not belong to this tenant');
    } else {
      roleId =
        (
          await this.prisma.role.findFirst({
            where: { tenantId: dto.tenantId, name: 'Admin' },
            select: { id: true },
          })
        )?.id;
    }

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

  async setStatus(id: string, active: boolean, actorId?: string, actorTenantId?: string) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { tenantId: true, active: true, isSuperadmin: true },
    });
    if (!existing) throw new BadRequestException('User not found');
    if (actorTenantId && existing.tenantId !== actorTenantId) throw new ForbiddenException('Cannot access another tenant');
    if (active && !existing.active && existing.tenantId && !existing.isSuperadmin) {
      await this.ensureUserLimit(existing.tenantId);
    }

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

  async resetPassword(id: string, dto: ResetUserPasswordDto, actorId?: string, actorTenantId?: string) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { tenantId: true },
    });
    if (!existing) throw new BadRequestException('User not found');
    if (actorTenantId && existing.tenantId !== actorTenantId) throw new ForbiddenException('Cannot access another tenant');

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
