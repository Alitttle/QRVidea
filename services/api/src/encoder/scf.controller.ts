import { Body, Controller, Headers, HttpCode, Post } from '@nestjs/common';
import { ScfTranscodeService } from './scf-transcode.service';

@Controller('vod/encoder')
export class ScfController {
  constructor(private readonly scf: ScfTranscodeService) {}
  @Post('scf-pull')
  @HttpCode(200)
  pull(
    @Body() body: Record<string, unknown>,
    @Headers('x-qrvidea-timestamp') timestamp: string,
    @Headers('x-qrvidea-signature') signature: string,
  ) {
    return this.scf.pull(body, timestamp || '', signature || '');
  }
  // Dedicated HMAC authentication; no login cookie, broad internal JWT or public source URL.
  @Post('scf-callback')
  @HttpCode(200)
  callback(
    @Body() body: Record<string, unknown>,
    @Headers('x-qrvidea-timestamp') timestamp: string,
    @Headers('x-qrvidea-signature') signature: string,
  ) {
    return this.scf.callback(body, timestamp || '', signature || '');
  }
}
