import { Injectable } from '@nestjs/common';
import config from '../config';
import { StorageProvider } from './storage-provider.interface';
import { TencentCosProvider } from './tencent-cos.provider';
import { RustfsProvider } from './rustfs.provider';

@Injectable()
export class StorageProviderFactory {
  private provider: StorageProvider | null = null;

  getProvider(): StorageProvider {
    if (this.provider) {
      return this.provider;
    }
    if (config.deployMode === 'private') {
      this.provider = new RustfsProvider();
    } else {
      this.provider = new TencentCosProvider();
    }
    return this.provider;
  }
}
