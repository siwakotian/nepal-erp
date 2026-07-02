import { Injectable } from '@nestjs/common';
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
    const license = await this.prisma.tenantLicense.create({
      data: {
        tenantId: dto.tenantId,
        planId: dto.planId,
        startsAt: new Date(dto.startsAt),
        expiresAt: new Date(dto.expiresAt),
      },
    });
    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'license.assigned',
      entity: 'TenantLicense',
      entityId: license.id,
    });
    return license;
  }
}
