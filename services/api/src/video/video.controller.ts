import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  Get,
  Query,
  Param,
  UploadedFile,
  UseInterceptors,
  Res,
  ForbiddenException,
} from '@nestjs/common';
import { VideoService } from './video.service';
import { SharePageFooterService } from './share-page-footer.service';
import { ApiPortResult } from '../common/apiPortResult';
import {
  CancelUploadDto,
  DeleteVideoDto,
  DeleteVideosDto,
  EditVideoDto,
  GetVideoInfoDto,
  GetVideoListDto,
  RecoverVideoDto,
  ReviewVideoDto,
  UploadHeartBeatDto,
  UploadVideoDto,
  UploadVideoFailDto,
  UploadVideoSuccessDto,
  VideoViewDto,
  UpdateWechatPageInfoDto,
  VideoCoverUploadDto,
  CheckChangeVideoDto,
  BarcodeDto,
  EditpoolFimageDto,
  SavePlayProfileDto,
  SaveVideoBaseDto,
  UploadImageToOssDto,
} from './dto/video.dto';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import {
  ApiExtraModels,
  ApiTags,
  ApiOperation,
  ApiSecurity,
  ApiConsumes,
} from '@nestjs/swagger';
import { portResult } from '../common/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { Response } from 'express';
import {
  HostSettingSaveDto,
  SharePageFooterSettingUpdateParam,
  SharePageFooterViewDto,
  VideoSettingPostDto,
} from './dto/video.dto';

