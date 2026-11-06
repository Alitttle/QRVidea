import crypto from 'crypto';
import config from '../config';

const HOST = 'open.chinanetcenter.com';
const ALGORITHM = 'CNC-HMAC-SHA256';

type SignedRequestOptions = {
  uri: string;
  method: 'GET' | 'POST';
  body?: string;
};

export type WangsuReportLogFile = {
  logUrl: string;
};

export type WangsuReportLogResponse = {
  logs?: { files?: WangsuReportLogFile[] }[];
};

export type WangsuDirFlowDetail = {
  dir: string;
  dirTotalFlow: string;
};

export type WangsuDirFlowResponse = {
  data?: { details?: WangsuDirFlowDetail[] }[];
};

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').toLowerCase();
}

function hmacSha256Hex(secret: string, input: string): string {
  return crypto.createHmac('sha256', secret).update(input).digest('hex');
}

/**
 * 与网宿官方 SDK HttpRequestMsg.getQueryString 一致：
 * POST 请求参与签名的 QueryString 固定为空；GET 才使用 URI 中的 query（需 decode）。
 */
export function getQueryStringForSign(method: string, uri: string): string {
  const index = uri.indexOf('?');
  if (method === 'POST' || index === -1) {
    return '';
  }
  return decodeURIComponent(uri.substring(index + 1));
}

/** @internal 导出供单测校验签名规则 */
export function buildAuthorization(options: {
  method: string;
  uri: string;
  body: string;
  accessKey: string;
  secretKey: string;
  timestamp?: string;
}): { authorization: string; timestamp: string } {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Host: HOST,
  };
  const signedHeaderNames = Object.keys(headers)
    .map((k) => k.toLowerCase())
    .sort();
  const canonicalHeaders =
    signedHeaderNames
      .map((name) => {
        const key = Object.keys(headers).find((k) => k.toLowerCase() === name)!;
        return `${name}:${headers[key].toLowerCase()}`;
      })
      .join('\n') + '\n';
  const signedHeaders = signedHeaderNames.join(';');
  const hashedPayload = sha256Hex(options.body);
  const requestUri = options.uri.split('?')[0];
  const queryString = getQueryStringForSign(options.method, options.uri);
  const canonicalRequest = [
    options.method,
    requestUri,
    queryString,
    canonicalHeaders,
    signedHeaders,
    hashedPayload,
  ].join('\n');
  const timestamp =
    options.timestamp ?? Math.floor(Date.now() / 1000).toString();
  const stringToSign = [ALGORITHM, timestamp, sha256Hex(canonicalRequest)].join(
    '\n',
  );
  const signature = hmacSha256Hex(options.secretKey, stringToSign);
  const authorization = `${ALGORITHM} Credential=${options.accessKey}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return { authorization, timestamp };
}

async function signedRequest<T>(options: SignedRequestOptions): Promise<T> {
  const { accessKey, secretKey } = config.wangsuConfig;
  if (!accessKey || !secretKey) {
    throw new Error('Wangsu accessKey/secretKey not configured');
  }
  const body = options.body ?? '';
  const { authorization, timestamp } = buildAuthorization({
    method: options.method,
    uri: options.uri,
    body,
    accessKey,
    secretKey,
  });
  const url = `https://${HOST}${options.uri}`;
  const response = await fetch(url, {
    method: options.method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Host: HOST,
      'x-cnc-accessKey': accessKey,
      'x-cnc-timestamp': timestamp,
      'x-cnc-auth-method': 'AKSK',
      Authorization: authorization,
    },
    body: options.method === 'POST' ? body : undefined,
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(
      `Wangsu API ${options.uri} failed: ${response.status} ${text}`,
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      `Wangsu API ${options.uri} returned non-JSON (content-type=${response.headers.get('content-type') ?? 'unknown'}): ${text.slice(0, 200)}`,
    );
  }
}

export function getTimeForYesterday(): string {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return formatWangsuTime(
    new Date(date.getFullYear(), date.getMonth(), date.getDate()),
  );
}

export function getTimeForZero(): string {
  const date = new Date();
  return formatWangsuTime(
    new Date(date.getFullYear(), date.getMonth(), date.getDate()),
  );
}

function formatWangsuTime(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T00:00:00+08:00`;
}

export async function getReportLogDownloadLinks(
  domain: string,
): Promise<WangsuReportLogResponse> {
  const dateFrom = encodeURIComponent(getTimeForYesterday());
  const dateTo = encodeURIComponent(getTimeForZero());
  const body = JSON.stringify({
    'domain-list': {
      'domain-name': [domain],
    },
  });
  return signedRequest<WangsuReportLogResponse>({
    method: 'POST',
    uri: `/api/report/log/downloadLink?dateFrom=${dateFrom}&dateTo=${dateTo}`,
    body,
  });
}

export async function getDirFlowBandwidth(options: {
  domain: string;
  dirs: string[];
  dateFrom?: string;
  dateTo?: string;
}): Promise<WangsuDirFlowResponse> {
  const dateFrom = options.dateFrom ?? getTimeForZero();
  const dateTo = options.dateTo ?? formatWangsuTime(new Date());
  const body = JSON.stringify({
    dateFrom,
    dateTo,
    dirHierarchy: '1',
    domainDir: [
      {
        domain: options.domain,
        dir: options.dirs,
      },
    ],
  });
  return signedRequest<WangsuDirFlowResponse>({
    method: 'POST',
    uri: '/api/report/flow-bandwidth/dir/info',
    body,
  });
}
