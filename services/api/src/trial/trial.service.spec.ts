import { TrialService } from './trial.service';
import { TRIAL_LIMITS, emptyTrial, trialDeadline, trialExpired } from './trial-policy';
import config from '../config';

jest.mock('../config', () => ({
  __esModule: true,
  default: { deployMode: 'cloud', billingEnabled: true },
}));

function fixture() {
  const rows = new Map<string, any>();
  const user = { userId: 'owner', status: 'TRIAL', note: 'QRVEO_FREE_TRIAL', packagetypeId: 9000, createdTime: new Date('2026-11-01T00:00:00Z') };
  const key = (where: any) => `${where.userId}:${where.configKey}`;
  const find = ({ where }: any) => where.userId ? rows.get(key(where)) : [...rows.values()].find(row => row.configKey === where.configKey);
  const manager: any = {
    findOne: async (_entity: any, options: any) => structuredClone(find(options) || null),
    findOneOrFail: async (_entity: any, options: any) => { const row = find(options); if (!row) throw Error('missing row'); return structuredClone(row); },
    exists: async (_entity: any, options: any) => !!find(options),
    insert: async (_entity: any, row: any) => { if (rows.has(key(row))) throw Error('duplicate'); rows.set(key(row), structuredClone(row)); },
    save: async (_entity: any, row: any) => rows.set(key(row), structuredClone(row)),
    delete: async (_entity: any, where: any) => rows.delete(key(where)),
  };
  let previous = Promise.resolve();
  manager.transaction = (action: any) => {
    const result = previous.then(async () => {
      const snapshot = structuredClone(rows);
      try { return await action(manager); } catch (error) {
        rows.clear(); for (const [k, row] of snapshot) rows.set(k, row);
        throw error;
      }
    });
    previous = result.catch(() => undefined);
    return result;
  };
  const configs: any = {
    manager, findOne: async (options: any) => structuredClone(find(options) || null),
    findOneOrFail: async (options: any) => manager.findOneOrFail(null, options),
    createQueryBuilder: () => {
      let value: any;
      const builder = { insert: () => builder, values: (row: any) => { value = row; return builder; }, orIgnore: () => builder,
        execute: async () => { if (!rows.has(key(value))) rows.set(key(value), structuredClone(value)); } };
      return builder;
    },
  };
  const users: any = { findOne: async () => user, findOneOrFail: async () => user };
  const traffic: any = { findOne: jest.fn().mockResolvedValue(null) };
  const service = new TrialService(users, configs, traffic);
  return { service, user, rows, traffic, restart: () => new TrialService(users, configs, traffic),
    set: (changes: object) => { const row = rows.get('owner:qrveo.trial.v1'); row.configValue = JSON.stringify({ ...JSON.parse(row.configValue), ...changes }); } };
}