const fileInterceptor = FileInterceptor('file', {
  storage: diskStorage({
    destination: './uploads/temp',
    filename: (req, file, cb) => {
      const randomName = Array(32)
        .fill(null)
        .map(() => Math.round(Math.random() * 16).toString(16))
        .join('');
      return cb(null, `${randomName}${extname(file.originalname)}`);
    },
  }),
  fileFilter: (req, file, cb) => {
    // 只允许图片文件
    if (file.mimetype.match(/\/(jpg|jpeg|png|gif|webp)$/)) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

@Controller('video')
@ApiTags('视频')
@ApiExtraModels(
  GetVideoInfoDto,
  VideoViewDto,
  UpdateWechatPageInfoDto,
  VideoCoverUploadDto,
  BarcodeDto,
)
export class VideoController {
  constructor(
    private readonly videoService: VideoService,
    private readonly sharePageFooterService: SharePageFooterService,
  ) {}

  @Get('test')
  @ApiOperation({
    summary: '测试',
    description: '测试',
  })
  @ApiPortResult()
  test() {
    return portResult.success('success');
  }

  @Post('upload')
  @ApiOperation({
    summary: '上传视频',
    description: '上传视频',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async uploadVideo(@Req() req: RequestWithUser, @Body() body: UploadVideoDto) {
    const ip =
      req.headers['cdn-src-ip'] ||
      req.headers['x-forwarded-for'] ||
      req.socket.remoteAddress ||
      '';
    return await this.videoService.uploadVideo({
      user: req.user,
      body,
      ip: Array.isArray(ip) ? ip[0] : ip,
    });
  }

  @Post('upload-success')
  @ApiOperation({
    summary: '上传视频成功',
    description: '上传视频成功',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async uploadVideoSuccess(
    @Body() body: UploadVideoSuccessDto,
    @Req() req: RequestWithUser,
  ) {
    return await this.videoService.uploadVideoSuccess(req.user.userid, body);
  }

  @Post('upload-fail')
  @ApiOperation({
    summary: '上传视频失败',
    description: '上传视频失败',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async uploadVideoFail(
    @Body() body: UploadVideoFailDto,
    @Req() req: RequestWithUser,
  ) {
    return await this.videoService.uploadVideoFail(req.user.userid, body);
  }

  @Post('cancel-upload')
  @ApiOperation({
    summary: '取消上传视频',
    description: '取消上传视频',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async cancelUpload(
    @Req() req: RequestWithUser,
    @Body() body: CancelUploadDto,
  ) {
    return await this.videoService.cancelUpload(req.user.userid, body);
  }

  @Post('/upload-heartbeat')
  @ApiOperation({
    description: '视频上传心跳',
    summary: '视频上传心跳',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async uploadHeartBeat(
    @Req() req: RequestWithUser,
    @Body() body: UploadHeartBeatDto,
  ) {
    return await this.videoService.uploadHeartBeat(req.user.userid, body);
  }

  @Post('edit-video')
  @ApiOperation({
    summary: '编辑视频',
    description: '编辑视频',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async editVideo(@Req() req: RequestWithUser, @Body() body: EditVideoDto) {
    return await this.videoService.editVideo(req.user.userid, body);
  }

  @Post('review')
  @ApiOperation({
    summary: '审核视频',
    description: '审核通过后发布视频；审核不通过时记录原因。',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async reviewVideo(
    @Req() _req: RequestWithUser,
    @Body() _body: ReviewVideoDto,
  ) {
    throw new ForbiddenException('视频审核仅限平台超管操作');
  }

  @Get('review-history/:videoPoolId')
  @ApiOperation({
    summary: '查看当前账号视频审核记录',
    description: '商家只能查看自己账号视频的审核过程和审核意见。',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getReviewHistory(
    @Req() req: RequestWithUser,
    @Param('videoPoolId') videoPoolId: string,
  ) {
    return this.videoService.getReviewHistory(
      req.user.ccUserId,
      videoPoolId,
      req.user.childuserid,
    );
  }

  @Post('delete-video')
  @ApiOperation({
    summary: '删除视频',
    description: '删除视频',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async deleteVideo(@Req() req: RequestWithUser, @Body() body: DeleteVideoDto) {
    return await this.videoService.deleteVideo(req.user.userid, body);
  }

  /**
   * 彻底删除视频
   */
  @Post('delete_videos')
  @ApiOperation({
    summary: '彻底删除视频',
    description: '彻底删除视频',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async deleteVideos(
    @Req() req: RequestWithUser,
    @Body() body: DeleteVideosDto,
  ) {
    return await this.videoService.deleteVideos(req.user.userid, body);
  }

  @Post('recover-video')
  @ApiOperation({
    summary: '恢复视频',
    description: '恢复视频',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async recoverVideo(
    @Req() req: RequestWithUser,
    @Body() body: RecoverVideoDto,
  ) {
    return await this.videoService.recoverVideo(req.user.userid, body);
  }

  @Get('get-video-list')
  @ApiOperation({
    summary: '获取视频列表',
    description: '获取视频列表',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getVideoList(
    @Req() req: RequestWithUser,
    @Query() query: GetVideoListDto,
  ) {
    return await this.videoService.getVideoList(
      req.user.ccUserId,
      query,
      req.user.childuserid,
    );
  }

  @Get('get-deleted-video-list')
  @ApiOperation({
    summary: '获取回收站视频列表',
    description: '获取回收站视频列表',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getDeletedVideoList(
    @Req() req: RequestWithUser,
    @Query() query: GetVideoListDto,
  ) {
    return await this.videoService.getDeletedVideoList(
      req.user.ccUserId,
      query,
      req.user.childuserid,
    );
  }

  @Get('get-video-info')
  @ApiOperation({
    summary: '获取视频信息',
    description: '获取视频信息',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult(VideoViewDto)
  async getVideoInfo(
    @Query() query: GetVideoInfoDto,
    @Req() req: RequestWithUser,
  ) {
    return await this.videoService.getVideoInfo(query.vid, req.user.userid);
  }

  // 保存视频配置
  @Post('save-video-config')
  @ApiOperation({
    summary: '保存视频配置',
    description: '保存视频配置',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async updateWechatPageInfo(
    @Req() req: RequestWithUser,
    @Body() body: UpdateWechatPageInfoDto,
  ) {
    await this.videoService.updateWechatPageInfo(req.user.userid, body);
    return portResult.success('');
  }

  @Post('cover-upload')
  @ApiOperation({
    summary: '上传视频封面图片',
    description:
      '上传视频封面图片（图片上传接口，multipart/form-data，字段名 file）',
  })
  @ApiConsumes('multipart/form-data')
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UseInterceptors(fileInterceptor)
  async videoCoverUpload(
    @Req() req: RequestWithUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: VideoCoverUploadDto,
  ) {
    return await this.videoService.videoCoverUpload({
      userid: req.user.userid,
      dto,
      file,
    });
  }

  @Post('image-upload')
  @ApiOperation({
    summary: '上传图片',
    description: '上传图片（图片上传接口，multipart/form-data，字段名 file）',
  })
  @ApiConsumes('multipart/form-data')
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UseInterceptors(fileInterceptor)
  async imageUpload(
    @Req() req: RequestWithUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadImageToOssDto,
  ) {
    return await this.videoService.uploadImageToOss({
      userid: req.user.userid,
      file,
      dto,
    });
  }

  @Get('check-change-video')
  @ApiOperation({
    summary: '替换视频的前置检查',
    description: '替换视频的前置检查',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async checkChangeVideo(
    @Req() req: RequestWithUser,
    @Query() query: CheckChangeVideoDto,
  ) {
    const result = await this.videoService.checkChangeVideo(req.user, query);
    if (!result.canNext) {
      return portResult.fail(result.message);
    }
    return portResult.success('success');
  }

  @Get('barcode')
  @ApiOperation({
    summary: '生成二维码',
    description: '生成二维码',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async generateBarcode(
    @Query() query: BarcodeDto,
    @Res() res: Response,
  ): Promise<void> {
    const { url } = query;
    const qrBuffer = await this.videoService.generateBarcode(url);
    res.setHeader('Content-Type', 'image/png');
    res.send(qrBuffer);
  }

  @Post('editpool_fimage')
  @ApiOperation({
    summary: '更换小图(替换第一张封面图)',
    description: '更换小图(替换第一张封面图)',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async editpoolFimage(
    @Req() req: RequestWithUser,
    @Body() body: EditpoolFimageDto,
  ) {
    return await this.videoService.editpoolFimage(req.user.userid, body);
  }

  @Post('save-play-profile')
  @ApiOperation({
    summary: '保存播放器设置',
    description: '保存播放器设置，支持单个视频或批量视频设置',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async savePlayProfile(
    @Req() req: RequestWithUser,
    @Body() body: SavePlayProfileDto,
  ) {
    return this.videoService.savePlayProfile(req.user.userid, body);
  }

  @Get('get-share-page-foolter')
  @ApiOperation({ summary: '获取分享页页脚配置' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getSharePageFoolterSetting(@Req() req: RequestWithUser) {
    return this.videoService.getSharePageFoolterSetting(req.user.userid);
  }

  @Get('share-page-footer/:userId')
  @ApiOperation({ summary: '获取分享页页脚展示配置（访客端）' })
  @ApiPortResult(SharePageFooterViewDto)
  async getSharePageFooterForWatch(@Param('userId') userId: string) {
    const footer = await this.sharePageFooterService.resolveForWatch(userId);
    return portResult.success('', footer);
  }

  // ===== Share Page Footer Setting =====
  @Post('share-page/update')
  @ApiOperation({ summary: '更新分享页页脚配置' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async updateSharePageFooter(
    @Req() req: RequestWithUser,
    @Body() body: SharePageFooterSettingUpdateParam,
  ) {
    return this.videoService.updateSharePageFooterConfig(req.user.userid, body);
  }

  @Get('get-host-setting')
  @ApiOperation({ summary: '获取域名配置' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getHostSetting(@Req() req: RequestWithUser) {
    return this.videoService.getHostSetting(req.user.userid);
  }

  // ===== Host Setting Save =====
  @Post('/secure/setting/host_setting_save')
  @ApiOperation({ summary: '保存播放域名设置' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async hostSettingSave(
    @Req() req: RequestWithUser,
    @Body() body: HostSettingSaveDto,
  ) {
    return this.videoService.saveHostSetting(req.user.userid, body);
  }

  @Post('/secure/setting/video')
  @ApiOperation({ summary: '保存视频设置' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async saveVideoSetting(
    @Req() req: RequestWithUser,
    @Body() body: VideoSettingPostDto,
  ) {
    return await this.videoService.saveVideoSetting(req.user.userid, body);
  }

  @Get('/secure/setting/video')
  @ApiOperation({ summary: '获取视频设置' })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getVideoSetting(@Req() req: RequestWithUser) {
    return await this.videoService.getVideoSetting(req.user.userid);
  }

  @Post('modify-video-base')
  @ApiOperation({
    summary: '保存视频基本设置',
    description: '保存视频基本设置',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async saveVideoBase(
    @Req() req: RequestWithUser,
    @Body() body: SaveVideoBaseDto,
  ) {
    return await this.videoService.saveVideoBase(req.user.userid, body);
  }
}
