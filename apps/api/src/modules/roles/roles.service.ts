import { BadRequestException, Injectable } from '@nestjs/common';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';

@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  list(tenantId: string) {
    return this.prisma.role.findMany({
      where: { tenantId },
      include: { permissions: { include: { permission: true } } },
      orderBy: [{ system: 'desc' }, { name: 'asc' }],
    });
  }

  permissions() {
    return this.prisma.permission.findMany({ orderBy: { key: 'asc' } });
  }

  async create(dto: CreateRoleDto, actorId?: string) {
    const [permissions, existingRole] = await Promise.all([
      this.prisma.permission.findMany({
        where: { key: { in: dto.permissionKeys } },
      }),
      this.prisma.role.findFirst({
        where: { tenantId: dto.tenantId, name: { equals: dto.name, mode: 'insensitive' } },
        select: { id: true },
      }),
    ]);
    if (existingRole) throw new BadRequestException(`Role ${dto.name} already exists`);

    const foundKeys = new Set(permissions.map((permission) => permission.key));
    const missingKeys = dto.permissionKeys.filter((key) => !foundKeys.has(key));
    if (missingKeys.length > 0) {
      throw new BadRequestException(`Unknown permissions: ${missingKeys.join(', ')}`);
    }

    const role = await this.prisma.role.create({
      data: {
        tenantId: dto.tenantId,
        name: dto.name,
        description: dto.description,
        permissions: {
          create: permissions.map((permission) => ({
            permissionId: permission.id,
          })),
        },
      },
      include: { permissions: { include: { permission: true } } },
    });

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'role.created',
      entity: 'Role',
      entityId: role.id,
      metadata: { name: role.name, permissions: dto.permissionKeys },
    });
    return role;
  }
}
