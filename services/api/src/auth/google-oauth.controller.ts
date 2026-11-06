import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { GoogleAuthGuard } from './google-auth.guard';
import { AuthService } from './auth.service';
import { GoogleOauthSessionUser } from './google-oauth.types';

/**
 * OAuth2 回调挂在根路径，与 overseas-vod / global-live-server 一致。
 */
@ApiTags('OAuth2 回调')
@Controller()
export class GoogleOauthRedirectController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({
    summary: 'Google OAuth2 回调（由 Google 重定向，非前端直接调用）',
  })
  @UseGuards(GoogleAuthGuard)
  @Get('oauth2/redirect/google')
  async oauth2ForGoogle(
    @Req() req: Request,
    @Query() query: { state: string },
    @Res() res: Response,
  ) {
    return this.authService.oauth2ForGoogle(
      req as Request & { user?: GoogleOauthSessionUser },
      query,
      res,
    );
  }
}
