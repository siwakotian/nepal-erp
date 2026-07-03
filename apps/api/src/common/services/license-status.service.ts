import { Injectable } from '@nestjs/common';
import { LicenseStatus, TenantLicense } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

type LicenseWithPlan = TenantLicense & {
  plan: {
    gracePeriodDays: number;
  };
};

@Injectable()
export class LicenseStatusService {
  constructor(private readonly prisma: PrismaService) {}

  statusFor(license: LicenseWithPlan, now = new Date()): LicenseStatus {
    if (license.expiresAt > now) return LicenseStatus.ACTIVE;

    const graceUntil = new Date(license.expiresAt);
    graceUntil.setDate(graceUntil.getDate() + license.plan.gracePeriodDays);
    return graceUntil > now ? LicenseStatus.GRACE : LicenseStatus.EXPIRED;
  }

  async refreshLicense(license: LicenseWithPlan, now = new Date()) {
    const nextStatus = this.statusFor(license, now);
    if (license.status === nextStatus) return license;
    return this.prisma.tenantLicense.update({
      where: { id: license.id },
      data: { status: nextStatus },
      include: { plan: true },
    });
  }

  async refreshTenantLicenses(tenantId: string, now = new Date()) {
    const licenses = await this.prisma.tenantLicense.findMany({
      where: { tenantId, status: { in: [LicenseStatus.ACTIVE, LicenseStatus.GRACE] } },
      include: { plan: true },
    });

    for (const license of licenses) {
      await this.refreshLicense(license, now);
    }
  }
}
