import { parseRustfsObjectRef } from '../../src/storage/rustfs-object-url';

// 桶名在本单中是「保持不变」的契约（计划 §5.4）：vod-upload / vod-mp4 / vod-material
const buckets = {
  video: 'vod-upload',
  mp4: 'vod-mp4',
  material: 'vod-material',
};

describe('parseRustfsObjectRef', () => {
  it('parses public path-style URL', () => {
    expect(
      parseRustfsObjectRef(
        'http://127.0.0.1:30900/vod-upload/uploadvideo/20260714/a.mp4',
        buckets,
      ),
    ).toEqual({
      bucket: 'video',
      key: 'uploadvideo/20260714/a.mp4',
    });
  });

  it('parses ossFilePath with bucket prefix', () => {
    expect(
      parseRustfsObjectRef(
        'vod-upload/uploadvideo/20260714/a.mp4',
        buckets,
      ),
    ).toEqual({
      bucket: 'video',
      key: 'uploadvideo/20260714/a.mp4',
    });
  });

  it('returns null for unknown bucket', () => {
    expect(parseRustfsObjectRef('other/a.mp4', buckets)).toBeNull();
  });

  // 保持不变：三个桶名的 path-style 语义均可用（bucket 前缀即路径首段）
  it('keeps path-style semantics for all three private buckets', () => {
    expect(parseRustfsObjectRef('vod-mp4/u1/vid/608_1080_0.mp4', buckets)).toEqual(
      {
        bucket: 'mp4',
        key: 'u1/vid/608_1080_0.mp4',
      },
    );
    expect(
      parseRustfsObjectRef(
        'http://127.0.0.1:30900/vod-material/u1/watermark/w.png',
        buckets,
      ),
    ).toEqual({
      bucket: 'material',
      key: 'u1/watermark/w.png',
    });
  });

  // 反例：仅桶名、无 key，不应被解析成对象
  it('returns null for bucket-only path', () => {
    expect(parseRustfsObjectRef('vod-upload', buckets)).toBeNull();
    expect(parseRustfsObjectRef('vod-upload/', buckets)).toBeNull();
  });
});
