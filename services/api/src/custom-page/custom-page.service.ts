import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, In, Repository } from 'typeorm';
import OpenAI from 'openai';
import { CustomPage, CustomPageStatus } from './entity/custom-page.entity';
import { User } from '../user/entity/user.entity';
import {
  ChatWithLlmDto,
  CreateCustomPageDto,
  CustomPageItemDto,
  CustomPageListDto,
  CustomPageListResDto,
  ModifyTextWithLlmDto,
  PublishCustomPageDto,
  UpdateCustomPageDto,
} from './dto/custom-page.dto';
import { portResult } from '../common/common';
import { getAliCdnAuthUrl } from '../common/ali-credential';
import { CosService } from '../cos/cos.service';
import config from '../config';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';

/** 保存草稿后预览页 OSS 文件保留时长（1 天），与 worker 定时删除逻辑一致 */
const PREVIEW_URL_DELETE_AFTER_MS = 24 * 60 * 60 * 1000;

const CHAT_SYSTEM_PROMPT = `你是一个专业的前端开发助手，擅长编辑 GrapesJS 生成的 HTML 页面。
用户会提供当前页面的 HTML 内容和修改要求，你需要根据要求修改 HTML 并返回完整的新 HTML。
要求：
1. 只返回修改后的完整 HTML，不要添加任何说明文字、markdown 代码块标记或其他内容
2. 保持原有的 GrapesJS 数据属性（data-gjs-* 等）不变，除非用户明确要求修改
3. 确保返回的 HTML 结构完整且有效
4. 需要包含css样式，样式需要写在style标签中
5. 新增或替换整块版面时，必须优先使用下文「侧栏组件预设目录」中的占位标签 <id></id>；只有在目录中确实没有合适模块时才手写，且手写部分必须与下文「预设风格规范」中的主题变量、圆角、间距体系一致，避免与侧栏预设视觉脱节
6. 未要求修改的部分必须原样保留：用户没有点名要改的页面、区块、组件节点，其标签结构、class、内联 style、以及所有 data-*（含 data-gjs-*、data-page-id 等）必须与输入 HTML 一致，禁止删除、合并、用无样式占位替换或「精简」导致样式丢失。多 Tab 底部导航场景下，只允许在用户明确说明的 data-page-id 对应 page-container 内增改内容；其余 page-container 及其子树须与输入完全一致后再输出

Constrants:
1. div不要加min-height，容易导致div里面的内容没有占满div
2. 单页面（没有底部导航）场景下，不需要额外包裹 page-container 这层 section；保持结构简洁，直接在现有页面主容器内组织内容即可
3. 新增任何可点击元素（如 button、可点击的 a、可点击卡片等）时，必须包含 class="nav-list"（若已有 class，请把 nav-list 合并进去，不要覆盖原 class）
`;

/** 纯文本改写/生成接口固定使用 DeepSeek Chat（非 reasoner） */
const MODIFY_TEXT_LLM_MODEL = 'deepseek-chat';

const MODIFY_TEXT_SYSTEM_PROMPT = `你是文本编辑助手。用户会提供「提示词」和可选的「原文」。
若提供非空原文：请严格按提示词对原文进行修改、润色、扩写或缩写，输出最终结果。
若未提供原文或原文为空：请仅根据提示词生成用户需要的文本。
只输出最终结果正文，不要输出解释、前言、markdown 代码块标记或「以下是…」等套话。`;

const CHAT_PRESET_CATALOG_PROMPT_SUFFIX = `

【侧栏组件预设占位 — 默认优先使用】
下列 id 为编辑器侧栏中的成品模块（说明里 [分类] 表示类型：标题、正文、图片、导航、分类、视频等）。搭站、改版、加区块时请按此流程：
1）先通读全表，按用户意图选出语义最接近的一条或多条；能用多块占位组合完成的，不要用一大段手写 HTML 替代。
2）输出成对标签 <下表中的id></下表中的id>，开始/结束标签名与表中 id 完全一致（含大小写），中间不写任何内容；禁止编造表中不存在的 id。
3）可连续插入多个不同 id 的占位；可与少量外层 section/div 组合以控制顺序。
4）仅当没有任何一条说明与需求相近时，才手写该局部；手写须遵守上文「预设风格规范」。
示例：<content-01></content-01>、<title-02></title-02>、<category-level1-grid></category-level1-grid>。若用户只要求改字色、改一句文案等微调，可直接改现有 HTML，不必使用占位。
`;

function formatPresetCatalogForPrompt(
  catalog: NonNullable<ChatWithLlmDto['presetCatalog']>,
): string {
  return catalog
    .map((row) => `- id: ${row.id}\n  说明: ${row.previewText}`)
    .join('\n');
}

