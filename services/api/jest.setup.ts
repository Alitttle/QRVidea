/**
 * Jest 全局 setup：在测试文件加载前执行，用于统一 mock 公共模块（如 initLogger、runtime-settings）。
 * 使用 setupFiles 确保 mock 在任意 import 之前生效。
 */

// 避免 ali-oss 在测试环境调用 uv_interface_addresses 导致 SystemError
jest.mock('ali-oss', () => jest.fn().mockImplementation(() => ({})));

jest.mock('@kubernetes/client-node', () => {
  const BatchV1Api = jest.fn();
  const KubeConfig = jest.fn().mockImplementation(() => ({
    loadFromFile: jest.fn(),
    makeApiClient: jest.fn().mockReturnValue({
      createNamespacedJob: jest.fn(),
      deleteNamespacedJob: jest.fn(),
    }),
  }));
  return { KubeConfig, BatchV1Api };
}, { virtual: true });

const createLoggerMock = () => ({
  info: jest.fn(),
  error: jest.fn(),
  log: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
});

jest.mock('src/common/initLogger', () => ({
  inputLogger: createLoggerMock(),
  outputLogger: createLoggerMock(),
  authLogger: createLoggerMock(),
  emailLogger: createLoggerMock(),
  workerLogger: createLoggerMock(),
  healthLogger: createLoggerMock(),
  ensureLogDir: jest.fn(),
}));

const defaultRedisSetting = { host: '127.0.0.1', port: 6379 };
const defaultAliyunSetting = {
  accessKeyId: '',
  accessKeySecret: '',
  roleArn: '',
  bucket: '',
  endpoint: '',
  definedDomain: '',
};

jest.mock('src/config/runtime-settings', () => ({
  __esModule: true,
  default: {
    on: jest.fn(),
    emit: jest.fn(),
    getRegisterEmailDefaultGenerateTemplate: jest.fn().mockReturnValue('polyv-default-%s@polyv.net'),
    getRedisSetting: jest.fn().mockReturnValue(defaultRedisSetting),
    getRedisSettingWaitUpdated: jest.fn().mockResolvedValue(defaultRedisSetting),
    getVodRedisSettingV2: jest.fn().mockReturnValue(defaultRedisSetting),
    getVodRedisSetting: jest.fn().mockReturnValue(defaultRedisSetting),
    getAliyunSetting: jest.fn().mockReturnValue(defaultAliyunSetting),
    isDefaultEmail: jest.fn().mockReturnValue(false),
    getVideoDfnNumMap: jest.fn().mockReturnValue({}),
    getImageAliyunSettingByBucket: jest.fn(),
    getForceUseUseridCatatreeStatusIdxUserIds: jest.fn().mockReturnValue([]),
    getAlbumGroupMaxVideoLimit: jest.fn(),
    getAnalyticsMysqlSetting: jest.fn(),
    getAnalyticsMysqlDatabase: jest.fn().mockReturnValue('polyv_analytics'),
    getPrimaryMysqlSetting: jest.fn(),
    getPrimaryMysqlDatabase: jest.fn().mockReturnValue('polyv'),
    getCuplayerMysqlSetting: jest.fn(),
    getCuplayerMysqlDatabase: jest.fn().mockReturnValue('cuplayer'),
    test: jest.fn().mockReturnValue('test'),
  },
}));
