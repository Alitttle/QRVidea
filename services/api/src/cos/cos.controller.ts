import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { CosService } from './cos.service';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from '../common/apiPortResult';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import { ViewerAuthGuard } from '../auth/guards/viewer.guard';
import { VideoColumnService } from '../video-column/video-column.service';
import { ColumnFormTemplateService } from '../video-column/column-form-template.service';
import { GetColumnCredentialQueryDto } from './dto/get-column-credential-query.dto';
import { GetFormTemplateCredentialQueryDto } from './dto/get-form-template-credential-query.dto';
import { GetMeterialCredentialQueryDto } from './dto/get-meterial-credential-query.dto';
import { PostPolicyDto } from './dto/post-policy.dto';
import { GetMaterialPostPolicyQueryDto } from './dto/get-material-post-policy-query.dto';
import { portResult } from '../common/common';
import { TrialService } from '../trial/trial.service';
import { TRIAL_LIMITS } from '../trial/trial-policy';

@Controller('cos')
export class CosController {
  constructor(
    private readonly cosService: CosService,
    private readonly videoColumnService: VideoColumnService,
    private readonly columnFormTemplateService: ColumnFormTemplateService,
    private readonly trialService: TrialService,
  ) {}

  @Get('/get-upload-credential')
  @ApiOperation({
    description: '获取上传token',
    summary: '获取上传token',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getUploadCredential(@Req() req?: RequestWithUser) {
    return req?.user && await this.trialService.isTrial(req.user.ccUserId || req.user.userid)
      ? this.cosService.getUploadCredential(TRIAL_LIMITS.fileBytes)
      : this.cosService.getUploadCredential();
  }

  @Get('/get-post-policy')
  @ApiOperation({
    description:
      '获取小程序（手机版）PostObject 直传签名。policy 的 conditions 已含 content-length-range（默认 500MB，' +
      'Apollo upload.applet.maxFileSize 可覆盖）与 starts-with $key。小程序 wx.uploadFile 的 formData ' +
      '必须带 x-oss-security-token。',
    summary: '获取小程序上传 PostObject 签名',
  })
  @ApiPortResult(PostPolicyDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getPostPolicy(@Req() req?: RequestWithUser) {
    return req?.user && await this.trialService.isTrial(req.user.ccUserId || req.user.userid)
      ? this.cosService.getPostPolicy(TRIAL_LIMITS.fileBytes)
      : this.cosService.getPostPolicy();
  }

  @Get('/get-material-post-policy')
  @ApiOperation({
    description:
      '获取小程序素材 PostObject 直传签名（素材桶 cuplayer-material）。' +
      'query type=image|audio|pdf|html（禁止 video）；' +
      'hasDate=Y|N 仅 html 生效（默认 Y），dir 走 getMaterialDir(ccUserId, hasDate===Y)；' +
      'image/audio/pdf 上限 50/200/100MB，html 约 2MB。wx.uploadFile formData 必须带 x-oss-security-token。',
    summary: '获取小程序素材上传 PostObject 签名',
  })
  @ApiPortResult(PostPolicyDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getMaterialPostPolicy(
    @Req() req: RequestWithUser,
    @Query() query: GetMaterialPostPolicyQueryDto,
  ) {
    const hasDate = query.hasDate === undefined ? true : query.hasDate === 'Y';
    if (await this.trialService.isTrial(req.user.ccUserId || req.user.userid)) return this.cosService.getMaterialPostPolicy(req.user.ccUserId, query.type, hasDate, TRIAL_LIMITS.fileBytes);
    return await this.cosService.getMaterialPostPolicy(
      req.user.ccUserId,
      query.type,
      hasDate,
    );
  }

  @Get('/get-meterial-credential')
  @ApiOperation({
    description:
      '获取素材上传token。查询参数 hasDate：Y 表示上传目录含日期路径，N 表示不含；不传默认 Y。' +
      '可选 type=image|audio|pdf：传了返回该类型的大小上限 maxFileSize（字节，与上传/替换同一真源）；不传响应形状不变。',
    summary: '获取素材上传token',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getMeterialCredential(
    @Req() req: RequestWithUser,
    @Query() query: GetMeterialCredentialQueryDto,
  ) {
    const hasDate = query.hasDate === undefined ? true : query.hasDate === 'Y';
    if (await this.trialService.isTrial(req.user.ccUserId || req.user.userid)) return this.cosService.getMeterialCredential(req.user.ccUserId, hasDate, query.type, TRIAL_LIMITS.fileBytes);
    // 不传 type 时保持历史调用形态（响应/调用方都不变）
    if (!query.type) {
      return await this.cosService.getMeterialCredential(
        req.user.ccUserId,
        hasDate,
      );
    }
    return await this.cosService.getMeterialCredential(
      req.user.ccUserId,
      hasDate,
      query.type,
    );
  }

  @Get('/get-column-credential')
  @ApiOperation({
    description:
      '获取专栏上传token（根据专栏id获取所属用户后返回该用户的素材上传凭证）',
    summary: '获取专栏上传token',
  })
  @ApiPortResult()
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  async getColumnCredential(@Query() query: GetColumnCredentialQueryDto) {
    const userId = await this.videoColumnService.getUserIdByColumnRid(
      query.rid,
    );
    if (!userId) {
      return portResult.fail('专栏不存在');
    }
    if (await this.trialService.isTrial(userId)) {
      await this.trialService.assertWritable(userId);
      return this.cosService.getMeterialCredential(userId, true, undefined, TRIAL_LIMITS.fileBytes);
    }
    return await this.cosService.getMeterialCredential(userId);
  }

  @Get('/get-form-template-credential')
  @ApiOperation({
    description:
      '获取信息登记模板对应账号的素材上传凭证（非专栏场景，如静态页独立表单中的图片字段）',
    summary: '获取表单模板上传token（非专栏）',
  })
  @ApiPortResult()
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  async getFormTemplateCredential(
    @Query() query: GetFormTemplateCredentialQueryDto,
  ) {
    const userId =
      await this.columnFormTemplateService.getTemplateOwnerUserIdByTemplateId(
        query.formTemplateId,
      );
    if (!userId) {
      return portResult.fail('表单模板不存在');
    }
    if (await this.trialService.isTrial(userId)) {
      await this.trialService.assertWritable(userId);
      return this.cosService.getMeterialCredential(userId, true, undefined, TRIAL_LIMITS.fileBytes);
    }
    return await this.cosService.getMeterialCredential(userId);
  }
}
