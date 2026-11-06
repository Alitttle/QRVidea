import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { getVPoolIdFromVid } from '../common/tools';
import { VodCompatService } from './vod-compat.service';

@Controller('vod')
export class VodCompatController {
  constructor(private readonly vodCompatService: VodCompatService) {}

  @Get('/video/:videoId.json')
  async getVideoJson(@Param('videoId') videoId: string) {
    return await this.vodCompatService.getVideoDetailJson({ videoId });
  }

  @Get('/video/:videoId/:lang.json')
  async getVideoJsonWithLang(
    @Param('videoId') videoId: string,
    @Param('lang') lang: string,
  ) {
    return await this.vodCompatService.getVideoDetailJson({ videoId, lang });
  }

  @Get('/video/v2/:userId/:videoId.json')
  async getVideoJsonV2(
    @Param('userId') userId: string,
    @Param('videoId') videoId: string,
  ) {
    return await this.vodCompatService.getVideoDetailJson({
      userId,
      videoId,
    });
  }

  @Get('/video/v2/:userId/:videoId/:lang.json')
  async getVideoJsonV2WithLang(
    @Param('userId') userId: string,
    @Param('videoId') videoId: string,
    @Param('lang') lang: string,
  ) {
    return await this.vodCompatService.getVideoDetailJson({
      userId,
      videoId,
      lang,
    });
  }

  @Get('/video-no-cache/:videoId.json')
  async getVideoJsonNoCache(@Param('videoId') videoId: string) {
    return await this.vodCompatService.getVideoDetailJsonNoCache({ videoId });
  }

  @Get('/video-no-cache/:videoId/:lang.json')
  async getVideoJsonNoCacheWithLang(
    @Param('videoId') videoId: string,
    @Param('lang') lang: string,
  ) {
    return this.getVideoJsonNoCacheCompat(videoId, lang);
  }

  @Get(['/video-no-cache/:videoId', '/video-no-cache/:videoId/:lang'])
  async getVideoJsonNoCacheCompat(
    @Param('videoId') videoId: string,
    @Param('lang') lang?: string,
  ) {
    return await this.vodCompatService.getVideoDetailJsonNoCache({
      videoId,
      lang,
    });
  }

  @Post('/video/verify-password')
  async verifyVideoPassword(
    @Body()
    body: {
      videoId: string;
      password?: string;
      userId?: string;
      lang?: string;
    },
  ) {
    return await this.vodCompatService.verifyVideoPassword(body);
  }

  @Get('/player/related/:videoId')
  getRelatedVideos(@Param('videoId') videoId: string) {
    return this.vodCompatService.getRelatedVideos(getVPoolIdFromVid(videoId));
  }

  @Get('/player/more-all-related-videos')
  getMoreAllRelatedVideos(
    @Query('videoId') videoId: string,
    @Query('size') size?: string,
    @Query('offset') offset?: string,
  ) {
    return this.vodCompatService.getMoreAllRelatedVideos(
      getVPoolIdFromVid(videoId),
      Number(size || 10),
      Number(offset || 0),
    );
  }

  @Get('/player/more-related-classify')
  getMoreRelatedClassify() {
    return this.vodCompatService.getMoreRelatedClassify();
  }
}
