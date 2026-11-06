/**
 * @jest-environment node
 *
 * 私有化 overlay 必须清空云端敏感默认值，避免 production/index 基座密钥残留。
 */
describe('private overlay clears cloud secrets', () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...ORIGINAL_ENV };
    process.env.DEPLOY_MODE = 'private';
    process.env.JWT_SECRET = 'test-jwt-from-env';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('exports empty AliyunSms / Stripe / COS / Wangsu / LLM keys', async () => {
    const overlay = (await import('./private')).default;

    expect(overlay.AliyunSms.accessKeyId).toBe('');
    expect(overlay.AliyunSms.accessKeySecret).toBe('');
    expect(overlay.payConfig.privateKey).toBe('');
    expect(overlay.payConfig.publicKey).toBe('');
    expect(overlay.wangsuConfig.accessKey).toBe('');
    expect(overlay.wangsuConfig.secretKey).toBe('');
    expect(overlay.cosConfig.secretId).toBe('');
    expect(overlay.cosConfig.secretKey).toBe('');
    expect(overlay.llmConfig.apiKey).toBe('');
    expect(overlay.imageAliyunConfig.accessKey).toBe('');
    expect(overlay.liveApiConfig.apiSecretKey).toBe('');
    expect(overlay.googleConfig.clientSecret).toBe('');
    expect(overlay.jwtConfig.secret).toBe('test-jwt-from-env');
    expect(overlay.billingEnabled).toBe(false);
    expect(overlay.deployMode).toBe('private');
  });
});
