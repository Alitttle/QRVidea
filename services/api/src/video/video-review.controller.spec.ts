import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ReviewVideoDto } from './dto/video.dto';
import { VideoController } from './video.controller';
import { ForbiddenException } from '@nestjs/common';

describe('Video review controller', () => {
  it('rejects merchant-side video review operations', async () => {
    const videoService = {
      reviewVideo: jest.fn(),
    };
    const controller = new VideoController(videoService as never, {} as never);
    const body = {
      videoPoolId: 'e77be2d0509bb7e7a9bd7a11fad515fc',
      action: 'approve' as const,
    };

    await expect(
      controller.reviewVideo({} as never, body),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(videoService.reviewVideo).not.toHaveBeenCalled();
  });

  it('accepts approve/reject and limits reason to 80 chars', async () => {
    const approve = plainToInstance(ReviewVideoDto, {
      videoPoolId: 'video-1',
      action: 'approve',
    });
    await expect(validate(approve)).resolves.toHaveLength(0);

    const reject = plainToInstance(ReviewVideoDto, {
      videoPoolId: 'video-1',
      action: 'reject',
      reason: 'a'.repeat(81),
    });
    const errors = await validate(reject);
    expect(errors.some((error) => error.property === 'reason')).toBe(true);
  });
});
