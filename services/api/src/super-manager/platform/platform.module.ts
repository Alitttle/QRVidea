import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlatformDashboardController } from './controllers/dashboard.controller';
import { PlatformAccountsController } from './controllers/accounts.controller';
import { PlatformHealthController } from './controllers/health.controller';
import { PlatformAssetsController } from './controllers/assets.controller';
import { PlatformPlanUsageController } from './controllers/plan-usage.controller';
import { PlatformAuditController } from './controllers/audit.controller';
import { PlatformRiskSignalsController } from './controllers/risk-signals.controller';
import { HealthRuleEngine } from './services/health-rule.engine';
import { PlatformAccountService } from './services/platform-account.service';
import { SuperAuditAlert } from './entities/super-audit-alert.entity';
import { SuperAuditSyncMeta } from './entities/super-audit-sync-meta.entity';
import { PlatformOverviewService } from './services/platform-overview.service';
import { PlatformAuditService } from './services/platform-audit.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SuperAuditAlert, SuperAuditSyncMeta], 'default'),
  ],
  controllers: [
    PlatformDashboardController,
    PlatformAccountsController,
    PlatformHealthController,
    PlatformAssetsController,
    PlatformPlanUsageController,
    PlatformAuditController,
    PlatformRiskSignalsController,
  ],
  providers: [
    HealthRuleEngine,
    PlatformAccountService,
    PlatformOverviewService,
    PlatformAuditService,
  ],
  exports: [
    HealthRuleEngine,
    PlatformAccountService,
    PlatformOverviewService,
    PlatformAuditService,
  ],
})
export class PlatformModule {}
