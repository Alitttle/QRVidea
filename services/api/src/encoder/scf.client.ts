import { createHash, createHmac } from 'node:crypto';
import axios from 'axios';

const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const hmac = (key: string | Buffer, value: string) =>
  createHmac('sha256', key).update(value).digest();
export function scfHeaders(
  body: string,
  options: {
    secretId: string;
    secretKey: string;
    region: string;
    token?: string;
  },
  timestamp = Math.floor(Date.now() / 1000),
) {
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const scope = `${date}/scf/tc3_request`;
  const canonical = `POST\n/\n\ncontent-type:application/json; charset=utf-8\nhost:scf.tencentcloudapi.com\n\ncontent-type;host\n${hash(body)}`;
  const signingKey = hmac(
    hmac(hmac('TC3' + options.secretKey, date), 'scf'),
    'tc3_request',
  );
  const signature = createHmac('sha256', signingKey)
    .update(`TC3-HMAC-SHA256\n${timestamp}\n${scope}\n${hash(canonical)}`)
    .digest('hex');
  return {
    'Content-Type': 'application/json; charset=utf-8',
    Host: 'scf.tencentcloudapi.com',
    Authorization: `TC3-HMAC-SHA256 Credential=${options.secretId}/${scope}, SignedHeaders=content-type;host, Signature=${signature}`,
    'X-TC-Action': 'Invoke',
    'X-TC-Version': '2018-04-16',
    'X-TC-Region': options.region,
    'X-TC-Timestamp': String(timestamp),
    ...(options.token ? { 'X-TC-Token': options.token } : {}),
  };
}
export function scfClientConfig(env = process.env) {
  const requireValue = (key: string) => {
    const value = env[key];
    if (!value || value.startsWith('CHANGE_ME')) throw Error(`Missing ${key}`);
    return value;
  };
  const region = env.SCF_REGION || 'na-siliconvalley';
  if (region === 'ap-siliconvalley')
    throw Error(
      'Silicon Valley region is na-siliconvalley; verify existing function region',
    );
  if (!/^[a-z]{2}-[a-z0-9-]+$/.test(region)) throw Error('Invalid SCF_REGION');
  const secret = requireValue('SCF_CALLBACK_SECRET');
  if (secret.length < 32)
    throw Error('SCF_CALLBACK_SECRET must contain at least 32 characters');
  return {
    secretId: requireValue('SCF_SECRET_ID'),
    secretKey: requireValue('SCF_SECRET_KEY'),
    token: env.SCF_SESSION_TOKEN,
    region,
    functionName: env.SCF_FUNCTION_NAME || 'videa-hls-transcode-v2',
    namespace: env.SCF_NAMESPACE || 'default',
    qualifier: env.SCF_QUALIFIER || '$LATEST',
  };
}
// Pull dispatch uses our business signature, without a Tencent CAM credential.
export function scfDispatchMode(env = process.env): 'invoke' | 'pull' {
  const mode = env.SCF_DISPATCH_MODE || 'invoke';
  if (mode !== 'invoke' && mode !== 'pull')
    throw Error('SCF_DISPATCH_MODE must be invoke or pull');
  if (mode === 'invoke') scfClientConfig(env);
  else if (
    !env.SCF_CALLBACK_SECRET ||
    env.SCF_CALLBACK_SECRET.length < 32 ||
    env.SCF_CALLBACK_SECRET.startsWith('CHANGE_ME')
  )
    throw Error('SCF_CALLBACK_SECRET must contain at least 32 characters');
  return mode;
}
export async function invokeScf(event: {
  jobId: string;
  dispatchId: string;
}): Promise<void> {
  const options = scfClientConfig();
  const body = JSON.stringify({
    FunctionName: options.functionName,
    Namespace: options.namespace,
    Qualifier: options.qualifier,
    InvocationType: 'Event',
    ClientContext: JSON.stringify(event),
  });
  const response = await axios.post('https://scf.tencentcloudapi.com/', body, {
    headers: scfHeaders(body, options),
    timeout: 20000,
    maxRedirects: 0,
  });
  const result = response.data?.Response;
  // Do not surface raw SDK/HTTP errors: they may include signed headers and credentials.
  if (
    !result ||
    result.Error ||
    !result.RequestId ||
    !result.Result?.FunctionRequestId
  )
    throw Error('SCF_INVOKE_REJECTED');
}
