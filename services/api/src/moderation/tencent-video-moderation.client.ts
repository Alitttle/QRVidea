import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { createHash, createHmac } from 'node:crypto';

export function moderationConfig(env = process.env) {
  if (env.QRVIDEA_MODERATION_ENABLED !== 'true') return null;
  const secretId = env.QRVIDEA_VM_SECRET_ID;
  const secretKey = env.QRVIDEA_VM_SECRET_KEY;
  const region = env.QRVIDEA_VM_REGION;
  const bizType = env.QRVIDEA_VM_BIZ_TYPE;
  if (
    !secretId ||
    !secretKey ||
    !region ||
    !bizType ||
    secretId.startsWith('CHANGE_ME') ||
    secretKey.startsWith('CHANGE_ME') ||
    !/^[a-z]{2}-[a-z0-9-]+$/.test(region) ||
    !/^[a-zA-Z0-9_]{3,32}$/.test(bizType)
  ) {
    throw Error('MODERATION_CONFIGURATION_REQUIRED');
  }
  return {
    secretId,
    secretKey,
    region,
    bizType,
    token: env.QRVIDEA_VM_SESSION_TOKEN,
  };
}

export type ModerationResult = {
  TaskId?: string;
  DataId?: string;
  BizType?: string;
  Type?: string;
  Status?: string;
  Suggestion?: string;
  ErrorType?: string;
  RequestId?: string;
  Labels?: Array<{ Label?: string; Suggestion?: string; Score?: number }>;
};

export function moderationDecision(
  result: ModerationResult,
): 'pass' | 'pending' | 'manual' {
  if (result.ErrorType) return 'manual';
  if (['PENDING', 'RUNNING'].includes(result.Status || '')) return 'pending';
  if (
    result.Status !== 'FINISH' ||
    result.Type !== 'VIDEO' ||
    result.Suggestion !== 'Pass'
  )
    return 'manual';
  if (
    !Array.isArray(result.Labels) ||
    result.Labels.some((label) => label?.Suggestion !== 'Pass')
  )
    return 'manual';
  return 'pass';
}

// Tencent TC3 signs the body and endpoint; raw transport errors must never expose credentials or media grants.
export function moderationHeaders(
  body: string,
  action: string,
  options: NonNullable<ReturnType<typeof moderationConfig>>,
  timestamp = Math.floor(Date.now() / 1000),
) {
  const hash = (value: string) =>
    createHash('sha256').update(value).digest('hex');
  const hmac = (key: string | Buffer, value: string) =>
    createHmac('sha256', key).update(value).digest();
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const scope = `${date}/vm/tc3_request`;
  const canonical = `POST\n/\n\ncontent-type:application/json; charset=utf-8\nhost:vm.tencentcloudapi.com\n\ncontent-type;host\n${hash(body)}`;
  const key = hmac(
    hmac(hmac('TC3' + options.secretKey, date), 'vm'),
    'tc3_request',
  );
  const signature = createHmac('sha256', key)
    .update(`TC3-HMAC-SHA256\n${timestamp}\n${scope}\n${hash(canonical)}`)
    .digest('hex');
  return {
    'Content-Type': 'application/json; charset=utf-8',
    Host: 'vm.tencentcloudapi.com',
    Authorization: `TC3-HMAC-SHA256 Credential=${options.secretId}/${scope}, SignedHeaders=content-type;host, Signature=${signature}`,
    'X-TC-Action': action,
    'X-TC-Version': '2021-09-22',
    'X-TC-Region': options.region,
    'X-TC-Timestamp': String(timestamp),
    ...(options.token ? { 'X-TC-Token': options.token } : {}),
  };
}

@Injectable()
export class TencentVideoModerationClient {
  private async request(action: string, payload: object): Promise<any> {
    const options = moderationConfig();
    if (!options) throw Error('MODERATION_DISABLED');
    try {
      const body = JSON.stringify(payload);
      const { data } = await axios.post(
        'https://vm.tencentcloudapi.com/',
        body,
        {
          headers: moderationHeaders(body, action, options),
          timeout: 20000,
          maxRedirects: 0,
          maxContentLength: 2 * 1024 * 1024,
        },
      );
      if (!data?.Response?.RequestId || data.Response.Error) throw Error();
      return data.Response;
    } catch {
      throw Error('MODERATION_PROVIDER_UNAVAILABLE');
    }
  }

  async create(dataId: string, url: string, bizType: string): Promise<string> {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
      throw Error('MODERATION_SOURCE_INVALID');
    const result = await this.request('CreateVideoModerationTask', {
      BizType: bizType,
      Type: 'VIDEO',
      Tasks: [{ DataId: dataId, Input: { Type: 'URL', Url: url } }],
    });
    const task = result.Results?.[0];
    if (
      result.Results?.length !== 1 ||
      task?.Code !== 'OK' ||
      task.DataId !== dataId ||
      typeof task.TaskId !== 'string' ||
      !task.TaskId ||
      task.TaskId.length > 128
    ) {
      throw Error('MODERATION_CREATE_REJECTED');
    }
    return task.TaskId;
  }

  async describe(taskId: string): Promise<ModerationResult> {
    return this.request('DescribeTaskDetail', {
      TaskId: taskId,
      ShowAllSegments: false,
    });
  }
}
