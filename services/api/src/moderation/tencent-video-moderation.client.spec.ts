import axios from 'axios';
import {
  moderationConfig,
  moderationDecision,
  moderationHeaders,
  TencentVideoModerationClient,
} from './tencent-video-moderation.client';

export const moderationTestEnv = {
  QRVIDEA_MODERATION_ENABLED: 'true',
  QRVIDEA_VM_SECRET_ID: 'isolated-test-id',
  QRVIDEA_VM_SECRET_KEY: 'isolated-test-key',
  QRVIDEA_VM_REGION: 'ap-guangzhou',
  QRVIDEA_VM_BIZ_TYPE: 'qrvidea_test',
};

describe('Tencent video content detection', () => {
  const original = { ...process.env };
  beforeEach(() => Object.assign(process.env, moderationTestEnv));
  afterEach(() => {
    process.env = { ...original };
    jest.restoreAllMocks();
  });

  it('stays disabled unless explicitly enabled and requires separate detection credentials and policy', () => {
    expect(moderationConfig({})).toBeNull();
    expect(() =>
      moderationConfig({ QRVIDEA_MODERATION_ENABLED: 'true' }),
    ).toThrow('CONFIGURATION_REQUIRED');
    expect(moderationConfig(moderationTestEnv)?.bizType).toBe('qrvidea_test');
  });

  it.each([
    { Status: 'FINISH', Type: 'VIDEO', Suggestion: 'Review', Labels: [] },
    { Status: 'FINISH', Type: 'VIDEO', Suggestion: 'Block', Labels: [] },
    { Status: 'FINISH', Type: 'VIDEO', Suggestion: 'Pass' },
    {
      Status: 'FINISH',
      Type: 'VIDEO',
      Suggestion: 'Pass',
      Labels: [{ Suggestion: 'Block' }],
    },
    {
      Status: 'FINISH',
      Type: 'VIDEO',
      Suggestion: 'Pass',
      Labels: [],
      ErrorType: 'DECODE_ERROR',
    },
    { Status: 'FINISH', Type: 'AUDIO', Suggestion: 'Pass', Labels: [] },
    { Status: 'ERROR' },
    { Status: 'CANCELLED' },
    {},
  ])(
    'keeps ambiguous, incomplete or adverse provider result for manual review: %j',
    (result) => {
      expect(moderationDecision(result)).toBe('manual');
    },
  );

  it.each(['PENDING', 'RUNNING'])('waits for a final result (%s)', (Status) => {
    expect(moderationDecision({ Status, Suggestion: 'Pass' })).toBe('pending');
  });

  it('allows only an explicit final Pass without conflicting label suggestions', () => {
    expect(
      moderationDecision({
        Status: 'FINISH',
        Type: 'VIDEO',
        Suggestion: 'Pass',
        Labels: [],
      }),
    ).toBe('pass');
  });

  it('signs Tencent VM requests with the correct service, version and optional session token', () => {
    const options = moderationConfig()!;
    const headers = moderationHeaders(
      '{}',
      'DescribeTaskDetail',
      { ...options, token: 'test-session' },
      1700000000,
    );
    expect(headers.Authorization).toContain('/vm/tc3_request');
    expect(headers.Host).toBe('vm.tencentcloudapi.com');
    expect(headers['X-TC-Version']).toBe('2021-09-22');
    expect(headers['X-TC-Token']).toBe('test-session');
    expect(
      moderationHeaders(
        '{"TaskId":"changed"}',
        'DescribeTaskDetail',
        options,
        1700000000,
      ).Authorization,
    ).not.toBe(headers.Authorization);
  });

  it('submits the actual HTTPS media URL and validates the returned job identity', async () => {
    const post = jest.spyOn(axios, 'post').mockResolvedValue({
      data: {
        Response: {
          RequestId: 'request',
          Results: [{ Code: 'OK', DataId: 'job', TaskId: 'task' }],
        },
      },
    });
    const client = new TencentVideoModerationClient();
    await expect(
      client.create(
        'job',
        'https://storage.test/video.mp4?test=grant',
        'qrvidea_test',
      ),
    ).resolves.toBe('task');
    const [url, body, options] = post.mock.calls[0];
    expect(url).toBe('https://vm.tencentcloudapi.com/');
    expect(JSON.parse(body as string)).toEqual({
      BizType: 'qrvidea_test',
      Type: 'VIDEO',
      Tasks: [
        {
          DataId: 'job',
          Input: {
            Type: 'URL',
            Url: 'https://storage.test/video.mp4?test=grant',
          },
        },
      ],
    });
    expect(options?.timeout).toBe(20000);
    post.mockResolvedValue({
      data: {
        Response: {
          RequestId: 'request',
          Results: [{ Code: 'OK', DataId: 'other', TaskId: 'task' }],
        },
      },
    });
    await expect(
      client.create('job', 'https://storage.test/video.mp4', 'qrvidea_test'),
    ).rejects.toThrow('CREATE_REJECTED');
  });

  it('does not leak transport headers, credentials or signed media URLs in errors', async () => {
    jest
      .spyOn(axios, 'post')
      .mockRejectedValue(Error('secret-key; authorization; signed-url'));
    await expect(
      new TencentVideoModerationClient().describe('task'),
    ).rejects.toThrow(/^MODERATION_PROVIDER_UNAVAILABLE$/);
  });

  it('refuses cleartext media URLs before contacting the provider', async () => {
    const post = jest.spyOn(axios, 'post');
    await expect(
      new TencentVideoModerationClient().create(
        'job',
        'http://storage.test/file.mp4',
        'qrvidea_test',
      ),
    ).rejects.toThrow('SOURCE_INVALID');
    expect(post).not.toHaveBeenCalled();
  });
});
