/**
 * D9 第 6 条 / WS5 契约测试 —— `notification_log` 建表 SQL（幂等的物理基础 + §11.4 单阶段）
 *
 * 断言口径：docs/execution-plan.md §5.3 + **§11.4**（删除 `pending` 状态与 `payload` 列，
 * `updated_at` 可保留）+ CONTEXT.md D20 + 仓内 AGENTS.md「DB 规则：若修改 MySQL 等数据库，
 * 需把对应 SQL 写到 db/ 文件夹」（惯例见 db/viewer-video-like.sql）。
 *
 * 要锁的事实：
 *  ① db/ 下有 `notification_log` 的建表 SQL；
 *  ② **唯一键只有 `(userid, type, trigger_date)` 一个**（硬规则：同日同类型只发一次）；
 *  ③ 列齐全：id / userid / type / trigger_date / channel / status / wx_errcode / detail / created_at；
 *  ④ 🔴 CREATE TABLE 里**没有 `payload` 列**；
 *  ⑤ 🔴 `status` 列注释里**不含 `pending`**（但 `skipped_pending_package` 保留），
 *     五个必需结果值都写清楚（DBA / 排查的人照着注释写 SQL）；
 *  ⑥ 文件里要有「若已按上一版（含 payload / pending）建过表」的迁移说明：
 *     `DROP COLUMN payload` + `MODIFY COLUMN status`（测试环境已经按上一版建过表，
 *     不能靠重建表蒙混 —— 会丢历史留痕）；
 *  ⑦ SQL 与 entity **一致**（列名集合相同 → 防止「改了 entity 忘了改 SQL」这类漂移）。
 *
 * 在旧代码（两阶段版）上会怎么红：④ 旧 SQL 有 `payload` 列 → 红；⑤ 旧注释含 `pending(...)` → 红；
 * ⑥ 旧文件写的是 `ADD COLUMN payload` 而不是 DROP → 红。
 */
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { getMetadataArgsStorage } from 'typeorm';
import { NotificationLog } from '../../src/notification/entity/notification-log.entity';

const dbDir = join(__dirname, '../../db');

const findNotificationLogSql = (): { file: string; sql: string } => {
  const files = readdirSync(dbDir).filter((name) => name.endsWith('.sql'));
  for (const file of files) {
    const sql = readFileSync(join(dbDir, file), 'utf8');
    if (/notification_log/i.test(sql)) {
      return { file, sql };
    }
  }
  throw new Error(
    `db/ 下找不到包含 notification_log 的建表 SQL（已扫描 ${files.length} 个 .sql 文件）。` +
      '按 AGENTS.md 的 DB 规则，新增表必须把 SQL 放进 db/。',
  );
};

