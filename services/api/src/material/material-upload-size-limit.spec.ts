/**
 * R-F2 验收契约测试 —— 上传侧（`uploadMaterialSuccess`）以 OSS 对象真实大小强制上限。
 *
 * 契约来源：docs/execution-plan.md 末尾「## 评审修复（R-F2，2026-10-08，Operator 圈定）」（唯一真源）。
 *
 * 锁住的契约：
 *   ① 真实大小 `> resolveMaterialMaxFileSize(type)` → 走既有 `finalizeMaterialUploadFailure`
 *      （素材置 error + 移出上传心跳 + 日志）+ `fail`，且**不上报空间**；
 *   ② 正常 → 用真实大小写 `file_size`，空间上报用真实值（不再信客户端创建时上报的 `fileSize`）；
 *   ③ `head` 失败（抛 / 返回 null）→ **不阻塞**：记日志、按既有行为（素材原 fileSize）继续上传成功。
 *
 * 真实大小由 `AliOssService.headObjectSize(bucket, objectKey)` 提供（R-F2 新增）。
 */
import { MaterialService } from './material.service';
import { MaterialType } from './entity/material.entity';
import { BUCKETS } from '../ali-oss/ali-oss-bucket';
import {
  MATERIAL_MAX_FILE_SIZE,
  resolveMaterialMaxFileSize,
} from '../cos/cos.service';
import config from '../config';

const USER = 'cc-user-1';
const MID = '11111111-1111-4111-8111-111111111111';
const OBJECT_KEY = `${USER}/uploadmaterial/20260101/${MID}.pdf`;
const FILE_URL = `https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/${OBJECT_KEY}`;

const PDF_LIMIT = MATERIAL_MAX_FILE_SIZE.pdf;

