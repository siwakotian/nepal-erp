export interface RequestUser {
  sub: string;
  tenantId?: string;
  email: string;
  isSuperadmin: boolean;
  permissions: string[];
}
