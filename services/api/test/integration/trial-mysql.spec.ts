import { DataSource, EntitySchema } from 'typeorm';
import mysql from 'mysql2/promise';
import { TrialService } from '../../src/trial/trial.service';
import { TRIAL_LIMITS } from '../../src/trial/trial-policy';
import { User } from '../../src/user/entity/user.entity';
import { UserConfigItemEntity } from '../../src/user/entity/user-config-item.entity';
import { AvailableTraffic } from '../../src/user/entity/available-traffic.entity';

// Deliberately fixed to this task's disposable server. Never read application DB credentials.
if (process.env.QRVEO_TRIAL_MYSQL_TEST !== '1') throw Error('Requires QRVEO_TRIAL_MYSQL_TEST=1 and the isolated MySQL on 127.0.0.1:23306');
const connection = { host: '127.0.0.1', port: 23306, user: 'root', password: '' };

describe('trial transactions on an isolated real MySQL', () => {
  let db: DataSource;
  let service: TrialService;
  const owner = 'trialtest1';
  const users = new EntitySchema<User>({ name: 'User', target: User, tableName: 'user', database: 'cuplayer', columns: {
    userId: { type: String, primary: true, length: 50 }, status: { type: String, length: 32 }, note: { type: String, length: 256 },
    packagetypeId: { type: 'bigint' }, createdTime: { type: Date },
  } });

  beforeAll(async () => {
    const admin = await mysql.createConnection(connection);
    try {
      const [rows]: any = await admin.query('SELECT @@port AS port, @@datadir AS directory');
      if (Number(rows[0].port) !== 23306 || !String(rows[0].directory).includes('qrveo-isolated-mysql-20261111')) throw Error('Refusing to change a non-test MySQL instance');
      await admin.query('CREATE DATABASE IF NOT EXISTS cuplayer');
      await admin.query('CREATE DATABASE IF NOT EXISTS polyv');
    } finally { await admin.end(); }
    db = await new DataSource({ type: 'mysql', ...connection, username: connection.user, database: 'polyv', entities: [users, UserConfigItemEntity, AvailableTraffic], synchronize: true, extra: { connectionLimit: 12 } }).initialize();
    service = new TrialService(db.getRepository(User), db.getRepository(UserConfigItemEntity), db.getRepository(AvailableTraffic));
  }, 30000);

  beforeEach(async () => {
    await db.getRepository(UserConfigItemEntity).delete({ userId: owner });
    await db.getRepository(AvailableTraffic).delete({ userid: owner });
    await db.getRepository(User).save({ userId: owner, status: 'TRIAL', note: 'QRVEO_FREE_TRIAL', packagetypeId: 9000, createdTime: new Date() } as User);
    await service.initialize(owner);
  });

  afterAll(async () => { if (db?.isInitialized) { await db.getRepository(UserConfigItemEntity).delete({ userId: owner }); await db.getRepository(AvailableTraffic).delete({ userid: owner }); await db.getRepository(User).delete({ userId: owner }); await db.destroy(); } });

  it('starts once, allows exactly three of twelve simultaneous distinct QR creations, and persists across service recreation', async () => {
    expect((await service.status(owner))?.startedAt).toBeNull();
    const results = await Promise.allSettled(Array.from({ length: 12 }, (_, id) => service.registerQr(owner, `video:${id}`)));
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(3);
    for (const result of results) if (result.status === 'rejected') expect(result.reason.getResponse().code).toBe('TRIAL_QR_LIMIT');
    const restarted = new TrialService(db.getRepository(User), db.getRepository(UserConfigItemEntity), db.getRepository(AvailableTraffic));
    const state = await restarted.status(owner);
    expect(state).toMatchObject({ qrCodes: 3, basePackageId: 9000 }); expect(state?.startedAt).not.toBeNull();
    expect(state?.expiresAt).toBe(state!.startedAt! + 14 * 86400000);
  });

  it('deduplicates simultaneous QR retries and upload retries under a real row lock', async () => {
    await Promise.all(Array.from({ length: 10 }, () => service.registerQr(owner, 'video:same')));
    await Promise.all(Array.from({ length: 10 }, () => service.reserveUpload(owner, 'same-file', 100)));
    expect(await service.status(owner)).toMatchObject({ qrCodes: 1, bytes: 100 });
  });

  it('accepts five of eight simultaneous 100 MB reservations and rolls back a failed batch', async () => {
    const results = await Promise.allSettled(Array.from({ length: 8 }, (_, id) => service.reserveUpload(owner, `file:${id}`, TRIAL_LIMITS.fileBytes)));
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(5);
    expect((await service.status(owner))?.bytes).toBe(TRIAL_LIMITS.storageBytes);
    const accepted = results.findIndex(result => result.status === 'fulfilled');
    await expect(service.reserveUploads(owner, [{ id: `file:${accepted}`, bytes: 1 }, { id: 'bad', bytes: TRIAL_LIMITS.fileBytes + 1 }])).rejects.toThrow();
    expect((await service.status(owner))?.bytes).toBe(TRIAL_LIMITS.storageBytes);
    await service.releaseUpload(owner, `file:${accepted}`);
    expect((await service.status(owner))?.bytes).toBe(TRIAL_LIMITS.storageBytes - TRIAL_LIMITS.fileBytes);
  });

  it('accepts the 1000th scan exactly once under contention', async () => {
    await service.registerQr(owner, 'video:one');
    const row = await db.getRepository(UserConfigItemEntity).findOneByOrFail({ userId: owner, configKey: 'qrveo.trial.v1' });
    row.configValue = JSON.stringify({ ...JSON.parse(row.configValue), scans: 999 }); await db.getRepository(UserConfigItemEntity).save(row);
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => service.assertPublic(owner, true)));
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect((await service.status(owner))?.scans).toBe(1000);
    await expect(service.assertPublic(owner)).resolves.toBeUndefined();
  });

  it('blocks expired access, retains files and usage, and restores only with a valid paid plan', async () => {
    const row = await db.getRepository(UserConfigItemEntity).findOneByOrFail({ userId: owner, configKey: 'qrveo.trial.v1' });
    row.configValue = JSON.stringify({ ...JSON.parse(row.configValue), startedAt: Date.now() - 14 * 86400000, bytes: 100 }); await db.getRepository(UserConfigItemEntity).save(row);
    await expect(service.assertPublic(owner)).rejects.toThrow(); await expect(service.assertWritable(owner)).rejects.toThrow();
    await db.getRepository(User).update({ userId: owner }, { status: 'NORMAL' } as any);
    await expect(service.assertPublic(owner)).rejects.toThrow();
    await db.getRepository(User).update({ userId: owner }, { packagetypeId: 117 });
    await db.getRepository(AvailableTraffic).save({ userid: owner, del: 0, expirationtime: new Date(Date.now() + 86400000) });
    await expect(service.assertPublic(owner)).resolves.toBeUndefined();
    expect(JSON.parse((await db.getRepository(UserConfigItemEntity).findOneByOrFail({ userId: owner, configKey: 'qrveo.trial.v1' })).configValue).bytes).toBe(100);
  });
});
