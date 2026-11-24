import mysql from 'mysql2/promise';
import { readFileSync } from 'fs';
import { join } from 'path';

if (process.env.QRVEO_SCHEMA_MYSQL_TEST !== '1') throw Error('Requires the isolated MySQL on 127.0.0.1:23306');
const schema = `qrvidea_ddl_${process.pid}_${Date.now()}`;

describe('prelaunch schema SQL on an isolated real MySQL', () => {
  let db: mysql.Connection;
  let created = false;
  const sql = (name: string) => readFileSync(join(__dirname, '../../db', name), 'utf8');
  beforeAll(async () => {
    db = await mysql.createConnection({ host: '127.0.0.1', port: 23306, user: 'root', password: '' });
    const [rows] = await db.query('SELECT @@port AS port, @@datadir AS datadir');
    const actual = (rows as any[])[0];
    if (Number(actual.port) !== 23306 || !String(actual.datadir).replaceAll('\\', '/').endsWith('/qrveo-isolated-mysql-20261111/')) {
      throw Error('Refusing to use a database outside the disposable test server');
    }
    await db.query(`CREATE DATABASE \`${schema}\``); created = true;
    await db.query(`USE \`${schema}\``);
  });
  afterAll(async () => {
    if (created) await db.query(`DROP DATABASE \`${schema}\``);
    await db?.end();
  });

  it('creates notification results with the daily uniqueness constraint and preserves rows on rerun', async () => {
    await db.query(sql('notification-log.sql'));
    const insert = 'INSERT INTO notification_log (userid,type,trigger_date,channel,status) VALUES (?,?,?,?,?)';
    const values = ['owner', 'expire_7', '2026-11-12', 'applet_subscribe', 'sent'];
    await db.execute(insert, values);
    await expect(db.execute(insert, values)).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' });
    await db.execute(insert, ['other', ...values.slice(1)]);
    await db.query(sql('notification-log.sql'));
    const [rows] = await db.query('SELECT * FROM notification_log ORDER BY id');
    expect(rows).toHaveLength(2);
    expect((rows as any[])[0]).toMatchObject({ userid: 'owner', status: 'sent', wx_errcode: null, detail: null });
    expect((rows as any[])[0]).not.toHaveProperty('payload');
    const [table] = await db.execute('SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?', [schema, 'notification_log']);
    expect((table as any[])[0].ENGINE).toBe('InnoDB');
  });

  it('adds appearance default and nullable anti-record config without enabling it for existing content', async () => {
    await db.query('CREATE TABLE video_column (column_id int PRIMARY KEY, column_name varchar(50)) ENGINE=InnoDB');
    await db.execute('INSERT INTO video_column VALUES (?,?)', [1, 'Existing customer content']);
    await db.query(sql('video-column-appearance-style.sql'));
    await db.query(sql('video-column-anti-record.sql'));
    const [rows] = await db.query('SELECT * FROM video_column');
    expect(rows).toEqual([{ column_id: 1, column_name: 'Existing customer content', appearance_style: 'whiteSlide', anti_record_config: null }]);
    await db.execute('INSERT INTO video_column (column_id,column_name) VALUES (?,?)', [2, 'New content']);
    const [newRows] = await db.query('SELECT appearance_style,anti_record_config FROM video_column WHERE column_id=2');
    expect(newRows).toEqual([{ appearance_style: 'whiteSlide', anti_record_config: null }]);
  });
});
