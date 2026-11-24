import {
  canonicalScfJson,
  signScfCallback,
  verifyScfCallback,
  scfMp4Key,
  ScfJob,
} from './scf.protocol';
import {
  scfClientConfig,
  scfDispatchMode,
  scfHeaders,
  invokeScf,
} from './scf.client';
import axios from 'axios';
jest.mock('axios');
describe('SCF authentication and invocation contract', () => {
  const secret = 'test-only-callback-key-32-characters';
  const timestamp = '1794484800';
  it('requires no CAM identity only in explicit pull mode, while retaining business authentication', () => {
    const env = { SCF_DISPATCH_MODE: 'pull', SCF_CALLBACK_SECRET: secret };
    expect(scfDispatchMode(env)).toBe('pull');
    expect(() =>
      scfDispatchMode({ ...env, SCF_CALLBACK_SECRET: 'short' }),
    ).toThrow('SCF_CALLBACK_SECRET');
    expect(() =>
      scfDispatchMode({ ...env, SCF_DISPATCH_MODE: 'typo' }),
    ).toThrow('SCF_DISPATCH_MODE');
    expect(() => scfDispatchMode({ SCF_CALLBACK_SECRET: secret })).toThrow(
      'SCF_SECRET_ID',
    );
  });
  it('uses the same canonical signatures as the deployed Node function', () => {
    const protocol = require('../../../scf-transcoder/lib/protocol');
    const data = {
      type: 'complete',
      jobId: 'abc',
      outputs: [{ size: 8, br: 1 }],
      text: 'ñ',
    };
    expect(canonicalScfJson(data)).toBe(protocol.canonical(data));
    const sig = signScfCallback(secret, timestamp, data);
    expect(sig).toBe(protocol.signature(secret, timestamp, data));
    expect(
      verifyScfCallback(secret, timestamp, sig, data, Number(timestamp) * 1000),
    ).toBe(true);
    expect(
      verifyScfCallback(
        secret,
        timestamp,
        sig,
        { ...data, jobId: 'other' },
        Number(timestamp) * 1000,
      ),
    ).toBe(false);
    expect(
      verifyScfCallback(
        secret,
        timestamp,
        sig,
        data,
        Number(timestamp) * 1000 + 301000,
      ),
    ).toBe(false);
  });
  it('rejects bad region and secrets before dispatch; keeps the existing function defaults', () => {
    const env = {
      SCF_SECRET_ID: 'fixture',
      SCF_SECRET_KEY: 'fixture',
      SCF_CALLBACK_SECRET: secret,
    } as any;
    expect(scfClientConfig(env)).toMatchObject({
      region: 'na-siliconvalley',
      functionName: 'videa-hls-transcode-v2',
      namespace: 'default',
    });
    expect(() =>
      scfClientConfig({ ...env, SCF_REGION: 'ap-siliconvalley' }),
    ).toThrow('na-siliconvalley');
    expect(() => scfClientConfig({ ...env, SCF_SECRET_KEY: '' })).toThrow(
      'SCF_SECRET_KEY',
    );
  });
  it('fences result paths by owner, video, job and execution', () => {
    const job = {
      owner: 'u',
      videoId: 'v',
      jobId: 'j',
      executionId: 'e',
    } as ScfJob;
    expect(scfMp4Key(job, { width: 640, height: 360 } as any)).toBe(
      'u/v/scf/j/e/640_360_0.mp4',
    );
    expect(() => scfMp4Key({ ...job, owner: '../u' }, {} as any)).toThrow();
  });
  it('signs the payload and adds optional CAM session credentials without putting them in the event', () => {
    const h = scfHeaders(
      '{}',
      {
        secretId: 'fixture-id',
        secretKey: 'fixture-key',
        region: 'na-siliconvalley',
        token: 'fixture-session',
      },
      Number(timestamp),
    );
    expect(h['X-TC-Action']).toBe('Invoke');
    expect(h['X-TC-Token']).toBe('fixture-session');
    expect(h.Authorization).not.toContain('fixture-key');
    expect(h.Authorization).toMatch(/TC3-HMAC-SHA256 Credential=fixture-id/);
    expect(
      scfHeaders(
        '{"different":true}',
        {
          secretId: 'fixture-id',
          secretKey: 'fixture-key',
          region: 'na-siliconvalley',
        },
        Number(timestamp),
      ).Authorization,
    ).not.toBe(h.Authorization);
  });
  it('uses Event invocation and the documented async acceptance response, not an execution-success field', async () => {
    const oldEnv = { ...process.env };
    Object.assign(process.env, {
      SCF_SECRET_ID: 'fixture',
      SCF_SECRET_KEY: 'fixture',
      SCF_CALLBACK_SECRET: secret,
    });
    jest.mocked(axios.post).mockResolvedValueOnce({
      data: {
        Response: {
          RequestId: 'request',
          Result: {
            FunctionRequestId: 'function-request',
            InvokeResult: 200,
          },
        },
      },
    });
    try {
      await invokeScf({ jobId: 'j', dispatchId: 'd' });
      const [url, body] = jest.mocked(axios.post).mock.calls.at(-1)!;
      expect(url).toBe('https://scf.tencentcloudapi.com/');
      expect(JSON.parse(String(body))).toMatchObject({
        InvocationType: 'Event',
        ClientContext: '{"jobId":"j","dispatchId":"d"}',
      });
      expect(String(body)).not.toContain('fixture');
      jest.mocked(axios.post).mockResolvedValueOnce({
        data: {
          Response: {
            Error: { Code: 'UnauthorizedOperation.CAM' },
            RequestId: 'bad',
          },
        },
      });
      await expect(invokeScf({ jobId: 'j', dispatchId: 'd' })).rejects.toThrow(
        'SCF_INVOKE_REJECTED',
      );
    } finally {
      process.env = oldEnv;
    }
  });
});
