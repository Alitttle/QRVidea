/**
 * #23526 验收契约测试 —— OSS 对象覆盖（R1 处置）
 *
 * 契约来源：docs/execution-plan.md §4.3 步骤 3 + §9 R1（唯一真源）：
 *   - 优先 `CopyObject`（服务端拷贝，不落地临时文件）；
 *   - STS 角色若无 CopyObject 权限，必须回落到「取临时对象流 → put 到目标 key」；
 *   - 两条路径的语义一致：目标 key 内容 = 临时 key 内容，返回 'copy' / 'stream' 便于观测。
 *
 * 该方法是替换「链接与二维码不变」的落地点：覆盖的是**同一个** object key。
 */
import { AliOssService } from './ali-oss.service';
import { BUCKETS } from './ali-oss-bucket';

const BUCKET = BUCKETS.CUPLAYER_MATERIAL;
const SOURCE = 'p7db5b91c3/uploadmaterial/20260101/replace-tmp/mid-1-a1.pdf';
const TARGET = 'p7db5b91c3/uploadmaterial/20260101/mid-1.pdf';

describe('AliOssService.replaceObject（R1：copy 优先，流式兜底）', () => {
  let service: AliOssService;
  let client: { copy: jest.Mock; getStream: jest.Mock; put: jest.Mock };

  beforeEach(() => {
    service = new AliOssService();
    const stream = { piped: true };
    client = {
      copy: jest.fn().mockResolvedValue({}),
      getStream: jest.fn().mockResolvedValue({ stream }),
      put: jest.fn().mockResolvedValue({}),
    };
    (service as any).getOssClient = jest.fn().mockResolvedValue(client);
  });

  it('有 CopyObject 权限：调 copy(target, source)，不落地，返回 copy', async () => {
    const result = await service.replaceObject(BUCKET, SOURCE, TARGET, {
      headers: { 'Cache-Control': 'no-cache' },
    });

    expect(result).toBe('copy');
    expect(client.copy).toHaveBeenCalledWith(TARGET, SOURCE, {
      headers: { 'Cache-Control': 'no-cache' },
    });
    expect(client.getStream).not.toHaveBeenCalled();
    expect(client.put).not.toHaveBeenCalled();
  });

  it('无权限（copy 抛错）：回落 getStream(source) + put(target)，返回 stream', async () => {
    client.copy.mockRejectedValue(new Error('AccessDenied'));

    const result = await service.replaceObject(BUCKET, SOURCE, TARGET, {
      headers: { 'Cache-Control': 'no-cache' },
    });

    expect(result).toBe('stream');
    expect(client.getStream).toHaveBeenCalledWith(SOURCE);
    expect(client.put).toHaveBeenCalledWith(TARGET, expect.anything(), {
      headers: { 'Cache-Control': 'no-cache' },
    });
  });

  it('目标 key 与源 key 不同（覆盖同一素材原 key，不是写新 key）', async () => {
    await service.replaceObject(BUCKET, SOURCE, TARGET);

    const [targetKey] = client.copy.mock.calls[0];
    expect(targetKey).toBe(TARGET);
    expect(targetKey).not.toBe(SOURCE);
    expect(targetKey).not.toContain('replace-tmp');
  });
});