@Injectable()
export class CustomPageService {
  private readonly openai: OpenAI;

  constructor(
    @InjectRepository(CustomPage, 'polyv')
    private readonly customPageRepository: Repository<CustomPage>,
    @InjectRepository(User, 'default')
    private readonly userRepository: Repository<User>,
    private readonly cosService: CosService,
    private readonly materialCdnService: MaterialCdnService,
    private readonly watchCdnPurgeService: WatchCdnPurgeService,
  ) {
    this.openai = new OpenAI({
      baseURL: config.llmConfig.baseURL,
      apiKey: config.llmConfig.apiKey,
    });
  }

  private toItemDto(
    entity: CustomPage,
    options?: { company?: string | null },
  ): CustomPageItemDto {
    return {
      id: entity.id,
      company: options?.company ?? undefined,
      pageName: entity.pageName,
      description: entity.description,
      status: entity.status,
      htmlUrl: entity.htmlUrl ? getAliCdnAuthUrl(entity.htmlUrl) : undefined,
      cssUrl: entity.cssUrl ? getAliCdnAuthUrl(entity.cssUrl) : undefined,
      jsUrl: entity.jsUrl ? getAliCdnAuthUrl(entity.jsUrl) : undefined,
      fullHtmlUrl: entity.fullHtmlUrl
        ? this.getCustomPageUrl(entity.fullHtmlUrl)
        : undefined,
      fullHtmlHash: entity.fullHtmlHash,
      previewUrl: entity.previewUrl
        ? this.getCustomPageUrl(entity.previewUrl)
        : undefined,
      createdAt: entity.ptime,
      updatedAt: entity.lmodify,
    };
  }

  private assertAccountId(userid: string): void {
    if (typeof userid !== 'string' || !userid.trim()) {
      throw new ForbiddenException('Falta el identificador de la cuenta.');
    }
  }

