/**
 * `notification_log` 实体契约（WS5 幂等的物理基础 + §11.4 单阶段）
 *
 * 断言口径：docs/execution-plan.md §5.3（表结构）+ **§11.4**（单阶段：删除 `pending` 状态与
 * `payload` 列，`updated_at` 可保留）+ CONTEXT.md D20。
 *
 * 要锁的事实：
 *  ① 表名 `notification_log`，落 cuplayer 库；
 *  ② **唯一键只有 `(userid, type, trigger_date)` 一个**（多一个就把幂等语义改掉）；
 *  ③ 列齐全：id / userid / type / trigger_date / channel / status / wx_errcode / detail / created_at
 *     （`updated_at` 允许保留，§11.4 明写「排查用，无害」）；
 *  ④ 🔴 **没有 `payload` 列**（两阶段的快照机制已作废：单阶段在同一次执行内内存里就有数据）；
 *  ⑤ 🔴 `status` 枚举**不含 `pending`**，但 `skipped_pending_package`（已续费跳过）必须保留；
 *  ⑥ 五个必需结果值都在枚举里：sent / failed_no_quota / failed_other / skipped_no_openid /
 *     skipped_pending_package（实现可再加，如 `skipped_no_template`，本测试不禁止）；
 *  ⑦ type 枚举：expire_30 / expire_15 / expire_7 / flow_80 / flow_95 / space_80 / space_95；
 *  ⑧ 按 trigger_date 建普通索引（排查「为什么没收到」时按天捞）。
 *
 * 在旧代码（两阶段版）上会怎么红：④ 旧实体有 `payload` 列 → 红；⑤⑥ 旧枚举含 `'pending'` → 红。
 *
 * 枚举用**源码解析**而不是类型断言：spec 被 tsconfig exclude（`npm run lint` 不检查测试文件），
 * 且 swc 只剥类型不检查 → 写 `log.status = 'pending' as any` 这种断言永远是绿的，等于空断言。
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { getMetadataArgsStorage } from 'typeorm';
import { NotificationLog } from './notification-log.entity';

const entitySource = readFileSync(join(__dirname, 'notification-log.entity.ts'), 'utf8');

/** 源码级断言只看代码行：注释里解释「为什么没有 pending」是允许的（甚至应该写） */
const entityCode = entitySource
  .split('\n')
  .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
  .join('\n');

const storage = getMetadataArgsStorage();
const table = storage.tables.find((t) => t.target === NotificationLog);
const uniques = storage.uniques.filter((u) => u.target === NotificationLog);
const indices = storage.indices.filter((i) => i.target === NotificationLog);
const columns = storage.columns.filter((c) => c.target === NotificationLog);

/** TypeORM 的 ColumnMetadataArgs 没把 `name` 写进公开类型（实际运行时可能有），所以取个宽口径 */
type ColumnMeta = { propertyName: string; name?: string; options?: { name?: string } };

const metaOf = (propertyName: string): ColumnMeta | undefined =>
  columns.find((column) => column.propertyName === propertyName) as
    | ColumnMeta
    | undefined;

const columnName = (propertyName: string): string | undefined => {
  const column = metaOf(propertyName);
  return column?.name ?? column?.options?.name;
};

/** 所有列名（数据库侧命名） */
const dbColumnNames = (): string[] =>
  (columns as ColumnMeta[])
    .map((column) => column.name ?? column.options?.name ?? column.propertyName)
    .sort();

/**
 * 找出「包含某个字面量的联合类型别名」的内容 —— 不写死类型名
 * （计划没规定 `NotificationLogStatus` 这个名字，只规定取值）。
 */
const findUnionTypeContaining = (literal: string): string => {
  const aliases = [
    ...entitySource.matchAll(/export type (\w+)\s*=\s*([^;]+);/g),
  ];
  const matched = aliases.find((alias) => alias[2].includes(`'${literal}'`));
  if (!matched) {
    throw new Error(
      `notification-log.entity.ts 里找不到包含 '${literal}' 的联合类型别名。` +
        `现有的类型别名有：${aliases.map((alias) => alias[1]).join(' / ') || '(无)'}`,
    );
  }
  return matched[2];
};

