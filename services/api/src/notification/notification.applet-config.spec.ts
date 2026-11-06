/**
 * WS5 验收点 8 的服务端面 —— `NotificationService.getAppletConfig()` 读 Apollo
 *
 * D12 / 计划 §5.3：模板配置放 Apollo（`notification.applet.templateId`），
 * **代码必须有可用默认值/开关**：模板 ID 未到位时任务只扫描不发送，接口回 enabled=false，
 * 小程序不调 wx.requestSubscribeMessage（模板 ID 也不许硬编码在小程序里）。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotificationService } from './notification.service';
import { NotificationLog } from './entity/notification-log.entity';
import { NOTIFICATION_CHANNEL } from './notification.constants';
import { NOTIFICATION_APPLET_PAGE } from '../common/apollo/notification-setting';
import { CcUser } from '../user/entity/cc-user.entity';
import { User } from '../user/entity/user.entity';
import { CommonUserUtilsService } from '../common-user-utils/common-user-utils';
import { UserService } from '../user/user.service';
import { PackagetypeService } from '../user/packagetype.service';
import { UnionUserManager } from '../resource-check/union-user-manager.service';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { PCSApiClient } from '../resource-check/pcs-api-client.service';

// 实体在装饰阶段就会读 apollo 的库名，所以这里要把 jest.setup.ts 里的全局 mock 补齐，
// 再加上本用例需要可控的 getNotificationSetting（factory 内部不能引用外部变量，均就地字面量）。
jest.mock('../config/runtime-settings', () => ({
  __esModule: true,
  default: {
    on: jest.fn(),
    emit: jest.fn(),
    getNotificationSetting: jest.fn(),
    getWxSetting: jest.fn().mockReturnValue({
      appId: 'wx0837b24523f9e860',
      appSecret: 'test-app-secret',
      envVersion: 'release',
      maxQueueSize: 20,
      expireTime: 300,
      page: 'pages/auth/auth',
    }),
    getRedisSetting: jest.fn().mockReturnValue({ host: '127.0.0.1', port: 6379 }),
    getVodRedisSetting: jest.fn().mockReturnValue({ host: '127.0.0.1', port: 6379 }),
    getVodRedisSettingV2: jest.fn().mockReturnValue({ host: '127.0.0.1', port: 6379 }),
    getAliyunSetting: jest.fn().mockReturnValue({
      accessKeyId: '',
      accessKeySecret: '',
      roleArn: '',
      bucket: '',
      endpoint: '',
      definedDomain: '',
    }),
    getRegisterEmailDefaultGenerateTemplate: jest
      .fn()
      .mockReturnValue('polyv-default-%s@polyv.net'),
    isDefaultEmail: jest.fn().mockReturnValue(false),
    getVideoDfnNumMap: jest.fn().mockReturnValue({}),
    getForceUseUseridCatatreeStatusIdxUserIds: jest.fn().mockReturnValue([]),
    getLiveMysqlDatabase: jest.fn().mockReturnValue('livedb'),
    getAnalyticsMysqlDatabase: jest.fn().mockReturnValue('polyv_analytics'),
    getPrimaryMysqlDatabase: jest.fn().mockReturnValue('polyv'),
    getCuplayerMysqlDatabase: jest.fn().mockReturnValue('cuplayer'),
  },
}));

const apolloMock = jest.requireMock('../config/runtime-settings').default as {
  getNotificationSetting: jest.Mock;
};

describe('NotificationService.getAppletConfig（WS5 验收点 8）', () => {
  let service: NotificationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        // §11.1（D19/D20）：扫描集合起点是 cuplayer 库 `user` 仓储；cc_user 只在 legacy 回退 /
        // 取套餐名时做单点查询（不再是粗筛起点）
        {
          provide: getRepositoryToken(User, 'default'),
          useValue: { createQueryBuilder: jest.fn(), find: jest.fn(), count: jest.fn() },
        },
        {
          provide: getRepositoryToken(CcUser, 'polyv'),
          useValue: { createQueryBuilder: jest.fn(), find: jest.fn() },
        },
        {
          provide: CommonUserUtilsService,
          useValue: { getCcUserId: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: getRepositoryToken(NotificationLog, 'default'),
          useValue: { count: jest.fn(), insert: jest.fn(), find: jest.fn(), update: jest.fn() },
        },
        { provide: UserService, useValue: {} },
        { provide: UnionUserManager, useValue: {} },
        { provide: PackagetypeService, useValue: {} },
        { provide: UserResourceAvailableService, useValue: {} },
        { provide: PCSApiClient, useValue: {} },
        {
          provide: NOTIFICATION_CHANNEL,
          useValue: { name: 'applet_subscribe', isEnabled: jest.fn(), send: jest.fn() },
        },
      ],
    })
      // getAppletConfig 只读 Apollo；实现再加构造器依赖时不要因为这个 suite 全红
      .useMocker(() => ({}))
      .compile();

    service = module.get(NotificationService);
  });

  it('Apollo 配了 templateId → enabled=true，templateIds 就是 Apollo 里的值（小程序不硬编码）', () => {
    apolloMock.getNotificationSetting.mockReturnValue({
      templateId: 'TMPL-from-apollo',
      keywordMap: {},
    });

    const config = service.getAppletConfig();

    expect(config.enabled).toBe(true);
    expect(config.templateIds).toEqual(['TMPL-from-apollo']);
    expect(config.page).toBe(NOTIFICATION_APPLET_PAGE);
    expect(config.tip).toBeTruthy();
  });

  it('Apollo 未配置（运营还没核实模板可用性）→ enabled=false + 空 templateIds，且不抛异常', () => {
    apolloMock.getNotificationSetting.mockReturnValue({ templateId: '', keywordMap: {} });

    const config = service.getAppletConfig();

    expect(config.enabled).toBe(false);
    expect(config.templateIds).toEqual([]);
  });

  it('Apollo 完全没这个 key（getter 返回 undefined）→ 同样安全回落', () => {
    apolloMock.getNotificationSetting.mockReturnValue(undefined);

    const config = service.getAppletConfig();

    expect(config.enabled).toBe(false);
    expect(config.templateIds).toEqual([]);
  });

  it('不下发额度/剩余条数字段（微信查不到配额，D12 不做额度记账）', () => {
    apolloMock.getNotificationSetting.mockReturnValue({
      templateId: 'TMPL-x',
      keywordMap: {},
    });

    const config = service.getAppletConfig() as Record<string, unknown>;

    expect(Object.keys(config).sort()).toEqual(
      ['enabled', 'page', 'templateIds', 'tip'].sort(),
    );
  });
});
