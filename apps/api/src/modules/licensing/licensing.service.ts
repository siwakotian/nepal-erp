import { BadRequestException, Injectable } from '@nestjs/common';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { AssignLicenseDto } from './dto/assign-license.dto';

@Injectable()
export class LicensingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  plans() {
    return this.prisma.licensePlan.findMany();
  }

  async assign(dto: AssignLicenseDto, actorId?: string) {
    const startsAt = new Date(dto.startsAt);
    const expiresAt = new Date(dto.expiresAt);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(expiresAt.getTime())) {
      throw new BadRequestException('License dates are invalid');
    }
    if (startsAt >= expiresAt) throw new BadRequestException('License expiry date must be after start date');

    const [tenant, plan] = await Promise.all([
      this.prisma.tenant.findUnique({ where: { id: dto.tenantId }, select: { id: true } }),
      this.prisma.licensePlan.findUnique({ where: { id: dto.planId } }),
    ]);
    if (!tenant) throw new BadRequestException('Company not found');
    if (!plan) throw new BadRequestException('License plan not found');

    const [activeUsers, activeBranches, activePosTerminals] = await Promise.all([
      this.prisma.user.count({ where: { tenantId: dto.tenantId, active: true, isSuperadmin: false } }),
      this.prisma.branch.count({ where: { tenantId: dto.tenantId, active: true } }),
      this.prisma.posTerminal.count({ where: { tenantId: dto.tenantId, active: true } }),
    ]);
    if (activeUsers > plan.userLimit) {
      throw new BadRequestException(`Active users ${activeUsers} exceed plan limit ${plan.userLimit}`);
    }
    if (activeBranches > plan.branchLimit) {
      throw new BadRequestException(`Active branches ${activeBranches} exceed plan limit ${plan.branchLimit}`);
    }
    if (activePosTerminals > plan.posTerminalLimit) {
      throw new BadRequestException(`Active POS terminals ${activePosTerminals} exceed plan limit ${plan.posTerminalLimit}`);
    }

    const license = await this.prisma.$transaction(async (tx) => {
      await tx.tenantLicense.updateMany({
        where: { tenantId: dto.tenantId, status: { in: ['ACTIVE', 'GRACE'] } },
        data: { status: 'SUSPENDED' },
      });
      return tx.tenantLicense.create({
        data: {
          tenantId: dto.tenantId,
          planId: dto.planId,
          startsAt,
          expiresAt,
          renewedAt: new Date(),
        },
      });
    });
    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'license.assigned',
      entity: 'TenantLicense',
      entityId: license.id,
      metadata: { plan: plan.name },
    });
    return license;
  }
}