describe('NotificationLog 实体（WS5 幂等基础 / §11.4 单阶段）', () => {
  it('① 表名 notification_log，落在 cuplayer 库', () => {
    expect(table).toBeDefined();
    expect(table?.name).toBe('notification_log');
    expect(table?.database).toBe('cuplayer');
  });

  it('② 唯一键就是 (userid, type, trigger_date)，且只有这一个', () => {
    const unique = uniques.find(
      (u) =>
        JSON.stringify(u.columns) ===
        JSON.stringify(['userid', 'type', 'triggerDate']),
    );

    expect(unique).toBeDefined();
    expect(unique?.name).toBe('uk_notification_log_user_type_date');
    // 只允许这一个唯一键：多一个就会把「同日同类型只发一次」的幂等语义改掉
    expect(uniques).toHaveLength(1);
  });

  it('③ 列齐全（id / userid / type / trigger_date / channel / status / wx_errcode / detail / created_at）', () => {
    expect(columnName('id')).toBe('id');
    expect(columnName('userid')).toBe('userid');
    expect(columnName('type')).toBe('type');
    expect(columnName('triggerDate')).toBe('trigger_date');
    expect(columnName('channel')).toBe('channel');
    expect(columnName('status')).toBe('status');
    expect(columnName('wxErrcode')).toBe('wx_errcode');
    expect(columnName('detail')).toBe('detail');
    expect(columnName('createdAt')).toBe('created_at');
  });

  it('④ 🔴 没有 payload 列（两阶段的快照机制已作废）', () => {
    expect(dbColumnNames()).not.toContain('payload');
    expect(columns.some((column) => /payload/i.test(column.propertyName))).toBe(
      false,
    );
    // 源码里也不该再提这一列（注释里解释「为什么删掉」是允许的，所以只看代码行）
    expect(entityCode).not.toMatch(/payload/i);
  });

  it('⑤ 🔴 status 枚举不含 pending（但 skipped_pending_package 必须保留）', () => {
    const statusUnion = findUnionTypeContaining('sent');

    expect(statusUnion).not.toMatch(/'pending'/);
    expect(statusUnion).toContain("'skipped_pending_package'");
    // 代码行里（剔除注释）也不得出现独立的 'pending' 字面量
    expect(entityCode).not.toMatch(/'pending'/);
  });

  it('⑤ status 列注释里不把 pending 当取值（DBA / 排查的人会照着注释写 SQL）', () => {
    const statusColumn = metaOf('status');
    const comment = String(
      (statusColumn?.options as { comment?: string } | undefined)?.comment ?? '',
    );

    expect(comment).toContain('sent');
    expect(comment.replace(/skipped_pending_package/g, '')).not.toMatch(/pending/i);
  });

  it('⑥ 五个必需结果值都在枚举里（实现可以再加，如 skipped_no_template）', () => {
    const statusUnion = findUnionTypeContaining('sent');

    for (const status of [
      'sent',
      'failed_no_quota',
      'failed_other',
      'skipped_no_openid',
      'skipped_pending_package',
    ]) {
      expect({ status, 在枚举里: statusUnion.includes(`'${status}'`) }).toEqual({
        status,
        在枚举里: true,
      });
    }
  });

  it('⑦ type 枚举包含到期、流量、空间档位（多一个少一个都会让记录表失去可查询性）', () => {
    const typeUnion = findUnionTypeContaining('expire_7');
    const literals = [...typeUnion.matchAll(/'([\w]+)'/g)].map((m) => m[1]);

    expect([...literals].sort()).toEqual(
      [
        'expire_30',
        'expire_15',
        'expire_7',
        'flow_80',
        'flow_95',
        'space_80',
        'space_95',
      ].sort(),
    );
  });

  it('⑧ 按 trigger_date 建了普通索引（按天排查「为什么没收到」）', () => {
    expect(
      indices.some(
        (index) => JSON.stringify(index.columns) === JSON.stringify(['triggerDate']),
      ),
    ).toBe(true);
  });

  it('实体上真的能实例化并写入五个终态（防止类型别名与列脱节）', () => {
    const log = new NotificationLog();
    const statuses = [
      'sent',
      'failed_no_quota',
      'failed_other',
      'skipped_no_openid',
      'skipped_pending_package',
    ] as const;

    for (const status of statuses) {
      log.status = status;
      expect(log.status).toBe(status);
    }
    for (const type of [
      'expire_30',
      'expire_15',
      'expire_7',
      'flow_80',
      'flow_95',
      'space_80',
      'space_95',
    ] as const) {
      log.type = type;
      expect(log.type).toBe(type);
    }
  });
});
