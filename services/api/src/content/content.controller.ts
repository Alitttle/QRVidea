import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import { portResult } from '../common/common';
import { ContentService } from './content.service';

@Controller('content')
@UseGuards(ManageAuthGuard)
export class ContentController {
  constructor(private readonly content: ContentService) {}

  @Post('upload')
  async prepare(
    @Req() req: RequestWithUser,
    @Body() body: { name?: string; mime?: string; size?: number },
  ) {
    return portResult.success(
      '',
      await this.content.prepare(
        req.user.userid,
        req.user.ccUserId || req.user.userid,
        body,
      ),
    );
  }

  @Post(':id/complete')
  async complete(@Req() req: RequestWithUser, @Param('id') id: string) {
    return portResult.success(
      '',
      await this.content.complete(req.user.userid, id),
    );
  }

  @Post('link')
  async link(@Req() req: RequestWithUser, @Body() body: { url?: string }) {
    return portResult.success(
      '',
      await this.content.link(
        req.user.userid,
        req.user.ccUserId || req.user.userid,
        body,
      ),
    );
  }

  @Get()
  async list(
    @Req() req: RequestWithUser,
    @Query() query: { page?: string; keyword?: string; trash?: string },
  ) {
    return portResult.success(
      '',
      await this.content.list(req.user.userid, query),
    );
  }

  @Post(':id/:action')
  async change(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Param('action') action: string,
  ) {
    await this.content.change(req.user.userid, id, action);
    return portResult.success('');
  }
}