describe('persistent first-QR trial', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    config.deployMode = 'cloud';
    config.billingEnabled = true;
  });

  it('keeps writes and public QR access available after 14 days when billing is disabled', async () => {
    config.deployMode = 'private';
    config.billingEnabled = false;
    const f = fixture();
    await f.service.initialize('owner');
    const startedAt = Date.now() - 30 * 86400000;
    f.set({ startedAt });
    await expect(f.service.status('owner')).resolves.toMatchObject({
      startedAt, expiresAt: null, expired: false,
    });
    await expect(f.service.assertWritable('owner')).resolves.toBeUndefined();
    await expect(f.service.registerQr('owner', 'video:1')).resolves.toBeUndefined();
    await expect(f.service.assertPublic('owner', true)).resolves.toBeUndefined();
    expect((await f.service.status('owner'))?.scans).toBe(1);
    await expect(f.service.reserveUpload('owner', 'large', TRIAL_LIMITS.fileBytes + 1)).rejects.toThrow();
  });

  it('lets a registered account with a full legacy trial create more content when billing is disabled', async () => {
    config.deployMode = 'private';
    config.billingEnabled = false;
    const f = fixture();
    await f.service.initialize('owner');
    f.set({ qrCodes: TRIAL_LIMITS.qrCodes, bytes: TRIAL_LIMITS.storageBytes });
    f.user.status = 'NORMAL';
    f.user.note = '';

    await expect(f.service.status('owner')).resolves.toBeNull();
    await expect(f.service.reserveUpload('owner', 'new-image', 1024)).resolves.toBeUndefined();
    await expect(f.service.registerQr('owner', 'content:new-image')).resolves.toBeUndefined();
    await expect(f.service.assertPublic('owner')).resolves.toBeUndefined();
    expect(JSON.parse(f.rows.get('owner:qrveo.trial.v1').configValue).qrCodes).toBe(TRIAL_LIMITS.qrCodes);

    const registered = fixture();
    registered.user.status = 'NORMAL';
    registered.user.note = '';
    await registered.service.initialize('owner');
    expect(registered.rows.size).toBe(0);
  });

  it('still enforces the three-code limit on guest workspaces with billing disabled', async () => {
    config.deployMode = 'private';
    config.billingEnabled = false;
    const f = fixture();
    await f.service.initialize('owner');
    f.set({ qrCodes: TRIAL_LIMITS.qrCodes });
    await expect(f.service.registerQr('owner', 'content:fourth')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'TRIAL_QR_LIMIT' }),
    });
  });

  it('starts only at the first QR, survives restart, and never extends the deadline', async () => {
    const f = fixture();
    await f.service.initialize('owner');
    expect((await f.service.status('owner'))?.expiresAt).toBeNull();
    await f.service.reserveUpload('owner', 'file', 1);
    expect((await f.service.status('owner'))?.startedAt).toBeNull();
    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now);
    await f.service.registerQr('owner', 'video:1');
    jest.spyOn(Date, 'now').mockReturnValue(now + 86400000);
    await f.restart().initialize('owner');
    await f.restart().registerQr('owner', 'video:1');
    expect(await f.service.status('owner')).toMatchObject({ qrCodes: 1, startedAt: now, expiresAt: now + 14 * 86400000 });
  });

  it('serializes concurrent QR creations and allows only three distinct resources', async () => {
    const f = fixture(); await f.service.initialize('owner');
    const results = await Promise.allSettled([1, 2, 3, 4].map(id => f.service.registerQr('owner', `video:${id}`)));
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(3);
    expect((await f.service.status('owner'))?.qrCodes).toBe(3);
  });

  it('enforces individual and total storage, adjusts retries, and releases failures', async () => {
    const f = fixture(); await f.service.initialize('owner');
    for (const size of [0, -1, NaN, TRIAL_LIMITS.fileBytes + 1]) await expect(f.service.reserveUpload('owner', 'bad', size)).rejects.toThrow();
    for (let i = 0; i < 5; i++) await f.service.reserveUpload('owner', String(i), TRIAL_LIMITS.fileBytes);
    await f.service.reserveUpload('owner', '0', TRIAL_LIMITS.fileBytes);
    await expect(f.service.reserveUpload('owner', 'sixth', 1)).rejects.toThrow();
    await f.service.releaseUpload('owner', '0');
    await f.service.reserveUpload('owner', 'sixth', TRIAL_LIMITS.fileBytes);
    expect((await f.service.status('owner'))?.bytes).toBe(TRIAL_LIMITS.storageBytes);
  });

  it('rolls back a whole batch, including changes to existing receipts', async () => {
    const f = fixture(); await f.service.initialize('owner');
    await f.service.reserveUpload('owner', 'retry', 12);
    await expect(f.service.reserveUploads('owner', [{ id: 'retry', bytes: 25 }, { id: 'bad', bytes: TRIAL_LIMITS.fileBytes + 1 }])).rejects.toThrow();
    expect((await f.service.status('owner'))?.bytes).toBe(12);
    await f.service.releaseUpload('owner', 'retry');
    expect((await f.service.status('owner'))?.bytes).toBe(0);
  });

  it('settles a replacement reservation after expiry without permitting an increase', async () => {
    const f = fixture(); await f.service.initialize('owner');
    await f.service.registerQr('owner', 'material:file');
    await f.service.reserveUpload('owner', 'file', 1000);
    f.set({ expiresAt: Date.now() - 1 });
    await f.service.releaseUpload('owner', 'file', 300);
    expect((await f.service.status('owner'))?.bytes).toBe(300);
    await expect(f.service.releaseUpload('owner', 'file', 301)).rejects.toThrow('cannot increase');
    expect((await f.service.status('owner'))?.bytes).toBe(300);
    await f.service.releaseUpload('owner', 'file');
    expect((await f.service.status('owner'))?.bytes).toBe(0);
  });

  it('validates server-probed video duration and permits six conversion jobs including retries', async () => {
    const f = fixture(); await f.service.initialize('owner');
    for (const duration of [NaN, 0, 181]) await expect(f.service.reserveTranscode('owner', 'bad', duration, 1)).rejects.toThrow();
    for (let i = 0; i < 6; i++) await f.service.reserveTranscode('owner', String(i), 180, 1);
    await f.service.reserveTranscode('owner', '0', 180, 1);
    await expect(f.service.reserveTranscode('owner', 'seventh', 180, 1)).rejects.toThrow();
    expect((await f.service.status('owner'))?.transcodes).toBe(6);
  });

  it('counts HTML entries only, permits the 1000th and blocks the 1001st', async () => {
    const f = fixture(); await f.service.initialize('owner');
    await expect(f.service.assertPublic('owner', true)).rejects.toThrow();
    await f.service.registerQr('owner', 'video:1'); f.set({ scans: 999 });
    await f.service.assertPublic('owner', true);
    await f.service.assertPublic('owner'); // metadata for the accepted entry is still available
    await expect(f.service.assertPublic('owner', true)).rejects.toThrow();
    expect((await f.service.status('owner'))?.scans).toBe(1000);
  });

  it('blocks at the exact deadline, retains state after registration, and restores only with a valid paid plan', async () => {
    const f = fixture(); await f.service.initialize('owner');
    const start = Date.now() - 14 * 86400000;
    f.set({ startedAt: start }); jest.spyOn(Date, 'now').mockReturnValue(start + 14 * 86400000);
    f.user.status = 'NORMAL'; f.user.note = '';
    await expect(f.service.assertWritable('owner')).rejects.toThrow();
    await expect(f.service.assertPublic('owner')).rejects.toThrow();
    await expect(f.service.registerQr('owner', 'video:1')).rejects.toThrow();
    f.user.packagetypeId = 117;
    f.traffic.findOne.mockResolvedValue({ expirationtime: new Date(Date.now() + 86400000) });
    await expect(f.service.assertWritable('owner')).resolves.toBeUndefined();
    await expect(f.service.assertPublic('owner')).resolves.toBeUndefined();
    f.traffic.findOne.mockResolvedValue({ expirationtime: new Date(Date.now() - 1) });
    await expect(f.service.assertWritable('owner')).rejects.toThrow();
  });

  it('does not restart legacy trials or lose client association when Redis is cleared', async () => {
    const f = fixture();
    expect((await f.service.status('owner'))?.startedAt).toBe(f.user.createdTime.getTime());
    await f.service.bindClient('owner', 'browser-1');
    expect(await f.restart().findByClientKey('browser-1')).toBe('owner');
  });

  it('does not mistake MySQL bigint strings for a paid upgrade', async () => {
    const f = fixture(); (f.user as any).packagetypeId = '9000';
    f.traffic.findOne.mockResolvedValue({ expirationtime: new Date(Date.now() + 86400000) });
    await f.service.initialize('owner');
    expect(await f.service.isTrial('owner')).toBe(true);
    expect((await f.service.status('owner'))?.basePackageId).toBe(9000);
  });

  it('leaves existing registered accounts outside the newly introduced trial', async () => {
    const f = fixture(); f.user.status = 'NORMAL'; f.user.note = '';
    expect(await f.service.status('owner')).toBeNull();
  });

  it('uses exact server milliseconds without a calendar-day or timezone extension', () => {
    const state = { ...emptyTrial(), startedAt: 1000 };
    const deadline = trialDeadline(state)!;
    expect(trialExpired(state, deadline - 1)).toBe(false);
    expect(trialExpired(state, deadline)).toBe(true);
  });
});
