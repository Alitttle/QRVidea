import {
  buildUploadQueueExtra,
  isAntiRecordEnabled,
  mergeAntiRecordExtraIntoExt,
  pickAntiRecordFields,
  UPLOAD_QUEUE_EXTRA_MAX_LEN,
} from './upload-queue-anti-record';

describe('upload-queue-anti-record', () => {
  it('pickAntiRecordFields only keeps allowlisted keys', () => {
    const picked = pickAntiRecordFields({
      marqueeEnabled: 'Y',
      marquee: 'hi',
      keepsource: '1',
      password: 'x',
    });
    expect(picked).toEqual({ marqueeEnabled: 'Y', marquee: 'hi' });
  });

  it('buildUploadQueueExtra returns {} when no anti-record', () => {
    expect(buildUploadQueueExtra(null)).toBe('{}');
    expect(buildUploadQueueExtra({})).toBe('{}');
  });

  it('buildUploadQueueExtra nests antiRecord', () => {
    const extra = buildUploadQueueExtra({
      marqueeEnabled: 'Y',
      marqueeType: 'fixed',
      marquee: '课程',
    });
    expect(JSON.parse(extra!)).toEqual({
      antiRecord: {
        marqueeEnabled: 'Y',
        marqueeType: 'fixed',
        marquee: '课程',
      },
    });
  });

  it('buildUploadQueueExtra returns null when over 1024', () => {
    const long = 'x'.repeat(UPLOAD_QUEUE_EXTRA_MAX_LEN);
    expect(
      buildUploadQueueExtra({
        marqueeEnabled: 'Y',
        marquee: long,
      }),
    ).toBeNull();
  });

  it('mergeAntiRecordExtraIntoExt copies allowlisted fields and sets playauth', () => {
    const ext: Record<string, unknown> = { source_file: 'a.mp4' };
    mergeAntiRecordExtraIntoExt(
      ext,
      JSON.stringify({
        antiRecord: { marqueeEnabled: 'Y', marquee: '哈哈哈' },
        keepsource: '1',
      }),
    );
    expect(ext).toEqual({
      source_file: 'a.mp4',
      marqueeEnabled: 'Y',
      marquee: '哈哈哈',
      playauth: 'Y',
    });
  });

  it('isAntiRecordEnabled checks marquee or watermark', () => {
    expect(isAntiRecordEnabled({ marqueeEnabled: 'Y' })).toBe(true);
    expect(isAntiRecordEnabled({ watermarkEnabled: 'Y' })).toBe(true);
    expect(isAntiRecordEnabled({ marqueeEnabled: 'N' })).toBe(false);
    expect(isAntiRecordEnabled({})).toBe(false);
  });
});
