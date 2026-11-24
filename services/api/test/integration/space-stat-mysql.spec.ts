import { DataSource, EntitySchema } from 'typeorm';
import mysql from 'mysql2/promise';
import { SpaceStat } from '../../src/resource-check/entity/space-stat.entity';
import { SpaceStatManager } from '../../src/resource-check/space-stat-manager.service';

if (process.env.QRVEO_SPACE_MYSQL_TEST !== '1') throw Error('Requires the isolated MySQL on 127.0.0.1:23306');
const connection = { host: '127.0.0.1', port: 23306, user: 'root', password: '' };
const schema = `qrvidea_space_${process.pid}_${Date.now()}`;

describe('atomic daily space statistics on an isolated real MySQL', () => {
  let admin: mysql.Connection;
  let db: DataSource;
  let service: SpaceStatManager;
  let created = false;

  beforeAll(async () => {
    admin = await mysql.createConnection(connection);
    const [rows] = await admin.query('SELECT @@port AS port, @@datadir AS datadir');
    const actual = (rows as any[])[0];
    if (Number(actual.port) !== 23306 || !String(actual.datadir).replaceAll('\\', '/').endsWith('/qrveo-isolated-mysql-20261111/')) {
      throw Error('Refusing to use a database outside the disposable test server');
    }
    await admin.query(`CREATE DATABASE \`${schema}\``);
    created = true;
    const entity = new EntitySchema<SpaceStat>({ name: 'SpaceStat', target: SpaceStat,
      tableName: 'space_stat', database: schema, columns: {
        userid: { type: String, primary: true, length: 50 },
        indate: { type: 'date', primary: true },
        diskspace: { type: 'bigint', nullable: true },
        videonum: { type: 'int', nullable: true },
        logintnum: { type: 'int', nullable: true },
        status: { type: 'tinyint', nullable: true },
        lmodify: { type: Date, nullable: true },
      } });
    db = await new DataSource({ type: 'mysql', ...connection, username: connection.user, database: schema,
      entities: [entity], synchronize: true, extra: { connectionLimit: 12 } }).initialize();
    service = new SpaceStatManager(db.getRepository(SpaceStat), {} as never);
  }, 30000);

  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
    if (created) await admin.query(`DROP DATABASE \`${schema}\``);
    await admin?.end();
  });

  it('retains all concurrent insert/update/delete deltas for one user/day', async () => {
    const deltas = [...Array(30).fill(100), ...Array(10).fill(-40)] as number[];
    expect(await Promise.all(deltas.map(diskspace => service.updateSpaceStat({
      userid: 'same-day', indate: new Date(2026, 10, 12, 18), diskspace,
    }, 1)))).toEqual(Array(40).fill(true));
    const [rows] = await admin.query(`SELECT * FROM \`${schema}\`.space_stat WHERE userid=?`, ['same-day']);
    expect(rows).toHaveLength(1);
    expect(Number((rows as any[])[0].diskspace)).toBe(2600);
    expect((rows as any[])[0]).toMatchObject({ videonum: 20, logintnum: 0 });
  });

  it('updates nullable counters without overwriting login count, status or another tenant', async () => {
    await admin.query(`INSERT INTO \`${schema}\`.space_stat (userid,indate,diskspace,videonum,logintnum,status) VALUES (?, ?, NULL, NULL, 7, 0), (?, ?, 900, 4, 3, 1)`,
      ['nullable', '2026-11-12', 'other-owner', '2026-11-12']);
    expect(await service.updateSpaceStat({ userid: 'nullable', indate: new Date(2026, 10, 12), diskspace: 20 }, 0)).toBe(true);
    const [rows] = await admin.query(`SELECT userid,diskspace,videonum,logintnum,status FROM \`${schema}\`.space_stat WHERE userid IN (?, ?) ORDER BY userid`, ['nullable', 'other-owner']);
    expect((rows as any[]).map(row => ({ ...row, diskspace: Number(row.diskspace) }))).toEqual([
      { userid: 'nullable', diskspace: 20, videonum: 0, logintnum: 7, status: 0 },
      { userid: 'other-owner', diskspace: 900, videonum: 4, logintnum: 3, status: 1 },
    ]);
  });

  it('keeps signed daily deletion deltas without inventing a video or login', async () => {
    expect(await service.updateSpaceStat({ userid: 'delete-first', indate: new Date(2026, 10, 13), diskspace: -100 }, 2)).toBe(true);
    const [rows] = await admin.query(`SELECT diskspace,videonum,logintnum FROM \`${schema}\`.space_stat WHERE userid=?`, ['delete-first']);
    expect(Number((rows as any[])[0].diskspace)).toBe(-100);
    expect((rows as any[])[0]).toMatchObject({ videonum: -2, logintnum: 0 });
  });
});
