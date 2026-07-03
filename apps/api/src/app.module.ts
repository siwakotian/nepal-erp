import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CommonModule } from './common/common.module';
import { AccountingModule } from './modules/accounting/accounting.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { CrmModule } from './modules/crm/crm.module';
import { HrmsModule } from './modules/hrms/hrms.module';
import { HealthModule } from './modules/health/health.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { LicensingModule } from './modules/licensing/licensing.module';
import { ModulesControlModule } from './modules/modules-control/modules-control.module';
import { PermissionsModule } from './modules/permissions/permissions.module';
import { PosModule } from './modules/pos/pos.module';
import { PayrollModule } from './modules/payroll/payroll.module';
import { ReportsModule } from './modules/reports/reports.module';
import { RolesModule } from './modules/roles/roles.module';
import { SchoolModule } from './modules/school/school.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { UsersModule } from './modules/users/users.module';
import { DatabaseModule } from './database/database.module';
import { HospitalModule } from './modules/hospital/hospital.module';
import { RestaurantModule } from './modules/restaurant/restaurant.module';
import { RetailModule } from './modules/retail/retail.module';
import { ConstructionModule } from './modules/construction/construction.module';
import { LegalModule } from './modules/legal/legal.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: { url: config.get<string>('REDIS_URL', 'redis://localhost:6379') },
      }),
    }),
    DatabaseModule,
    CommonModule,
    HealthModule,
    CalendarModule,
    AuditModule,
    AuthModule,
    TenantsModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    LicensingModule,
    ModulesControlModule,
    AccountingModule,
    InventoryModule,
    PosModule,
    HrmsModule,
    PayrollModule,
    CrmModule,
    ReportsModule,
    SchoolModule,
    HospitalModule,
    RestaurantModule,
    RetailModule,
    ConstructionModule,
    LegalModule,
  ],
})
export class AppModule {}
