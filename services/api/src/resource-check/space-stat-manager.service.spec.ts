import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SpaceStatManager } from './space-stat-manager.service';
import { SpaceStat } from './entity/space-stat.entity';

describe('SpaceStatManager', () => {
  let manager: SpaceStatManager;
  let query: jest.Mock;

  beforeEach(async () => {
    query = jest.fn().mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SpaceStatManager,
        {
          provide: getRepositoryToken(SpaceStat, 'polyv'),
          useValue: {
            metadata: { database: 'polyv', tableName: 'space_stat' },
            manager: { query },
            findOne: jest.fn(),
            create: jest.fn((x) => x),
            save: jest.fn(),
            createQueryBuilder: jest.fn(),
          },
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: {
            set: jest.fn(),
            eval: jest.fn(),
          },
        },
      ],
    }).compile();

    manager = module.get(SpaceStatManager);
  });

  describe('updateSpaceStat', () => {
    it('缺少 userid 或 indate 时返回 false 且不写库', async () => {
      await expect(
        manager.updateSpaceStat({ indate: new Date() }, 1),
      ).resolves.toBe(false);
      await expect(
        manager.updateSpaceStat({ userid: 'u1' }, 1),
      ).resolves.toBe(false);
      expect(query).not.toHaveBeenCalled();
    });

    it('应使用 ON DUPLICATE KEY UPDATE 原子累加 diskspace/videonum', async () => {
      const indate = new Date(2026, 7, 10); // 本地 2026-08-10
      const ok = await manager.updateSpaceStat(
        { userid: 'e2ad8e13ed', indate, diskspace: 468533 },
        2,
      );

      expect(ok).toBe(true);
      expect(query).toHaveBeenCalledTimes(1);
      const [sql, params] = query.mock.calls[0];
      expect(sql).toContain('ON DUPLICATE KEY UPDATE');
      expect(sql).toContain('`polyv`.`space_stat`');
      expect(sql).toContain(
        '`diskspace` = IFNULL(`diskspace`, 0) + VALUES(`diskspace`)',
      );
      expect(params[0]).toBe('e2ad8e13ed');
      expect(params[1]).toBe('2026-08-10');
      expect(params[3]).toBe(468533);
      // diskspace > 0 => videonumDelta = +changeVideoNum
      expect(params[4]).toBe(2);
    });

    it('diskspace 减少时 videonumDelta 为负的 changeVideoNum', async () => {
      const ok = await manager.updateSpaceStat(
        {
          userid: 'u1',
          indate: '2026-08-10',
          diskspace: -100,
        },
        3,
      );

      expect(ok).toBe(true);
      const [, params] = query.mock.calls[0];
      expect(params[3]).toBe(-100);
      expect(params[4]).toBe(-3);
    });

    it('写库失败时返回 false', async () => {
      query.mockRejectedValueOnce(new Error('db down'));
      const ok = await manager.updateSpaceStat(
        { userid: 'u1', indate: '2026-08-10', diskspace: 1 },
        0,
      );
      expect(ok).toBe(false);
    });
  });
});
