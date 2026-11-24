import { MaterialService } from '../material/material.service';
import { MaterialType } from '../material/entity/material.entity';
import config from '../config';
describe('trial private material completion validates storage facts', () => {
  const service = Object.create(MaterialService.prototype) as MaterialService;
  const materialRepository = {
    findOne: jest.fn(),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const cosService = {
    parseMaterialObjectKey: jest.fn(),
    headMaterialObjectSize: jest.fn(),
    getMaterialObjectUrl: jest.fn(),
  };
  const trialService = {
    isTrial: jest.fn().mockResolvedValue(true),
    reserveUpload: jest.fn(),
    releaseUpload: jest.fn(),
  };
  const initialMode = config.deployMode;
  beforeEach(() => {
    jest.clearAllMocks();
    config.deployMode = 'private';
    materialRepository.update.mockResolvedValue({ affected: 1 });
    cosService.parseMaterialObjectKey.mockReturnValue(
      'owner/uploadmaterial/file.pdf',
    );
    cosService.getMaterialObjectUrl.mockReturnValue(
      'https://configured-storage.test/vod-material/owner/uploadmaterial/file.pdf',
    );
    trialService.isTrial.mockResolvedValue(true);
    materialRepository.findOne.mockResolvedValue({
      materialId: 'file',
      userid: 'owner',
      status: 'preuploading',
      type: MaterialType.PDF,
      fileSize: 1,
    });
    Object.assign(service, {
      materialRepository,
      cosService,
      trialService,
      redis: { zrem: jest.fn() },
      spaceStatManager: { updateSpaceStat: jest.fn() },
      cacheManagerService: { clearResourceItemStateCache: jest.fn() },
    });
  });
  afterAll(() => {
    config.deployMode = initialMode;
  });
  it('reads actual private bucket size and charges the actual bytes', async () => {
    cosService.headMaterialObjectSize.mockResolvedValue(2048);
    const result = await service.uploadMaterialSuccess('owner', {
      materialId: 'file',
      fileUrl:
        'https://example.test/vod-material/owner/uploadmaterial/file.pdf',
    });
    expect(result.success).toBe(true);
    expect(cosService.headMaterialObjectSize).toHaveBeenCalledWith(
      'owner/uploadmaterial/file.pdf',
    );
    expect(trialService.reserveUpload).toHaveBeenCalledWith(
      'owner',
      'file',
      2048,
    );
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: 'file', userid: 'owner', status: 'preuploading' },
      expect.objectContaining({ fileSize: 2048 }),
    );
  });
  it('does not publish a trial file when HEAD cannot prove its size', async () => {
    cosService.headMaterialObjectSize.mockResolvedValue(null);
    const result = await service.uploadMaterialSuccess('owner', {
      materialId: 'file',
      fileUrl: 'https://example.test/file.pdf',
    });
    expect(result.success).toBe(false);
    expect(materialRepository.update).not.toHaveBeenCalled();
    expect(trialService.reserveUpload).not.toHaveBeenCalled();
  });

  it('also rejects missing storage objects for paid accounts', async () => {
    trialService.isTrial.mockResolvedValue(false);
    cosService.headMaterialObjectSize.mockResolvedValue(null);
    const result = await service.uploadMaterialSuccess('owner', {
      materialId: 'file',
      fileUrl: 'https://example.test/file.pdf',
    });
    expect(result.success).toBe(false);
    expect(materialRepository.update).not.toHaveBeenCalled();
  });

  it.each([
    null,
    'other/uploadmaterial/file.pdf',
    'owner-other/uploadmaterial/file.pdf',
    'owner/other/file.pdf',
  ])(
    'rejects an unowned or invalid material key %s before HEAD or writes',
    async (key) => {
      cosService.parseMaterialObjectKey.mockReturnValue(key);
      cosService.headMaterialObjectSize.mockResolvedValue(2048);
      const result = await service.uploadMaterialSuccess('owner', {
        materialId: 'file',
        fileUrl: 'https://example.test/file.pdf',
      });
      expect(result.success).toBe(false);
      expect(cosService.headMaterialObjectSize).not.toHaveBeenCalled();
      expect(materialRepository.update).not.toHaveBeenCalled();
      expect(trialService.reserveUpload).not.toHaveBeenCalled();
    },
  );

  it('stores the configured storage URL instead of trusting the callback host', async () => {
    cosService.headMaterialObjectSize.mockResolvedValue(2048);
    const result = await service.uploadMaterialSuccess('owner', {
      materialId: 'file',
      fileUrl:
        'https://untrusted.test/vod-material/owner/uploadmaterial/file.pdf',
    });
    expect(result.success).toBe(true);
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: 'file', userid: 'owner', status: 'preuploading' },
      expect.objectContaining({
        fileUrl:
          'https://configured-storage.test/vod-material/owner/uploadmaterial/file.pdf',
      }),
    );
  });

  it('does not restore a canceled or already finalized material when the status changed during HEAD', async () => {
    cosService.headMaterialObjectSize.mockResolvedValue(2048);
    materialRepository.update.mockResolvedValue({ affected: 0 });
    materialRepository.findOne
      .mockResolvedValueOnce({ materialId: 'file', userid: 'owner', status: 'preuploading', type: MaterialType.PDF, fileSize: 1 })
      .mockResolvedValueOnce({ status: 'deleted' });
    const result = await service.uploadMaterialSuccess('owner', {
      materialId: 'file',
      fileUrl: 'https://example.test/vod-material/owner/uploadmaterial/file.pdf',
    });
    expect(result.success).toBe(false);
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: 'file', userid: 'owner', status: 'preuploading' },
      expect.objectContaining({ status: 'success' }),
    );
    expect((service as any).spaceStatManager.updateSpaceStat).not.toHaveBeenCalled();
    expect((service as any).redis.zrem).not.toHaveBeenCalled();
    expect(trialService.releaseUpload).toHaveBeenCalledWith('owner', 'file');
  });

  it('does not release another successful completion reservation', async () => {
    cosService.headMaterialObjectSize.mockResolvedValue(2048);
    materialRepository.update.mockResolvedValue({ affected: 0 });
    materialRepository.findOne
      .mockResolvedValueOnce({ materialId: 'file', userid: 'owner', status: 'preuploading', type: MaterialType.PDF, fileSize: 1 })
      .mockResolvedValueOnce({ status: 'success' });
    const result = await service.uploadMaterialSuccess('owner', { materialId: 'file', fileUrl: 'https://example.test/vod-material/owner/uploadmaterial/file.pdf' });
    expect(result.success).toBe(false);
    expect(trialService.releaseUpload).not.toHaveBeenCalled();
  });
});
