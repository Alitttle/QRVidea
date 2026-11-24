import { MaterialService } from './material.service';
import { MaterialStatus, MaterialType } from './entity/material.entity';
import { UPLOADING_MATERIAL_LIST } from '../common/redisStaticVal';
import config from '../config';

describe('material upload completion, cancellation and timeout races', () => {
  const userId = 'owner';
  const originalMode = config.deployMode;
  let service: MaterialService;
  let rows: Map<string, any>;
  let repository: { findOne: jest.Mock; find: jest.Mock; update: jest.Mock; save: jest.Mock };
  let redis: { zrangebyscore: jest.Mock; zrem: jest.Mock };
  let trial: { isTrial: jest.Mock; releaseUpload: jest.Mock };

  const add = (id: string, status: MaterialStatus = 'preuploading') => {
    rows.set(id, { materialId: id, userid: userId, status, type: MaterialType.PDF, fileSize: 1024 });
  };
  const member = (materialId: string) => JSON.stringify({ userId, materialId });
  const matches = (row: any, where: any) => Object.entries(where).every(([key, value]) => {
    const accepted = (value as any)?.value;
    return Array.isArray(accepted) ? accepted.includes(row[key]) : row[key] === value;
  });

  beforeEach(() => {
    config.deployMode = 'private';
    rows = new Map();
    repository = {
      findOne: jest.fn(async ({ where }) => {
        const row = [...rows.values()].find(value => matches(value, where));
        return row ? { ...row } : null;
      }),
      find: jest.fn(async ({ where }) => [...rows.values()].filter(row => matches(row, where)).map(row => ({ ...row }))),
      update: jest.fn(async (where, values) => {
        let affected = 0;
        for (const row of rows.values()) {
          if (matches(row, where)) { Object.assign(row, values); affected++; }
        }
        return { affected };
      }),
      save: jest.fn(async row => { rows.set(row.materialId, { ...row }); return row; }),
    };
    redis = { zrangebyscore: jest.fn().mockResolvedValue([]), zrem: jest.fn().mockResolvedValue(1) };
    trial = { isTrial: jest.fn().mockResolvedValue(true), releaseUpload: jest.fn().mockResolvedValue(undefined) };
    service = Object.create(MaterialService.prototype);
    Object.assign(service, { materialRepository: repository, redis, trialService: trial });
  });
  afterEach(() => { config.deployMode = originalMode; });

  it.each(['success', 'deleted', 'error'] as MaterialStatus[])('ignores a stale timeout for a %s material without freeing its bytes', async status => {
    add('file', status);
    redis.zrangebyscore.mockResolvedValue([member('file')]);
    await service.checkUploadingHeartbeat();
    expect(rows.get('file').status).toBe(status);
    expect(trial.releaseUpload).not.toHaveBeenCalled();
    expect(redis.zrem).toHaveBeenCalledWith(UPLOADING_MATERIAL_LIST, member('file'));
  });

  it('times out an unfinished upload and releases its reservation once across two workers', async () => {
    add('file');
    redis.zrangebyscore.mockResolvedValue([member('file')]);
    await Promise.all([service.checkUploadingHeartbeat(), service.checkUploadingHeartbeat()]);
    expect(rows.get('file').status).toBe('error');
    expect(trial.releaseUpload).toHaveBeenCalledTimes(1);
    expect(trial.releaseUpload).toHaveBeenCalledWith(userId, 'file');
  });

  it('discards malformed timeout members without updating any material', async () => {
    add('file');
    const invalid = ['invalid json', '{}', '{"userId":"owner"}', '{"userId":"owner","materialId":null}'];
    redis.zrangebyscore.mockResolvedValue(invalid);
    await service.checkUploadingHeartbeat();
    expect(rows.get('file').status).toBe('preuploading');
    expect(repository.update).not.toHaveBeenCalled();
    expect(trial.releaseUpload).not.toHaveBeenCalled();
    for (const item of invalid) expect(redis.zrem).toHaveBeenCalledWith(UPLOADING_MATERIAL_LIST, item);
  });

  it.each(['success', 'deleted'] as MaterialStatus[])('does not overwrite %s committed after a failure callback read', async status => {
    add('file');
    repository.findOne.mockImplementationOnce(async () => {
      const snapshot = { ...rows.get('file') };
      rows.get('file').status = status;
      return snapshot;
    });
    const result = await service.uploadMaterialFail(userId, { materialId: 'file', failReason: 'network' });
    expect(result.success).toBe(false);
    expect(rows.get('file').status).toBe(status);
    expect(trial.releaseUpload).not.toHaveBeenCalled();
  });

  it('accepts only one of two concurrent failure callbacks and releases bytes once', async () => {
    add('file');
    const results = await Promise.all([
      service.uploadMaterialFail(userId, { materialId: 'file' }),
      service.uploadMaterialFail(userId, { materialId: 'file' }),
    ]);
    expect(results.filter(result => result.success)).toHaveLength(1);
    expect(rows.get('file').status).toBe('error');
    expect(trial.releaseUpload).toHaveBeenCalledTimes(1);
  });

  it('cancels only unfinished rows in a batch when one upload completes after the initial read', async () => {
    add('finished'); add('active'); add('failed', 'error');
    const initialFind = repository.find.getMockImplementation()!;
    repository.find.mockImplementationOnce(async options => {
      const snapshots = await initialFind(options);
      rows.get('finished').status = 'success';
      return snapshots;
    });
    const result = await service.cancelMaterialUpload(userId, { materialIdList: ['finished', 'active', 'failed'] });
    expect(result.success).toBe(true);
    expect(rows.get('finished').status).toBe('success');
    expect(rows.get('active').status).toBe('deleted');
    expect(rows.get('failed').status).toBe('deleted');
    expect(trial.releaseUpload.mock.calls).toEqual([[userId, 'active'], [userId, 'failed']]);
  });

  it('reports cancellation lost to completion without freeing the completed file', async () => {
    add('file');
    repository.find.mockImplementationOnce(async () => {
      const snapshot = { ...rows.get('file') };
      rows.get('file').status = 'success';
      return [snapshot];
    });
    const result = await service.cancelMaterialUpload(userId, { materialIdList: ['file'] });
    expect(result.success).toBe(false);
    expect(rows.get('file').status).toBe('success');
    expect(trial.releaseUpload).not.toHaveBeenCalled();
  });

  it('releases a rejected oversized upload instead of retaining its initial reservation', async () => {
    add('file');
    Object.assign(service, { cosService: {
      parseMaterialObjectKey: () => 'owner/uploadmaterial/file.pdf',
      getMaterialObjectUrl: () => 'https://storage.test/vod-material/owner/uploadmaterial/file.pdf',
      headMaterialObjectSize: async () => 1024 ** 3,
    } });
    const result = await service.uploadMaterialSuccess(userId, {
      materialId: 'file', fileUrl: 'https://storage.test/vod-material/owner/uploadmaterial/file.pdf',
    });
    expect(result.success).toBe(false);
    expect(rows.get('file').status).toBe('error');
    expect(trial.releaseUpload).toHaveBeenCalledWith(userId, 'file');
  });
});
