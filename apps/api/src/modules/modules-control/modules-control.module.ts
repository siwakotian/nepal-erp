import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { ModulesControlController } from './modules-control.controller';
import { ModulesControlService } from './modules-control.service';

@Module({
  imports: [AuditModule],
  controllers: [ModulesControlController],
  providers: [ModulesControlService],
  exports: [ModulesControlService],
})
export class ModulesControlModule {}