/** CREATE TABLE 那一段（到 `) ENGINE=` 为止）——迁移说明里的 payload/pending 不算建表列 */
const createTableBlock = (sql: string): string => {
  const start = sql.search(/CREATE TABLE[^(]*`?notification_log`?/i);
  if (start < 0) {
    return '';
  }
  const engineIndex = sql.indexOf(') ENGINE', start);
  return sql.slice(start, engineIndex > 0 ? engineIndex : undefined);
};

/** CREATE TABLE 里的列名（行首 `column` 或 column） */
const sqlColumnNames = (sql: string): string[] => {
  const block = createTableBlock(sql);
  const names: string[] = [];
  for (const line of block.split('\n')) {
    const matched = line.match(/^\s*`([A-Za-z_][\w]*)`\s+\w/);
    if (matched) {
      names.push(matched[1]);
    }
  }
  return names.sort();
};

const statusColumnLine = (sql: string): string => {
  const line = createTableBlock(sql)
    .split('\n')
    .find((candidate) => /^\s*`?status`?\s+/i.test(candidate));
  if (!line) {
    throw new Error('notification_log 的建表 SQL 里找不到 `status` 列定义。');
  }
  return line;
};

describe('db/notification_log 建表 SQL（WS5 幂等基础 / §11.4 单阶段）', () => {
  it('① db/ 下有 notification_log 的建表 SQL', () => {
    const { sql } = findNotificationLogSql();

    expect(sql).toMatch(/CREATE TABLE[^(]*`?notification_log`?/i);
  });

  it('② 唯一键是 (userid, type, trigger_date)，且只有这一个（硬规则：同日同类型只发一次）', () => {
    const { sql } = findNotificationLogSql();

    expect(sql).toMatch(
      /UNIQUE KEY[^(]*\(\s*`?userid`?\s*,\s*`?type`?\s*,\s*`?trigger_date`?\s*\)/i,
    );
    expect(createTableBlock(sql).match(/UNIQUE KEY/gi) ?? []).toHaveLength(1);
  });

  it('③ 计划要求的列都在', () => {
    const { sql } = findNotificationLogSql();
    const names = sqlColumnNames(sql);

    for (const column of [
      'id',
      'userid',
      'type',
      'trigger_date',
      'channel',
      'status',
      'wx_errcode',
      'detail',
      'created_at',
    ]) {
      expect({ 列: column, 存在: names.includes(column) }).toEqual({
        列: column,
        存在: true,
      });
    }
  });

  it('④ 🔴 CREATE TABLE 里没有 payload 列（两阶段的快照机制已作废）', () => {
    const { sql } = findNotificationLogSql();

    expect(sqlColumnNames(sql)).not.toContain('payload');
    expect(createTableBlock(sql)).not.toMatch(/^\s*`?payload`?\s+/im);
  });

  it('⑤ 🔴 status 列注释不含 pending，但五个必需结果值都写清楚', () => {
    const { sql } = findNotificationLogSql();
    const line = statusColumnLine(sql);

    for (const status of [
      'sent',
      'failed_no_quota',
      'failed_other',
      'skipped_no_openid',
      'skipped_pending_package',
    ]) {
      expect({ status, 写进注释: line.includes(status) }).toEqual({
        status,
        写进注释: true,
      });
    }
    // 去掉 skipped_pending_package 之后，不许再出现 pending（= 不再有 pending 中间态）
    expect(line.replace(/skipped_pending_package/g, '')).not.toMatch(/pending/i);
  });

  it('⑤ status 是 varchar（不是 MySQL ENUM）：加结果值不用改表结构', () => {
    const { sql } = findNotificationLogSql();

    expect(statusColumnLine(sql)).toMatch(/varchar\s*\(\s*\d+\s*\)/i);
    expect(statusColumnLine(sql)).not.toMatch(/\benum\s*\(/i);
  });

  it('⑥ 有「已按上一版（含 payload / pending）建过表」的迁移说明：DROP COLUMN payload', () => {
    const { sql } = findNotificationLogSql();

    expect(sql).toMatch(/DROP COLUMN\s+`?payload`?/i);
  });

  it('⑥ 迁移说明里还要 MODIFY status 列（把注释里的 pending 去掉）', () => {
    const { sql } = findNotificationLogSql();

    expect(sql).toMatch(/MODIFY (?:COLUMN )?\s*`?status`?/i);
  });

  it('⑥ 迁移说明交代了历史 pending 行怎么处理（留着当痕迹 / 清理 / 改终态，三选一都得写）', () => {
    const { sql } = findNotificationLogSql();

    expect(sql).toMatch(/pending/); // 说明里必须提到上一版遗留的 pending 行
    expect(sql).toMatch(/DELETE FROM|UPDATE\s+`?notification_log`?|留着|保留|痕迹/i);
  });

  it('⑦ SQL 与 entity 一致（列名集合相同，防止改了 entity 忘了改 SQL）', () => {
    const { sql } = findNotificationLogSql();
    // TypeORM 的 ColumnMetadataArgs 没把 `name` 写进公开类型，取个宽口径
    const entityColumns = (
      getMetadataArgsStorage()
        .columns.filter((column) => column.target === NotificationLog) as Array<{
        propertyName: string;
        name?: string;
        options?: { name?: string };
      }>
    )
      .map((column) => column.name ?? column.options?.name ?? column.propertyName)
      .sort();

    expect({ sql列: sqlColumnNames(sql) }).toEqual({ sql列: entityColumns });
  });

  it('⑦ 唯一键在 SQL 与 entity 两侧都是 (userid, type, trigger_date)', () => {
    const { sql } = findNotificationLogSql();
    const unique = getMetadataArgsStorage()
      .uniques.filter((item) => item.target === NotificationLog)
      .find(
        (item) =>
          JSON.stringify(item.columns) ===
          JSON.stringify(['userid', 'type', 'triggerDate']),
      );

    expect(unique).toBeDefined();
    expect(sql).toMatch(
      /UNIQUE KEY\s+`?uk_notification_log_user_type_date`?\s*\(\s*`?userid`?\s*,\s*`?type`?\s*,\s*`?trigger_date`?\s*\)/i,
    );
  });

  it('⑦ SQL 里不得存 openId / 手机号（记录表是对外可查的留痕，D5 安全口径）', () => {
    const { sql } = findNotificationLogSql();
    const names = sqlColumnNames(sql);

    expect(names.some((name) => /open_?id/i.test(name))).toBe(false);
    expect(names.some((name) => /telephone|mobile|phone/i.test(name))).toBe(false);
  });
});
