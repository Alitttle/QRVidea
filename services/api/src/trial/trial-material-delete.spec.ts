import { MaterialService } from '../material/material.service';
import { MaterialType } from '../material/entity/material.entity';

describe('deleted material trial reservations', () => {
  let service: MaterialService;
  let rows: any[];
  let repository: { find: jest.Mock; save: jest.Mock };
  let trial: { releaseUpload: jest.Mock };

  beforeEach(() => {
    rows = [{ materialId: 'pdf', userid: 'owner', type: MaterialType.PDF, status: 'success', fileSize: 2048 }];
    repository = {
      find: jest.fn(async () => rows.map(row => ({ ...row }))),
      save: jest.fn(async next => { rows = next.map(row => ({ ...row })); return next; }),
    };
    trial = { releaseUpload: jest.fn().mockResolvedValue(undefined) };
    service = Object.create(MaterialService.prototype);
    Object.assign(service, {
      materialRepository: repository,
      trialService: trial,
      spaceStatManager: { updateSpaceStat: jest.fn().mockResolvedValue(undefined) },
      cacheManagerService: { clearResourceItemStateCache: jest.fn().mockResolvedValue(undefined) },
    });
  });

  it('reclaims logical file bytes only after a non-video material has been deleted', async () => {
    trial.releaseUpload.mockImplementation(async () => { expect(rows[0].status).toBe('deleted'); });
    const result = await service.deleteMaterial('owner', { materialIds: ['pdf'] });
    expect(result.success).toBe(true);
    expect(trial.releaseUpload).toHaveBeenCalledWith('owner', 'pdf');
  });

  it('does not release video source bytes when only removing its material-library row', async () => {
    rows = [{ ...rows[0], materialId: 'video-material', type: MaterialType.VIDEO }];
    const result = await service.deleteMaterial('owner', { materialIds: ['video-material'] });
    expect(result.success).toBe(true);
    expect(trial.releaseUpload).not.toHaveBeenCalled();
  });

  it('keeps bytes reserved if the database cannot persist deletion', async () => {
    repository.save.mockRejectedValue(new Error('database unavailable'));
    await expect(service.deleteMaterial('owner', { materialIds: ['pdf'] })).rejects.toThrow('database unavailable');
    expect(trial.releaseUpload).not.toHaveBeenCalled();
  });

  it('keeps bytes reserved when a referenced material requires confirmation', async () => {
    Object.assign(service, { learningMaterialRepository: {
      find: jest.fn().mockResolvedValue([{ materialId: 'pdf', columnId: 1, videoColumn: { columnName: 'Guide' } }]),
    } });
    const result = await service.deleteMaterial('owner', { materialIds: ['pdf'] });
    expect(result.success).toBe(false);
    expect(repository.save).not.toHaveBeenCalled();
    expect(trial.releaseUpload).not.toHaveBeenCalled();
  });

  it('can finish ledger cleanup on retry after the row was already deleted', async () => {
    trial.releaseUpload.mockRejectedValueOnce(new Error('ledger unavailable'));
    await expect(service.deleteMaterial('owner', { materialIds: ['pdf'] })).rejects.toThrow('ledger unavailable');
    expect(rows[0].status).toBe('deleted');
    trial.releaseUpload.mockResolvedValue(undefined);
    await service.deleteMaterial('owner', { materialIds: ['pdf'] });
    expect(trial.releaseUpload).toHaveBeenCalledTimes(2);
    expect(trial.releaseUpload).toHaveBeenLastCalledWith('owner', 'pdf');
  });
});
