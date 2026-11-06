import { Module } from '@nestjs/common';
import { StorageProviderFactory } from './storage-provider.factory';
import { TencentCosProvider } from './tencent-cos.provider';

@Module({
  providers: [StorageProviderFactory, TencentCosProvider],
  exports: [StorageProviderFactory, TencentCosProvider],
})
export class StorageModule {}
