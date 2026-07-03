import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { LicenseStatusService } from './services/license-status.service';

@Global()
@Module({
  imports: [DatabaseModule],
  providers: [LicenseStatusService],
  exports: [LicenseStatusService],
})
export class CommonModule {}
