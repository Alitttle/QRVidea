import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { CosCoreModule } from '../cos/cos-core.module';
import { CosService } from '../cos/cos.service';
import { StorageModule } from '../storage/storage.module';
import { MaterialModule } from './material.module';

describe('MaterialModule', () => {
  it('通过 CosCoreModule 注入 CosService，从而带上 StorageProviderFactory', () => {
    const imports: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.IMPORTS, MaterialModule) ?? [];
    const providers: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.PROVIDERS, MaterialModule) ?? [];

    expect(imports).toContain(CosCoreModule);
    expect(providers).not.toContain(CosService);

    const storageImports: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.IMPORTS, CosCoreModule) ?? [];
    const exported: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.EXPORTS, CosCoreModule) ?? [];
    expect(storageImports).toContain(StorageModule);
    expect(exported).toContain(CosService);
  });
});
