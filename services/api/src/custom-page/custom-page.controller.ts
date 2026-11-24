import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import {
  ApiExtraModels,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { CustomPageService } from './custom-page.service';
import {
  ChatWithLlmDto,
  ChatWithLlmResDto,
  CreateCustomPageDto,
  CustomPageItemDto,
  CustomPageListDto,
  CustomPageListResDto,
  ModifyTextWithLlmDto,
  PublishCustomPageDto,
  UpdateCustomPageDto,
} from './dto/custom-page.dto';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import { ApiPortResult } from '../common/apiPortResult';
import { PortResultType, portResult } from '../common/common';
import config from '../config';
import { canManageCustomPageOrColumn } from '../user-children/sub-account-feature-acl';

@Controller('custom-page')
@ApiTags('自定义页面')
@ApiExtraModels(
  CustomPageItemDto,
  CustomPageListResDto,
  CreateCustomPageDto,
  UpdateCustomPageDto,
  PublishCustomPageDto,
  ChatWithLlmDto,
  ChatWithLlmResDto,
  ModifyTextWithLlmDto,
)
@UseGuards(ManageAuthGuard)
@ApiSecurity('manage-token')
export class CustomPageController {
  constructor(private readonly customPageService: CustomPageService) {}

  private assertLlmEnabled(): string | null {
    if (config.deployMode === 'private') {
      return '私有化部署未启用 LLM';
    }
    return null;
  }

  private denyIfNoWrite(req: RequestWithUser) {
    const acl = canManageCustomPageOrColumn(req.user);
    if (!acl.allowWrite) {
      return portResult.fail(acl.reason || '无权限');
    }
    return null;
  }

  private denyIfNoDelete(req: RequestWithUser) {
    const acl = canManageCustomPageOrColumn(req.user);
    if (!acl.allowDelete) {
      return portResult.fail(
        acl.allowWrite ? '子账号不可删除超级二维码' : acl.reason || '无权限',
      );
    }
    return null;
  }

  @Get('list')
  @ApiOperation({
    summary: '获取自定义页面列表',
    description: '按页码、每页条数和关键字获取自定义页面列表',
  })
  @ApiPortResult()
  async getCustomPageList(
    @Req() req: RequestWithUser,
    @Query() query: CustomPageListDto,
  ): Promise<PortResultType<CustomPageListResDto>> {
    const denied = this.denyIfNoWrite(req);
    if (denied) {
      return denied as PortResultType<CustomPageListResDto>;
    }
    const result = await this.customPageService.getList(
      req.user.ccUserId,
      query,
    );
    return portResult.success('', result);
  }

  @Get(':id')
  @ApiOperation({
    summary: '获取自定义页面详情',
    description: '根据 ID 获取单个自定义页面详情',
  })
  @ApiParam({ name: 'id', description: '自定义页面ID' })
  @ApiPortResult()
  async getCustomPageDetail(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    return this.customPageService.getById(req.user.ccUserId, id);
  }

  @Post('create')
  @ApiOperation({
    summary: '创建自定义页面',
    description: '创建一个新的自定义页面，初始状态为 draft',
  })
  @ApiPortResult()
  async createCustomPage(
    @Req() req: RequestWithUser,
    @Body() body: CreateCustomPageDto,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    return this.customPageService.create(req.user.ccUserId, body);
  }

  @Post(':id/update')
  @ApiOperation({
    summary: '更新自定义页面（保存草稿）',
    description:
      '更新页面基础信息和草稿资源地址（htmlUrl/cssUrl/jsUrl、previewUrl、status 等），用于保存草稿。保存前会校验页面名称、描述，并请求 htmlUrl 对应网址地址拉取 HTML 正文，一并走保利威「系统默认严禁词」接口；命中严禁词时保存失败并返回原因与 badwords；拉取 HTML 失败时保存失败并返回原因。previewUrl 为 OSS 预览页地址（由 get-meterial-credential 凭证上传得到），约一天后自动从 OSS 删除',
  })
  @ApiParam({ name: 'id', description: '自定义页面ID' })
  @ApiPortResult()
  async updateCustomPage(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() body: UpdateCustomPageDto,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    return this.customPageService.update(req.user.ccUserId, id, body);
  }

  @Post(':id/delete')
  @ApiOperation({
    summary: '删除自定义页面',
    description: '根据 ID 删除自定义页面',
  })
  @ApiParam({ name: 'id', description: '自定义页面ID' })
  @ApiPortResult()
  async deleteCustomPage(@Req() req: RequestWithUser, @Param('id') id: string) {
    const denied = this.denyIfNoDelete(req);
    if (denied) return denied;
    return this.customPageService.delete(req.user.ccUserId, id);
  }

  @Post(':id/publish')
  @ApiOperation({
    summary: '发布自定义页面',
    description:
      '将合并后的完整 HTML 页面地址写入 fullHtmlUrl，并将状态更新为 published',
  })
  @ApiParam({ name: 'id', description: '自定义页面ID' })
  @ApiPortResult()
  async publishCustomPage(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() body: PublishCustomPageDto,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    return this.customPageService.publish(req.user.ccUserId, id, body);
  }

  @Post(':id/unpublish')
  @ApiOperation({
    summary: '取消发布自定义页面',
    description:
      '将状态改回 draft，清除 fullHtmlUrl/fullHtmlHash，并删除 OSS（素材桶）上对应的已发布页面文件',
  })
  @ApiParam({ name: 'id', description: '自定义页面ID' })
  @ApiPortResult()
  async unpublishCustomPage(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    return this.customPageService.unpublish(req.user.ccUserId, id);
  }

  @Post('chat')
  @ApiOperation({
    summary: '聊天编辑页面（流式）',
    description:
      '将用户聊天内容和当前 GrapesJS HTML 发送给 LLM，以 SSE 流式返回 LLM 生成的 HTML 片段，避免长时等待超时',
  })
  async chatWithLlm(
    @Body() body: ChatWithLlmDto,
    @Res({ passthrough: false }) res: Response,
  ) {
    const disabled = this.assertLlmEnabled();
    if (disabled) {
      res.status(404).json(portResult.info(disabled, 404));
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    try {
      for await (const chunk of this.customPageService.chatWithLlmStream(
        body,
      )) {
        const payload: { content?: string; reasoningContent?: string } = {};
        if (chunk.content !== undefined) payload.content = chunk.content;
        if (chunk.reasoningContent !== undefined)
          payload.reasoningContent = chunk.reasoningContent;
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : '调用 LLM 失败，请稍后重试';
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    } finally {
      res.end();
    }
  }

  @Post('llm/modify-text')
  @ApiOperation({
    summary: '按提示词改写或生成文本（流式）',
    description:
      '传入提示词（必填）与可选原文；原文可为空或省略，模型将仅按提示词生成文本。以 SSE 流式返回正文片段，事件格式与 POST /custom-page/chat 一致。使用 deepseek-chat。',
  })
  async modifyTextWithLlmStream(
    @Body() body: ModifyTextWithLlmDto,
    @Res({ passthrough: false }) res: Response,
  ) {
    const disabled = this.assertLlmEnabled();
    if (disabled) {
      res.status(404).json(portResult.info(disabled, 404));
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    try {
      for await (const chunk of this.customPageService.modifyTextWithLlmStream(
        body,
      )) {
        const payload: { content?: string; reasoningContent?: string } = {};
        if (chunk.content !== undefined) payload.content = chunk.content;
        if (chunk.reasoningContent !== undefined)
          payload.reasoningContent = chunk.reasoningContent;
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : '调用 LLM 失败，请稍后重试';
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    } finally {
      res.end();
    }
  }
}
