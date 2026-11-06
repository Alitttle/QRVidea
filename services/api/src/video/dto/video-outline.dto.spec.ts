import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { VideoOutlineUpdateDto } from './video-outline.dto';

describe('VideoOutlineUpdateDto', () => {
  it('preserves nested outline item fields with whitelist (regression: avoid [[],[]])', async () => {
    const plain = {
      videoPoolId: 'p1',
      introduction: 'intro',
      outline: [
        {
          id: 5004,
          title: '自然现象',
          startTime: '00:00:04,090',
          endTime: '00:01:37,480',
          keyword: ['a', 'b'],
          summary: '摘要',
        },
      ],
    };
    const instance = plainToInstance(VideoOutlineUpdateDto, plain, {
      enableImplicitConversion: true,
    });
    const errors = await validate(instance, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors).toHaveLength(0);
    expect(instance.outline[0].title).toBe('自然现象');
    expect(instance.outline[0].keyword).toEqual(['a', 'b']);
    expect(instance.outline[0].id).toBe(5004);
  });
});
