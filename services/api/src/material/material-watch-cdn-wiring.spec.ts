/**
 * #23526 装配契约：素材替换后必须能清到 cuplayer-watch 的素材预览页缓存。
 *
 * 背景：`MaterialService.replaceMaterialSuccess` 依赖 `WatchCdnPurgeService.purgeMaterialPages`，
 * 该依赖**不加 `@Optional()`**（漏装配要启动即报错，而不是静默跳过 → 页面永远停在替换前）。
 * 它横跨两个 Module，单元测试只 mock provider、抓不到 Module 装配错误，所以这里做源码级断言：
 *   - `MaterialModule` import `CdnModule`（`WatchCdnPurgeService` 的来源）；
 *   - `CdnModule` export `WatchCdnPurgeService`；
 *   - `CdnModule` import `ResourceCheckModule`，且后者 export `UnionUserManager`
 *     （EO 自定义域名目录刷新要先把 `material.userid`（ccUserId）映射成 unionid）。
 *
 * 断言口径：只锁「谁 import/export 谁」与「依赖是否必装配」，不锁实现细节。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from '@jest/globals';

const repoRoot = join(__dirname, '..', '..');
const read = (relativePath: string) =>
  readFileSync(join(repoRoot, relativePath), 'utf8');

const importsModule = (source: string, moduleName: string): boolean =>
  new RegExp(`\\bimports\\s*:[\\s\\S]*?\\b${moduleName}\\b`).test(source) ||
  new RegExp(
    `import\\s*\\{[^}]*\\b${moduleName}\\b[^}]*\\}\\s*from`,
  ).test(source);

const exportsModule = (source: string, providerName: string): boolean =>
  /exports\s*:\s*\[[\s\S]*?\]/.test(source) &&
  new RegExp(`exports\\s*:\\s*\\[[\\s\\S]*?\\b${providerName}\\b`).test(source);

describe('#23526 素材替换 → 观看页缓存清除 装配契约', () => {
  it('MaterialModule import CdnModule（否则 WatchCdnPurgeService 无法注入）', () => {
    const moduleSource = read('src/material/material.module.ts');

    assert.equal(
      importsModule(moduleSource, 'CdnModule'),
      true,
      'MaterialModule 必须 import CdnModule',
    );
  });

  it('CdnModule export WatchCdnPurgeService（跨模块可见）', () => {
    const moduleSource = read('src/cdn/cdn.module.ts');

    assert.equal(
      exportsModule(moduleSource, 'WatchCdnPurgeService'),
      true,
      'CdnModule 必须 export WatchCdnPurgeService',
    );
  });

  it('CdnModule import ResourceCheckModule 且 ResourceCheckModule export UnionUserManager', () => {
    assert.equal(
      importsModule(read('src/cdn/cdn.module.ts'), 'ResourceCheckModule'),
      true,
      'CdnModule 必须 import ResourceCheckModule（UnionUserManager 的来源）',
    );
    assert.equal(
      exportsModule(
        read('src/resource-check/resource-check.module.ts'),
        'UnionUserManager',
      ),
      true,
      'ResourceCheckModule 必须 export UnionUserManager',
    );
  });

  it('MaterialService 注入 watchCdnPurgeService（可选注入，但必须真的调用到）', () => {
    const serviceSource = read('src/material/material.service.ts');

    assert.match(
      serviceSource,
      /private readonly watchCdnPurgeService\??:\s*WatchCdnPurgeService/,
      'MaterialService 必须注入 watchCdnPurgeService',
    );
  });

  it('替换/删除都经统一入口清预览页缓存（materialId + 素材归属账号 ccUserId）', () => {
    const serviceSource = read('src/material/material.service.ts');

    // 统一入口：映射成 { materialId, ccUserId } 后调 purgeMaterialPages，且只对非 video 素材
    const helper = serviceSource.slice(
      serviceSource.indexOf('private async purgeMaterialWatchPages'),
    );
    assert.match(helper, /type !== MaterialType\.VIDEO/);
    assert.match(
      helper,
      /materialId:\s*m\.materialId,\s*ccUserId:\s*userId/,
      '必须把素材 id 与归属账号（ccUserId）传给 purgeMaterialPages',
    );
    assert.match(helper, /purgeMaterialPages\(targets\)/);

    const replaceBody = serviceSource.slice(
      serviceSource.indexOf('async replaceMaterialSuccess'),
    );
    assert.match(
      replaceBody,
      /await this\.purgeMaterialWatchPages\(userId,\s*\[material\],\s*'替换'\)/,
      '替换成功后必须清观看页缓存（否则页面信息停在替换前）',
    );

    const deleteBody = serviceSource.slice(
      serviceSource.indexOf('async deleteMaterial('),
    );
    assert.match(
      deleteBody,
      /purgeMaterialWatchPages\(userId,\s*activeMaterials,\s*'删除'\)/,
      '删除素材后必须清观看页缓存（否则已删素材的页面还能被扫码打开）',
    );

    const updateBody = serviceSource.slice(
      serviceSource.indexOf('async updateMaterial('),
    );
    assert.match(
      updateBody,
      /purgeMaterialWatchPages\(userId,\s*\[material\],\s*'更新'\)/,
      '改标题后必须清观看页缓存（预览页 <title>/h1 用素材 title）',
    );
  });
});
