/**
 * D16 契约测试（第三轮口径）—— main-info「已开通待生效套餐」判定的**唯一真源**
 *
 * 历史（为什么要重写成这个文件）：
 *  - 原始漂移：`space-check.controller` main-info 用内联逻辑（筛 `startDate && packageName` →
 *    取 startDate 最早 → 再要求这条有 `endDate`），而 `notification.service.hasPendingPackage`
 *    只要求 `startDate && endDate`（不看 packageName）→「有起止日期但没套餐名」的记录：
 *    用量页不显示「已续费」，到期提醒却被跳过（客户收不到提醒）。
 *  - 第二轮做法（已回退）：给支付侧共用的 `pending-package.util.ts` 加 `scope` 参数统一两侧。
 *    Operator 判定这动了**支付**代码（`GET /payment/package-service-context`，PQYO-20211，
 *    不在本期范围 D2）→ 要求支付相关代码一字不动。
 *  - 本轮（第三轮）做法：新写独立函数 `resolveMainInfoPendingPackage`，main-info 与提醒共用它；
 *    `pending-package.util.ts` / `package-service-context.service.ts` 回退到 master 一字不差。
 *    「支付代码未被动」这条红线由 `test/unit/payment-code-untouched.spec.ts` 用 git diff 守护。
 *
 * 本文件锁四件事：
 *  ① main-info 口径本身（与 master 内联逻辑等价）；
 *  ② 缺 packageName 不算待生效（这正是 D16 要消减的那条漂移）；
 *  ③ 异常入参不抛错、不污染入参数组；
 *  ④ main-info 与到期提醒**确实共用本函数**，且两侧都不再依赖支付侧的 `pending-package.util`。
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { resolveMainInfoPendingPackage } from './pending-package-main-info.util';

/** PCS 待开通记录（只取本判定需要的字段） */
type RecordLike = { startDate?: string; endDate?: string; packageName?: string };

/** 源码级断言只看代码行：实现用注释记录「为什么这么改」是好事，不该被断言误伤 */
const stripComments = (source: string): string =>
  source
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join('\n');

const readCode = (relative: string): string =>
  stripComments(readFileSync(join(__dirname, relative), 'utf8'));

const spaceCheckCode = readCode('./space-check.controller.ts');
const notificationCode = readCode('../notification/notification.service.ts');
const paymentUtilCode = readCode('./pending-package.util.ts');
const paymentContextCode = readCode('./package-service-context.service.ts');

