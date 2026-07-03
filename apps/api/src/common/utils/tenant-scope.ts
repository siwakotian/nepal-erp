import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { RequestUser } from '../types/request-user';

export function resolveTenantScope(user: RequestUser, requestedTenantId?: string) {
  const tenantId = requestedTenantId?.trim();

  if (user.isSuperadmin) {
    if (!tenantId) throw new BadRequestException('Tenant is required');
    return tenantId;
  }

  if (!user.tenantId) throw new ForbiddenException('Tenant access is required');
  if (tenantId && tenantId !== user.tenantId) throw new ForbiddenException('Cannot access another tenant');
  return user.tenantId;
}

export function scopeTenantDto<T extends { tenantId: string }>(user: RequestUser, dto: T): T {
  return { ...dto, tenantId: resolveTenantScope(user, dto.tenantId) };
}

export function tenantScopeForIdAction(user: RequestUser) {
  if (user.isSuperadmin) return undefined;
  if (!user.tenantId) throw new ForbiddenException('Tenant access is required');
  return user.tenantId;
}

export function assertSuperadmin(user: RequestUser) {
  if (!user.isSuperadmin) throw new ForbiddenException('Superadmin access is required');
}
