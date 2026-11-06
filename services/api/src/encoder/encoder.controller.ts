import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EncoderService } from './encoder.service';
import {
  EncoderDoneCallbackDto,
  EncoderFailDto,
  EncoderProgressDto,
  SpriteDoneCallbackDto,
} from './encoder.dto';
import { InternalAuthGuard } from '../auth/guards/internal-auth.guard';
import { portResult } from '../common/common';
import { ApiPortResult } from '../common/apiPortResult';

@ApiTags('点播编码')
@Controller('vod/encoder')
export class EncoderController {
  constructor(private readonly encoderService: EncoderService) {}

  @Post('/encode-video-callback')
  @UseGuards(InternalAuthGuard)
  @ApiOperation({ summary: '编码完成回调' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer internal token' })
  @ApiPortResult()
  async encodeVideoCallback(
    @Body() body: EncoderDoneCallbackDto,
    @Req() req: { user: { userId: string } },
  ) {
    await this.encoderService.encodeVideoCallback(body, req.user.userId);
    return portResult.success();
  }

  @Post('/encode-progress')
  @UseGuards(InternalAuthGuard)
  @ApiOperation({ summary: '编码进度回调' })
  @ApiPortResult()
  async encodeProgress(@Body() body: EncoderProgressDto) {
    await this.encoderService.encodeProgress(body);
    return portResult.success();
  }

  @Post('/encode-fail')
  @UseGuards(InternalAuthGuard)
  @ApiOperation({ summary: '编码失败回调' })
  @ApiPortResult()
  async encodeFail(
    @Body() body: EncoderFailDto,
    @Req() req: { user: { userId: string } },
  ) {
    await this.encoderService.encodeFail(body, req.user.userId);
    return portResult.success();
  }

  @Post('/sprite-done')
  @UseGuards(InternalAuthGuard)
  @ApiOperation({ summary: '雪碧图生成完成回调' })
  @ApiPortResult()
  async spriteDone(@Body() body: SpriteDoneCallbackDto) {
    await this.encoderService.spriteDone(body);
    return portResult.success();
  }
}
