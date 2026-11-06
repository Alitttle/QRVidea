import { EncoderService } from './encoder.service';

describe('EncoderService.updatePrivateVideoCover', () => {
  it('should probe internal thumb then persist public hls thumb url', async () => {
    const service = Object.create(EncoderService.prototype) as EncoderService;
    const saveVideoCoverToExt = jest.fn().mockResolvedValue(undefined);
    const logger = { error: jest.fn() };
    (service as any).saveVideoCoverToExt = saveVideoCoverToExt;
    (service as any).logger = logger;

    const axios = require('axios');
    const getSpy = jest.spyOn(axios, 'get').mockResolvedValue({
      data: Buffer.alloc(200, 1).buffer,
      status: 200,
    });

    // Patch config via module is heavy; call private method with mocked build path by
    // stubbing buildEncodedVideoThumbUrl usage indirectly through real util + fake config.
    const config = require('../config').default;
    const prevMode = config.deployMode;
    const prevInternal = config.vodHlsInternalDomain;
    const prevPublic = config.vodHlsDomain;
    config.deployMode = 'private';
    config.vodHlsInternalDomain = 'http://nginx-vod:8080';
    config.vodHlsDomain = 'http://127.0.0.1:30090';

    try {
      await (service as any).updatePrivateVideoCover('user-1', 'vid-1', {
        url: 'http://127.0.0.1:30900/vod-mp4/u1/vid/608_1080_0.mp4',
        width: 608,
        height: 1080,
      });

      expect(getSpy).toHaveBeenCalledWith(
        'http://nginx-vod:8080/vod-mp4/u1/vid/608_1080_0.mp4/thumb-1000-w608.jpg',
        expect.objectContaining({ responseType: 'arraybuffer' }),
      );
      expect(saveVideoCoverToExt).toHaveBeenCalledWith(
        'user-1',
        'vid-1',
        'http://127.0.0.1:30090/vod-mp4/u1/vid/608_1080_0.mp4/thumb-1000-w608.jpg',
      );
      expect(logger.error).not.toHaveBeenCalled();
    } finally {
      config.deployMode = prevMode;
      config.vodHlsInternalDomain = prevInternal;
      config.vodHlsDomain = prevPublic;
      getSpy.mockRestore();
    }
  });
});