describe('resolveMainInfoPendingPackage（D16：main-info 口径的唯一真源）', () => {
  describe('① 正常命中：筛 startDate && packageName → 取 startDate 最早的一条 → 该条必须有 endDate', () => {
    it('三要素齐全 → 命中，回传 startDate / endDate / packageName 三个字段', () => {
      const pending = resolveMainInfoPendingPackage([
        { startDate: '2026-10-01', endDate: '2027-10-01', packageName: '专业版续费' },
      ]);

      expect(pending).toEqual({
        startDate: '2026-10-01',
        endDate: '2027-10-01',
        packageName: '专业版续费',
      });
    });

    it('返回体只有这三个字段（main-info DTO 的 pendingPackage 形状，不多不少）', () => {
      const pending = resolveMainInfoPendingPackage([
        { startDate: '2026-10-01', endDate: '2027-10-01', packageName: '专业版续费' },
      ]);

      expect(pending).not.toBeNull();
      expect(Object.keys(pending as object).sort()).toEqual([
        'endDate',
        'packageName',
        'startDate',
      ]);
    });

    it('多条记录 → 取 startDate 最早的那条（与 master main-info 内联行为一致）', () => {
      const pending = resolveMainInfoPendingPackage([
        { startDate: '2026-10-01', endDate: '2027-10-01', packageName: '专业版续费' },
        { startDate: '2026-09-20', endDate: '2027-09-20', packageName: '流量包' },
        { startDate: '2026-12-01', endDate: '2027-12-01', packageName: '存储包' },
      ]);

      expect(pending).toEqual({
        startDate: '2026-09-20',
        endDate: '2027-09-20',
        packageName: '流量包',
      });
    });

    it('入参乱序也按 startDate 排（不是按 PCS 返回顺序取第一条）', () => {
      const pending = resolveMainInfoPendingPackage([
        { startDate: '2027-01-01', endDate: '2028-01-01', packageName: '后买的' },
        { startDate: '2026-01-01', endDate: '2027-01-01', packageName: '先买的' },
      ]);

      expect(pending?.packageName).toBe('先买的');
      expect(pending?.startDate).toBe('2026-01-01');
    });

    it('startDate 最早的那条自己没有 endDate → null（不会退而取第二条）', () => {
      const pending = resolveMainInfoPendingPackage([
        { startDate: '2026-09-20', packageName: '流量包' },
        { startDate: '2026-10-01', endDate: '2027-10-01', packageName: '专业版续费' },
      ]);

      expect(pending).toBeNull();
    });

    it('没有 packageName 的记录根本不进候选（不会挡住后面合规的那条）', () => {
      const pending = resolveMainInfoPendingPackage([
        { startDate: '2026-09-01', endDate: '2027-09-01' },
        { startDate: '2026-10-01', endDate: '2027-10-01', packageName: '专业版续费' },
      ]);

      expect(pending).toEqual({
        startDate: '2026-10-01',
        endDate: '2027-10-01',
        packageName: '专业版续费',
      });
    });
  });

  describe('② 缺 packageName 不算待生效（D16 要消减的那条漂移）', () => {
    it('只有起止日期、没有套餐名 → null（用量页不显示「已续费」，提醒也不许被跳过）', () => {
      expect(
        resolveMainInfoPendingPackage([
          { startDate: '2026-10-01', endDate: '2027-10-01' },
        ]),
      ).toBeNull();
    });

    it('packageName 是空串 → 同样不算', () => {
      expect(
        resolveMainInfoPendingPackage([
          { startDate: '2026-10-01', endDate: '2027-10-01', packageName: '' },
        ]),
      ).toBeNull();
    });

    it('只有 packageName（没有 startDate）→ null', () => {
      expect(resolveMainInfoPendingPackage([{ packageName: '专业版续费' }])).toBeNull();
    });

    it('全部记录都缺 packageName → null', () => {
      expect(
        resolveMainInfoPendingPackage([
          { startDate: '2026-09-01', endDate: '2027-09-01' },
          { startDate: '2026-10-01', endDate: '2028-10-01' },
        ]),
      ).toBeNull();
    });
  });

  describe('③ 缺 endDate → null', () => {
    it('有开始日 + 套餐名但没有结束日 → null', () => {
      expect(
        resolveMainInfoPendingPackage([
          { startDate: '2026-10-01', packageName: '专业版续费' },
        ]),
      ).toBeNull();
    });

    it('endDate 是空串 → null（空串不是合法结束日）', () => {
      expect(
        resolveMainInfoPendingPackage([
          { startDate: '2026-10-01', endDate: '', packageName: '专业版续费' },
        ]),
      ).toBeNull();
    });
  });

  describe('④ 空数组 / 非数组 / 字段为空 → null，不抛错', () => {
    it('空数组 → null', () => {
      expect(() => resolveMainInfoPendingPackage([])).not.toThrow();
      expect(resolveMainInfoPendingPackage([])).toBeNull();
    });

    it('所有字段都是空串 → null', () => {
      expect(resolveMainInfoPendingPackage([{ startDate: '', endDate: '', packageName: '' }])).toBeNull();
    });

    it('所有字段都缺失（空对象）→ null', () => {
      expect(resolveMainInfoPendingPackage([{}])).toBeNull();
    });

    /**
     * PCS 客户端失败时返回 `[]`（见 `pcs-api-client.service.ts` getCoolPackageWaitOpenRecords 的 catch），
     * 但提醒扫描是**无人值守**的批量任务：任何一条脏数据抛异常都可能中断整轮扫描，
     * 所以非数组入参必须当「无待生效套餐」处理，而不是抛 TypeError。
     */
    it('非数组（null / undefined / 字符串 / 数字）→ null，不抛异常', () => {
      for (const input of [null, undefined, 'oops', 42]) {
        expect(() =>
          resolveMainInfoPendingPackage(input as unknown as RecordLike[]),
        ).not.toThrow();
        expect(
          resolveMainInfoPendingPackage(input as unknown as RecordLike[]),
        ).toBeNull();
      }
    });
  });

  describe('⑤ 不修改入参数组（排序不能污染 PCS 返回的原数组）', () => {
    it('调用后入参的顺序与内容都不变', () => {
      const records: RecordLike[] = [
        { startDate: '2026-10-01', endDate: '2027-10-01', packageName: '专业版续费' },
        { startDate: '2026-09-20', endDate: '2027-09-20', packageName: '流量包' },
      ];
      const snapshot = JSON.stringify(records);

      resolveMainInfoPendingPackage(records);

      expect(JSON.stringify(records)).toBe(snapshot);
      expect(records.map((record) => record.startDate)).toEqual([
        '2026-10-01',
        '2026-09-20',
      ]);
    });

    it('返回的对象不是入参里的同一个引用（改返回值不会改到 PCS 数据）', () => {
      const records: RecordLike[] = [
        { startDate: '2026-10-01', endDate: '2027-10-01', packageName: '专业版续费' },
      ];

      const pending = resolveMainInfoPendingPackage(records);

      expect(pending).not.toBe(records[0]);
    });
  });

  describe('⑥ 两侧共用本函数；支付侧的 pending-package.util 不被牵连（D16 + Operator 红线）', () => {
    it('main-info（space-check.controller）从 pending-package-main-info.util 引入并调用', () => {
      expect(spaceCheckCode).toMatch(/from '\.\/pending-package-main-info\.util'/);
      expect(spaceCheckCode).toMatch(/resolveMainInfoPendingPackage\(/);
    });

    it('main-info 不再有内联的 filter(startDate && packageName) + sort 那一份', () => {
      expect(spaceCheckCode).not.toMatch(/filter\(\s*\(record\)\s*=>\s*record\.startDate/);
    });

    it('到期提醒（notification.service）从 pending-package-main-info.util 引入并调用', () => {
      expect(notificationCode).toMatch(/resource-check\/pending-package-main-info\.util/);
      expect(notificationCode).toMatch(/resolveMainInfoPendingPackage\(/);
    });

    it('提醒侧没有自己写一份 startDate/endDate 组合判断', () => {
      expect(notificationCode).not.toMatch(/startDate\s*&&\s*\w*\.?endDate/);
      expect(notificationCode).not.toMatch(/endDate\s*&&\s*\w*\.?startDate/);
      expect(notificationCode).not.toMatch(/filter\(\s*\(record\)\s*=>\s*record\.startDate/);
    });

    it('两侧都不再依赖支付侧的 pending-package.util（那是支付页的既有口径，本期不动）', () => {
      expect(spaceCheckCode).not.toMatch(/pending-package\.util/);
      expect(notificationCode).not.toMatch(/pending-package\.util/);
      expect(spaceCheckCode).not.toMatch(/resolvePendingPackageFromWaitOpenRecords/);
      expect(notificationCode).not.toMatch(/resolvePendingPackageFromWaitOpenRecords/);
    });

    it('支付侧继续用自己的 pending-package.util，且不知道 main-info 口径的存在', () => {
      expect(paymentContextCode).toMatch(/resolvePendingPackageFromWaitOpenRecords\(/);
      expect(paymentContextCode).not.toMatch(/pending-package-main-info/);
      expect(paymentUtilCode).not.toMatch(/pending-package-main-info/);
      // 支付口径只看 startDate / endDate，绝不能因为统一口径而被塞进 packageName 判断
      expect(paymentUtilCode).not.toMatch(/packageName/);
    });
  });
});