describe('MaterialService 上传侧素材大小上限（R-F2）', () => {
  const originalMode = config.deployMode;
  let service: MaterialService;
  let materialRepository: {
    findOne: jest.Mock;
    update: jest.Mock;
  };
  let redis: { zrem: jest.Mock };
  let spaceStatManager: { updateSpaceStat: jest.Mock };
  let aliOssService: { headObjectSize: jest.Mock; delete: jest.Mock };
  let censorService: { pornIdentify: jest.Mock };

  const buildMaterial = (over: Record<string, unknown> = {}) => ({
    materialId: MID,
    userid: USER,
    type: MaterialType.PDF,
    status: 'preuploading',
    fileSize: 100,
    originalFilename: 'old.pdf',
    fileUrl: '',
    ...over,
  });

  const callUpload = () =>
    service.uploadMaterialSuccess(USER, {
      materialId: MID,
      fileUrl: FILE_URL,
    } as never);

  beforeEach(() => {
    // This suite retains the cloud HEAD fallback contract. Private mode fails closed elsewhere.
    config.deployMode = 'cloud';
    materialRepository = {
      findOne: jest.fn().mockResolvedValue(buildMaterial()),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    redis = { zrem: jest.fn().mockResolvedValue(1) };
    spaceStatManager = { updateSpaceStat: jest.fn().mockResolvedValue(null) };
    aliOssService = {
      headObjectSize: jest.fn().mockResolvedValue(777),
      delete: jest.fn().mockResolvedValue(true),
    };
    censorService = { pornIdentify: jest.fn().mockResolvedValue(true) };

    service = new MaterialService(
      materialRepository as never,
      {} as never,
      redis as never,
      {} as never,
      {} as never,
      spaceStatManager as never,
      {} as never,
      aliOssService as never,
      { clearResourceItemStateCache: jest.fn() } as never,
    );
  });
  afterEach(() => {
    config.deployMode = originalMode;
  });

  // ------------------------------------------------------------------
  // ① 超限拒绝
  // ------------------------------------------------------------------
  it('真实大小超过上限 → finalizeMaterialUploadFailure（status=error + 移出心跳）+ fail，且不上报空间', async () => {
    aliOssService.headObjectSize.mockResolvedValue(PDF_LIMIT + 1);

    const result = await callUpload();

    expect(result.success).toBe(false);
    expect(String(result.message)).toContain('大小限制');

    // head 用对象真实 key（从 fileUrl 解析），走素材桶
    expect(aliOssService.headObjectSize).toHaveBeenCalledWith(
      BUCKETS.CUPLAYER_MATERIAL,
      OBJECT_KEY,
    );

    // 既有失败收尾：素材置 error、移出上传心跳
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: MID, userid: USER, status: 'preuploading' },
      expect.objectContaining({ status: 'error' }),
    );
    expect(redis.zrem).toHaveBeenCalled();

    // 未成功 → 不上报空间、不置 success
    expect(spaceStatManager.updateSpaceStat).not.toHaveBeenCalled();
    expect(materialRepository.update).not.toHaveBeenCalledWith(
      { materialId: MID, userid: USER, status: 'preuploading' },
      expect.objectContaining({ status: 'success' }),
    );
  });

  it('image 超限同样拒绝（不走鉴黄成功即放行）', async () => {
    materialRepository.findOne.mockResolvedValue(
      buildMaterial({ type: MaterialType.IMAGE, fileSize: 10 }),
    );
    const imageKey = `${USER}/uploadmaterial/20260101/${MID}.png`;
    aliOssService.headObjectSize.mockResolvedValue(
      resolveMaterialMaxFileSize('image') + 1,
    );

    const result = await service.uploadMaterialSuccess(USER, {
      materialId: MID,
      fileUrl: `https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/${imageKey}`,
    } as never);

    expect(result.success).toBe(false);
    expect(String(result.message)).toContain('大小限制');
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: MID, userid: USER, status: 'preuploading' },
      expect.objectContaining({ status: 'error' }),
    );
    expect(spaceStatManager.updateSpaceStat).not.toHaveBeenCalled();
  });

  it('真实大小正好等于上限 → 允许（边界：只拒绝 > 上限）', async () => {
    aliOssService.headObjectSize.mockResolvedValue(PDF_LIMIT);

    const result = await callUpload();

    expect(result.success).toBe(true);
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: MID, userid: USER, status: 'preuploading' },
      expect.objectContaining({ status: 'success' }),
    );
  });

  // ------------------------------------------------------------------
  // ② 正常：真实大小入账
  // ------------------------------------------------------------------
  it('正常 → 用真实大小写 file_size，空间上报真实值（不信客户端上报的 fileSize）', async () => {
    aliOssService.headObjectSize.mockResolvedValue(777);

    const result = await callUpload();

    expect(result.success).toBe(true);
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: MID, userid: USER, status: 'preuploading' },
      expect.objectContaining({
        status: 'success',
        fileUrl: FILE_URL,
        fileSize: 777,
      }),
    );
    expect(spaceStatManager.updateSpaceStat).toHaveBeenCalledWith(
      expect.objectContaining({ userid: USER, diskspace: 777 }),
      0,
    );
  });

  // ------------------------------------------------------------------
  // ③ head 失败降级：不阻塞
  // ------------------------------------------------------------------
  it('head 抛异常 → 不阻塞：上传仍成功，空间按既有行为（素材 fileSize）上报', async () => {
    aliOssService.headObjectSize.mockRejectedValue(new Error('head boom'));

    const result = await callUpload();

    expect(result.success).toBe(true);
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: MID, userid: USER, status: 'preuploading' },
      expect.objectContaining({ status: 'success' }),
    );
    expect(spaceStatManager.updateSpaceStat).toHaveBeenCalledWith(
      expect.objectContaining({ userid: USER, diskspace: 100 }),
      0,
    );
    expect(materialRepository.update).not.toHaveBeenCalledWith(
      { materialId: MID },
      expect.objectContaining({ status: 'error' }),
    );
  });

  it('head 返回 null → 不阻塞：上传仍成功（降级不是失败）', async () => {
    aliOssService.headObjectSize.mockResolvedValue(null);

    const result = await callUpload();

    expect(result.success).toBe(true);
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: MID, userid: USER, status: 'preuploading' },
      expect.objectContaining({ status: 'success' }),
    );
    expect(spaceStatManager.updateSpaceStat).toHaveBeenCalled();
  });
});
