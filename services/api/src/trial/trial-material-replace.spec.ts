jest.mock('../video-column/watch-learning-material-cache', () => ({
  clearWatchLearningMaterialCacheForMaterial: jest
    .fn()
    .mockResolvedValue(undefined),
}));
import { MaterialService } from '../material/material.service';
import { MaterialType } from '../material/entity/material.entity';
import config from '../config';

describe('private material replacement completion and trial accounting', () => {
  const originalMode = config.deployMode;
  const service = Object.create(MaterialService.prototype) as MaterialService;
  const material = {
    materialId: 'file1',
    userid: 'owner',
    type: MaterialType.PDF,
    status: 'success',
    fileUrl:
      'https://storage.test/vod-material/owner/uploadmaterial/original.pdf',
    fileSize: 1000,
    originalFilename: 'original.pdf',
  };
  const repository = {
    findOne: jest.fn(),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const cos = {
    parseMaterialObjectKey: jest.fn(),
    headMaterialObjectSize: jest.fn(),
    replaceMaterialObject: jest.fn(),
    deleteMaterialObject: jest.fn(),
    getMaterialReplaceUpload: jest.fn(),
  };
  const trial = {
    isTrial: jest.fn(),
    reserveUpload: jest.fn(),
    releaseUpload: jest.fn(),
  };
  const tempKey =
    'owner/uploadmaterial/20261111/replace-tmp/file1-id/replacement.pdf';
  const body = { tempKey, fileName: 'guía.pdf', fileSize: 1 };
  beforeEach(() => {
    jest.clearAllMocks();
    config.deployMode = 'private';
    repository.findOne.mockResolvedValue(material);
    cos.parseMaterialObjectKey.mockReturnValue(
      'owner/uploadmaterial/original.pdf',
    );
    cos.headMaterialObjectSize.mockResolvedValue(2000);
    cos.replaceMaterialObject.mockResolvedValue(undefined);
    trial.isTrial.mockResolvedValue(true);
    Object.assign(service, {
      materialRepository: repository,
      cosService: cos,
      trialService: trial,
      generateUniqueTitle: async () => 'guía',
      clearSpaceResourceCache: jest.fn(),
      purgeMaterialWatchPages: jest.fn(),
      spaceStatManager: { updateSpaceStat: jest.fn() },
      materialCdnService: { enqueue: jest.fn() },
    });
  });
  afterAll(() => {
    config.deployMode = originalMode;
  });

  it('keeps the stable URL and settles server-proven bytes after a successful copy', async () => {
    expect(
      (await service.replaceMaterialSuccess('file1', 'owner', body)).success,
    ).toBe(true);
    expect(cos.replaceMaterialObject).toHaveBeenCalledWith(
      tempKey,
      'owner/uploadmaterial/original.pdf',
    );
    expect(trial.reserveUpload).toHaveBeenCalledWith('owner', 'file1', 2000);
    expect(trial.releaseUpload).toHaveBeenCalledWith('owner', 'file1', 2000);
    expect(repository.update).toHaveBeenCalledWith(
      { materialId: 'file1' },
      expect.objectContaining({ fileSize: 2000 }),
    );
    expect(repository.update.mock.calls[0][1]).not.toHaveProperty('fileUrl');
    expect(cos.deleteMaterialObject).toHaveBeenCalledWith(tempKey);
  });

  it('does not free old bytes before a shrinking copy finishes', async () => {
    cos.headMaterialObjectSize.mockResolvedValue(300);
    expect(
      (await service.replaceMaterialSuccess('file1', 'owner', body)).success,
    ).toBe(true);
    expect(trial.reserveUpload).toHaveBeenCalledWith('owner', 'file1', 1000);
    expect(trial.releaseUpload).toHaveBeenCalledWith('owner', 'file1', 300);
  });

  it('restores old accounting and does not change metadata on copy failure', async () => {
    cos.replaceMaterialObject.mockRejectedValue(new Error('copy failed'));
    expect(
      (await service.replaceMaterialSuccess('file1', 'owner', body)).success,
    ).toBe(false);
    expect(trial.releaseUpload).toHaveBeenCalledWith('owner', 'file1', 1000);
    expect(repository.update).not.toHaveBeenCalled();
    expect(cos.deleteMaterialObject).toHaveBeenCalledWith(tempKey);
  });

  it.each([null, 101 * 1024 ** 2])(
    'rejects unverifiable or oversized objects before changing quotas: %s',
    async (bytes) => {
      cos.headMaterialObjectSize.mockResolvedValue(bytes);
      expect(
        (await service.replaceMaterialSuccess('file1', 'owner', body)).success,
      ).toBe(false);
      expect(trial.reserveUpload).not.toHaveBeenCalled();
      expect(cos.replaceMaterialObject).not.toHaveBeenCalled();
      expect(repository.update).not.toHaveBeenCalled();
    },
  );

  it('rejects a foreign target before HEAD or copying', async () => {
    cos.parseMaterialObjectKey.mockReturnValue(
      'other/uploadmaterial/original.pdf',
    );
    expect(
      (await service.replaceMaterialSuccess('file1', 'owner', body)).success,
    ).toBe(false);
    expect(cos.headMaterialObjectSize).not.toHaveBeenCalled();
    expect(cos.replaceMaterialObject).not.toHaveBeenCalled();
  });

  it('passes the trial file limit into the replacement grant', async () => {
    cos.getMaterialReplaceUpload.mockResolvedValue({ success: true });
    await service.getMaterialReplaceCredential('file1', 'owner');
    expect(cos.getMaterialReplaceUpload).toHaveBeenCalledWith(
      expect.objectContaining({ maxBytes: 100 * 1024 ** 2 }),
    );
  });
});