  async getList(
    userid: string,
    params: CustomPageListDto,
  ): Promise<CustomPageListResDto> {
    this.assertAccountId(userid);
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 20;

    const where: Partial<CustomPage> = {
      userid,
    };

    if (params.keyword?.trim()) {
      Object.assign(where, {
        pageName: Like(`%${params.keyword.trim()}%`),
      });
    }

    const [list, total] = await this.customPageRepository.findAndCount({
      where,
      order: {
        ptime: 'DESC',
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      list: list.map((item) => this.toItemDto(item)),
      total,
    };
  }

  async getGlobalList(
    params: CustomPageListDto,
  ): Promise<CustomPageListResDto> {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 20;

    const where: Partial<CustomPage> = {};

    if (params.keyword?.trim()) {
      Object.assign(where, {
        pageName: Like(`%${params.keyword.trim()}%`),
      });
    }

    if (params.userid?.trim()) {
      Object.assign(where, {
        userid: params.userid.trim(),
      });
    }

    const [list, total] = await this.customPageRepository.findAndCount({
      where,
      order: {
        lmodify: 'DESC',
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    const companyMap = await this.queryCompanyMapByUserIds(
      list.map((item) => item.userid),
    );

    return {
      list: list.map((item) =>
        this.toItemDto(item, {
          company: companyMap.get(item.userid) ?? null,
        }),
      ),
      total,
    };
  }

  private async queryCompanyMapByUserIds(
    userIds: string[],
  ): Promise<Map<string, string>> {
    const normalizedUserIds = Array.from(
      new Set((userIds ?? []).map((item) => item?.trim()).filter(Boolean)),
    );
    if (normalizedUserIds.length === 0) {
      return new Map<string, string>();
    }

    const rows = await this.userRepository.find({
      where: { userId: In(normalizedUserIds) },
      select: { userId: true, company: true },
    });

    const map = new Map<string, string>();
    for (const row of rows) {
      map.set(row.userId, row.company?.trim() || '-');
    }
    return map;
  }

  async getById(userid: string, id: string) {
    this.assertAccountId(userid);
    const entity = await this.customPageRepository.findOne({
      where: {
        id,
        userid,
      },
    });

    if (!entity) {
      return portResult.fail('自定义页面不存在');
    }

    return portResult.success('', this.toItemDto(entity));
  }

  async create(userid: string, dto: CreateCustomPageDto) {
    this.assertAccountId(userid);
    const now = new Date();
    const entity = this.customPageRepository.create({
      userid,
      pageName: dto.pageName,
      description: dto.description,
      status: CustomPageStatus.DRAFT,
      htmlUrl: undefined,
      cssUrl: undefined,
      jsUrl: undefined,
      fullHtmlUrl: undefined,
      ptime: now,
      lmodify: now,
    });

    const saved = await this.customPageRepository.save(entity);
    return portResult.success('', this.toItemDto(saved));
  }

  async update(userid: string, id: string, dto: UpdateCustomPageDto) {
    this.assertAccountId(userid);
    const entity = await this.customPageRepository.findOne({
      where: {
        id,
        userid,
      },
    });

    if (!entity) {
      return portResult.fail('自定义页面不存在');
    }

    if (dto.pageName !== undefined) {
      entity.pageName = dto.pageName;
    }
    if (dto.description !== undefined) {
      entity.description = dto.description;
    }
    if (dto.htmlUrl !== undefined) {
      entity.htmlUrl = dto.htmlUrl;
    }
    if (dto.cssUrl !== undefined) {
      entity.cssUrl = dto.cssUrl;
    }
    if (dto.jsUrl !== undefined) {
      entity.jsUrl = dto.jsUrl;
    }
    if (dto.status !== undefined) {
      entity.status = dto.status;
    }
    if (dto.previewUrl !== undefined) {
      const oldPreviewUrl = entity.previewUrl;
      if (oldPreviewUrl && oldPreviewUrl !== dto.previewUrl) {
        await this.cosService.deleteMaterialPreviewObject(oldPreviewUrl);
      }
      entity.previewUrl = dto.previewUrl;
      entity.previewUrlDeleteAt = new Date(
        Date.now() + PREVIEW_URL_DELETE_AFTER_MS,
      );
    }
    entity.lmodify = new Date();

    const saved = await this.customPageRepository.save(entity);

    if (entity.fullHtmlUrl) {
      this.purgeMaterialCdn(entity.userid, entity.fullHtmlUrl);
    }
    return portResult.success('', this.toItemDto(saved));
  }

  private getCustomPageUrl(url: string) {
    const publicUrl = getAliCdnAuthUrl(url);
    if (config.deployMode === 'private') {
      try {
        const parsed = new URL(publicUrl);
        const materialPrefix = '/vod-material';
        const materialPath = parsed.pathname.startsWith(`${materialPrefix}/`)
          ? parsed.pathname.slice(materialPrefix.length)
          : parsed.pathname;
        return `${String(config.watchDomain).replace(/\/$/, '')}/custom-page${materialPath}${parsed.search}${parsed.hash}`;
      } catch {
        return publicUrl;
      }
    }
    // 统一走 watchDomain（pre: pre-v.qrveo.com / prod: v.qrveo.com），不再硬编码国内 cb.plvideo.cn
    return publicUrl.replace(
      `https://${config.materialCdnDomain}`,
      `${config.watchDomain}/custom-page`,
    );
  }

  async delete(userid: string, id: string) {
    this.assertAccountId(userid);
    const entity = await this.customPageRepository.findOne({
      where: {
        id,
        userid,
      },
    });

    if (!entity) {
      return portResult.fail('自定义页面不存在');
    }

    if (entity.fullHtmlUrl) {
      await this.delFromOss(entity.userid, entity.fullHtmlUrl);
    }
    if (entity.previewUrl) {
      await this.delFromOss(entity.userid, entity.previewUrl);
    }

    const result = await this.customPageRepository.delete({
      id,
      userid,
    });

    if (!result.affected) {
      return portResult.fail('自定义页面不存在');
    }

    return portResult.success('');
  }

  async deleteGlobalById(id: string) {
    const entity = await this.customPageRepository.findOne({
      where: {
        id,
      },
    });

    if (!entity) {
      return portResult.fail('自定义页面不存在');
    }

    if (entity.fullHtmlUrl) {
      await this.delFromOss(entity.userid, entity.fullHtmlUrl);
    }
    if (entity.previewUrl) {
      await this.delFromOss(entity.userid, entity.previewUrl);
    }

    const result = await this.customPageRepository.delete({
      id,
    });

    if (!result.affected) {
      return portResult.fail('自定义页面不存在');
    }

    return portResult.success('');
  }

  async publish(userid: string, id: string, dto: PublishCustomPageDto) {
    this.assertAccountId(userid);
    const entity = await this.customPageRepository.findOne({
      where: {
        id,
        userid,
      },
    });

    if (!entity) {
      return portResult.fail('自定义页面不存在');
    }

    if (entity.fullHtmlUrl) {
      this.purgeMaterialCdn(entity.userid, entity.fullHtmlUrl);
    }

    entity.fullHtmlUrl = dto.fullHtmlUrl;
    entity.fullHtmlHash = dto.fullHtmlHash;
    entity.status = CustomPageStatus.PUBLISHED;
    entity.lmodify = new Date();

    const saved = await this.customPageRepository.save(entity);
    return portResult.success('', this.toItemDto(saved));
  }

  /**
   * 取消发布：状态改为 draft，清除 fullHtmlUrl/fullHtmlHash，并删除 OSS 上对应的页面文件（与 get-meterial-credential 上传的素材同桶）。
   */
  async unpublish(userid: string, id: string) {
    this.assertAccountId(userid);
    const entity = await this.customPageRepository.findOne({
      where: {
        id,
        userid,
      },
    });

    if (!entity) {
      return portResult.fail('自定义页面不存在');
    }

    if (entity.fullHtmlUrl) {
      await this.delFromOss(entity.userid, entity.fullHtmlUrl);
    }

    entity.fullHtmlUrl = undefined;
    entity.fullHtmlHash = undefined;
    entity.status = CustomPageStatus.DRAFT;
    entity.lmodify = new Date();

    const saved = await this.customPageRepository.save(entity);
    return portResult.success('', this.toItemDto(saved));
  }

  async delFromOss(userid: string, materialUrl: string) {
    await this.cosService.deleteMaterialPreviewObject(materialUrl);
    this.purgeMaterialCdn(userid, materialUrl);
  }

  private purgeMaterialCdn(userid: string, materialUrl: string): void {
    this.materialCdnService.enqueue([getAliCdnAuthUrl(materialUrl)]);
    void this.watchCdnPurgeService.purgeCustomPages([
      { userId: userid, materialPath: materialUrl },
    ]);
  }

  /**
   * 流式调用 LLM，逐块 yield 内容与思维链，供 SSE 等流式响应使用。
   * 若 LLM 调用失败或未返回有效内容，会抛出错误。
   * 支持 DeepSeek Reasoner 等模型的 reasoning_content（思维链）与 content（正文）分离返回。
   */
  async *chatWithLlmStream(
    dto: ChatWithLlmDto,
  ): AsyncGenerator<
    { content?: string; reasoningContent?: string },
    void,
    unknown
  > {
    const catalog = dto.presetCatalog?.filter(
      (row) => row.id && row.previewText,
    );
    const guide = dto.bottomNavStructureGuide?.trim();
    const designGuide = dto.presetDesignGuide?.trim();

    let systemContent = CHAT_SYSTEM_PROMPT;
    if (guide) {
      systemContent += `\n\n${guide}`;
    }
    if (designGuide) {
      systemContent += `\n\n${designGuide}`;
    }
    if (catalog?.length) {
      systemContent += `${CHAT_PRESET_CATALOG_PROMPT_SUFFIX}\n${formatPresetCatalogForPrompt(catalog)}`;
    }

    const stream = await this.openai.chat.completions.create({
      model: config.llmConfig.model,
      stream: true,
      messages: [
        { role: 'system', content: systemContent },
        {
          role: 'user',
          content: `当前页面 HTML：\n${dto.html}\n\n修改要求：${dto.message}`,
        },
      ],
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta as
        | { content?: string; reasoning_content?: string }
        | undefined;
      if (!delta) continue;

      const reasoningContent =
        typeof delta.reasoning_content === 'string' && delta.reasoning_content
          ? delta.reasoning_content
          : undefined;
      const content =
        typeof delta.content === 'string' && delta.content
          ? delta.content
          : undefined;

      if (reasoningContent ?? content) {
        yield { reasoningContent, content };
      }
    }
  }

  /**
   * 按提示词改写或生成纯文本（流式）；原文可选。模型固定为 deepseek-chat。
   * 若流结束仍无任何正文/思维链片段，抛出错误。
   */
  async *modifyTextWithLlmStream(
    dto: ModifyTextWithLlmDto,
  ): AsyncGenerator<
    { content?: string; reasoningContent?: string },
    void,
    unknown
  > {
    const prompt = dto.prompt;
    const source = dto.text ?? '';
    const hasSource = source.trim().length > 0;
    const userMessage = hasSource
      ? `【原文】\n${source}\n\n【提示词】\n${prompt}`
      : `【提示词】\n${prompt}\n\n请根据以上要求直接输出所需文本。`;

    const stream = await this.openai.chat.completions.create({
      model: MODIFY_TEXT_LLM_MODEL,
      stream: true,
      messages: [
        { role: 'system', content: MODIFY_TEXT_SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
    });

    let sawAny = false;
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta as
        | { content?: string; reasoning_content?: string }
        | undefined;
      if (!delta) continue;

      const reasoningContent =
        typeof delta.reasoning_content === 'string' && delta.reasoning_content
          ? delta.reasoning_content
          : undefined;
      const content =
        typeof delta.content === 'string' && delta.content
          ? delta.content
          : undefined;

      if (reasoningContent ?? content) {
        sawAny = true;
        yield { reasoningContent, content };
      }
    }

    if (!sawAny) {
      throw new Error('LLM 未返回有效文本，请稍后重试');
    }
  }
}
