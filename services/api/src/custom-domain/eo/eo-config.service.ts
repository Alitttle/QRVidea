import { Injectable } from '@nestjs/common';
import config from '../../config';

export interface EoConfig {
  zoneId: string;
  targetName: string;
  secretId: string;
  secretKey: string;
}

@Injectable()
export class EoConfigService {
  getConfig(): EoConfig {
    return config.eoConfig;
  }

  isZoneConfigured(): boolean {
    return Boolean(this.getConfig().zoneId?.trim());
  }

  areCredentialsConfigured(): boolean {
    const { secretId, secretKey } = this.getConfig();
    return Boolean(secretId?.trim() && secretKey?.trim());
  }

  assertZoneConfigured(): void {
    if (!this.isZoneConfigured()) {
      throw new Error('EO_ZONE_ID_NOT_CONFIGURED');
    }
  }

  getWatchDomainFallback(): string {
    try {
      const url = new URL(config.watchDomain);
      return url.host;
    } catch {
      return 'watch.52player.net';
    }
  }
}
