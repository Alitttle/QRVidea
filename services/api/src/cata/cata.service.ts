import { BadRequestException, Injectable } from '@nestjs/common';
import { Cata, CataEntityFactory } from './entity/cata.entity';
import { format } from 'date-fns';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { Redis } from 'ioredis';
import { ONE_DAY, parseJson } from '../common/utils';
import { CATA_INCREMENT_ID } from '../common/redisStaticVal';
import { portResult, PortResultType } from '../common/common';
import { FindOptionsWhere, In, Like, Raw, Repository } from 'typeorm';
import { escape as escapeHtml4 } from 'lodash';
import { CataProfile } from './entity/cata_profile.entity';
import { InjectRepository } from '@nestjs/typeorm';
import {
  CataItemDto,
  CataTreeSort,
  ChangeCataDto,
} from './dto/create-cata.dto';
import { VideoService } from '../video/video.service';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { CataContentItemService } from '../cata-content-item/cata-content-item.service';
import { CataType, VideoPoolStatus } from '../common/type';
import { outputLogger } from '../common/initLogger';
import { Readable } from 'stream';
import { decreaseCataStatsSizeByVideos } from './cata-stats.helper';

interface ChangeCataVideo {
  video_pool_id: string;
  cataid: string;
  catatree: string;
  size: string;
}

@Injectable()
export class CataService {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    @InjectRepository(CataProfile, 'polyv')
    private readonly profileRepo: Repository<CataProfile>,
    private readonly videoService: VideoService,
    private readonly cataContentItemService: CataContentItemService,
  ) {}
  // 根据parentId和cataname判断对应cataname是否存在
  async isCatanameExist(options: {
    parentid: number;
    cataname: string;
    userid: string;
  }) {
    const { parentid, cataname, userid } = options;
    return await CataEntityFactory.getRepository(userid).exists({
      where: { parentid, cataname },
    });
  }

  async addCata(options: {
    parentid?: number;
    cataname: string;
    userid: string;
    /** Polyv cata.ext，如酷播管理端 JSON 扩展 */
    ext?: string;
  }): Promise<PortResultType<{ cataid: number }>> {
    const { parentid = 1, cataname, userid, ext } = options;

    if (await this.isCatanameExist({ userid, parentid, cataname })) {
      throw new BadRequestException('分类名称重复');
    }

    const cataid = await this.addCataToDB({ userid, parentid, cataname, ext });
    return portResult.success('创建分类成功', { cataid });
  }

  async addCataToDB(options: {
    userid: string;
    parentid: number;
    parentCatatree?: string | null;
    cataname: string;
    catatype?: number;
    cataurl?: string | null;
    ext?: string | null;
  }): Promise<number> {
    const { userid, parentid, cataname } = options;
    let { parentCatatree, catatype = 0 } = options;
    const hostid = userid.substring(0, 1);

    // 1. 生成cataid
    const cataid = await this.genCataId(); // 你要传递redis实例

    // 2. 如果parentCatatree为null，需要查父分类
    if (!parentCatatree) {
      const parentCata = await this.getCata({ userid, cataid: parentid });
      if (parentCata) {
        parentCatatree = parentCata.catatree;
        // 如果父分类有类型，则类型跟着父分类走
        if (parentCata.catatype) {
          catatype = parentCata.catatype;
        }
      } else if (Number(parentid) === 1) {
        // getAllCata 使用虚拟根「默认分类」(cataid=1, catatree=1)，库中可能无对应行
        parentCatatree = '1';
      }
    }
    if (!parentCatatree) {
      throw new BadRequestException('parentCatatree cannot be null.');
    }

    // 3. 组装catatree
    const catatree = `${parentCatatree},${cataid}`;

    // 4. 构建Cata对象
    await this.saveCata({
      hostid,
      cataid,
      cataname,
      userid,
      parentid,
      catatree,
      catatype,
      articles: 0,
      isdel: 0,
      extype: 0,
      ...(options.ext != null && options.ext !== ''
        ? { ext: options.ext }
        : {}),
      ...(options.cataurl != null
        ? { cataurl: options.cataurl ?? undefined }
        : {}),
    });

    // 5. 返回cataid
    return cataid;
  }

  async genCataId(): Promise<number> {
    const now = new Date();
    const dateStr = format(now, 'yyyyMMdd');
    const nowSecond = Math.floor(now.getTime() / 1000).toString();

    const cataIncrementIdKey = `${CATA_INCREMENT_ID}${dateStr}`;

    // Redis 自增
    const autoIncrementId = await this.redis.hincrbyWithExpiry(
      cataIncrementIdKey,
      `${nowSecond}`,
      ONE_DAY,
    );

    // 拼接ID
    return parseInt(
      nowSecond + autoIncrementId.toString().padStart(3, '0'),
      10,
    );
  }

  async getCata(options: { userid: string; cataid: number }): Promise<{
    cataid: number;
    catatree?: string;
    catatype?: number;
    userid?: string;
    parentid?: number;
    articles?: number;
    size?: string;
    cataname?: string;
    ext?: string;
  } | null> {
    const { userid, cataid } = options;
    return await CataEntityFactory.getRepository(userid).findOne({
      select: {
        cataid: true,
        catatree: true,
        catatype: true,
        userid: true,
        parentid: true,
        articles: true,
        size: true,
        cataname: true,
        ext: true,
      },
      where: { cataid },
    });
  }

  async saveCata(cata: Cata) {
    return await CataEntityFactory.getRepository(cata.userid!).save(cata);
  }

  async getAllCata(options: {
    userid: string;
    childUserid?: string;
    catatree?: string | null;
    showProfile?: boolean;
    countVideo?: boolean;
    sort?: CataTreeSort;
  }): Promise<CataItemDto> {
    const {
      userid,
      childUserid,
      catatree,
      showProfile,
      countVideo,
      sort = CataTreeSort.DATE_DESC,
    } = options;
    const catas = await this.listCataByCatatree(userid, catatree);
    let cataProfileMap = new Map<string, CataProfile>();
    if (showProfile) {
      const cataProfileList = await this.getCataProfiles(userid);
      cataProfileMap = new Map<string, CataProfile>(
        cataProfileList.map((cp) => [cp.cataid, cp]),
      );
    }
    /* 3. 构造根节点 */
    const nodeMap = new Map<number, CataItemDto>();
    let root: CataItemDto;

    if (catatree && catatree !== '1' && catas.length) {
      const [first] = catas.splice(0, 1);
      root = {
        cataid: first.cataid,
        parentid: first.parentid || 1,
        cataname: first.cataname || '',
        catatree: first.catatree || '',
        catatype: first.catatype || 0,
        cataProfile: showProfile
          ? cataProfileMap.get(String(first.cataid))
          : undefined,
        profile: showProfile
          ? cataProfileMap.get(String(first.cataid))
          : undefined,
        articles: first.articles || 0,
      };
    } else {
      root = {
        cataid: 1,
        parentid: 0,
        cataname: '默认分类',
        catatree: '1',
        catatype: 0,
        articles: 0,
        cataProfile: undefined,
      };
    }
    nodeMap.set(Number(root.cataid), root);

    /* 4. 添加其他节点到缓存（保证 parentid 按数字匹配构建树）*/
    for (const c of catas) {
      const node: CataItemDto = {
        cataid: c.cataid,
        parentid: c.parentid || 1,
        cataname: (c.cataname || '').replace(/\\/g, '\\\\'),
        catatree: c.catatree || '',
        catatype: c.catatype || 0,
        articles: c.articles || 0,
        cataProfile:
          c.parentid === 1 && showProfile
            ? cataProfileMap.get(String(c.cataid))
            : undefined,
        profile:
          c.parentid === 1 && showProfile
            ? cataProfileMap.get(String(c.cataid))
            : undefined,
      };
      const idNum = Number(c.cataid);
      nodeMap.set(idNum, node);
    }

    /* 5. 组装父子关系 */
    for (const node of nodeMap.values()) {
      if (node.parentid === 0) {
        root = node;
      } else {
        const parent = nodeMap.get(Number(node.parentid));
        if (parent) {
          parent.children = parent.children || [];
          parent.children.push(node);
        }
      }
    }

    /* 6. 按 cataid 统计本分类及子分类视频数（与列表按 cataid 过滤一致；上传可能未写 catatree）*/
    if (countVideo) {
      const restrictChildUserid = (await this.videoService.isChildUserOnly(
        childUserid,
      ))
        ? childUserid
        : undefined;
      const allNodes = Array.from(nodeMap.values());
      await Promise.all(
        allNodes.map(async (node) => {
          if (!node.catatree) {
            node.articles = 0;
            return;
          }
          node.articles = await this.countVideosByCatatree(
            userid,
            node.catatree,
            restrictChildUserid,
          );
        }),
      );
      root.articles = await this.countVideosByCatatree(
        userid,
        root.catatree,
        restrictChildUserid,
      );
    }

    this.sortCataTreeChildren(root, sort);
    return root;
  }

  private sortCataTreeChildren(root: CataItemDto, sort: CataTreeSort) {
    if (!root.children) {
      return;
    }
    switch (sort) {
      case CataTreeSort.DATE_DESC:
        this.sort(root.children, CataTreeSort.DATE_DESC);
        break;
      case CataTreeSort.NAME:
        this.sort(root.children, CataTreeSort.NAME);
        break;
      default:
        this.sort(root.children, CataTreeSort.DATE_ASC);
    }
  }

  /**
   * 统计某个 catatree 前缀下的视频数量，排除用户删除。
   * 子账号「仅自己上传」时只计 field1=childuserid。
   */
  private async countVideosByCatatree(
    userid: string,
    catatree: string,
    childUserid?: string,
  ): Promise<number> {
    const videoRepo = VideoPoolEntityFactory.getRepository(userid);
    const qb = videoRepo
      .createQueryBuilder('video')
      .where('video.userid = :userid', { userid })
      .andWhere('video.catatree LIKE :prefix', { prefix: `${catatree}%` })
      .andWhere('video.status <> :deleted', {
        deleted: VideoPoolStatus.USER_DELETED,
      });
    if (childUserid) {
      qb.andWhere('video.field1 = :childUserid', { childUserid });
    }
    return qb.getCount();
  }

  /**
   * 获取所有分类
   * @param userId   当前用户 ID
   * @param catatree 分类树前缀，null/undefined 则拉用户全部分类
   * @param escapeHtml 是否对分类名做 HTML 转义
   */
  async listCataByCatatree(
    userId: string,
    catatree?: string | null,
    escapeHtml = false,
  ): Promise<Cata[]> {
    /* === 1. 查询 === */
    const where: FindOptionsWhere<Cata> = { userid: userId };
    if (catatree) {
      // 等价于 SQL: catatree LIKE 'xxx%'
      where.catatree = Like(`${catatree}%`);
    }

    const catas = await CataEntityFactory.getRepository(userId).find({
      select: [
        'cataid',
        'parentid',
        'cataname',
        'catatree',
        'catatype',
        'articles',
      ],
      where,
      order: { catatree: 'ASC' },
    });

    /* === 2. HTML 转义（可选）=== */
    if (escapeHtml) {
      catas.forEach((c) => {
        c.cataname = escapeHtml4(c.cataname); // lodash.escape 与 StringEscapeUtils.escapeHtml4 等价
      });
    }

    return catas.map((v) => {
      v.parentid = Number(v.parentid);
      return v;
    });
  }

  /**
   * NestJS 版 getCataProfiles
   * @param userId 用户 ID
   * @returns 该用户的所有目录播放配置列表
   */
  async getCataProfiles(userId: string): Promise<CataProfile[]> {
    return this.profileRepo.find({
      where: { userid: userId },
      // 若你对字段有选择性加载需求，可在 select 里显式写出 ext 等 BLOB 字段
      order: { createtime: 'DESC' }, // 可选：按创建时间倒序
    });
  }

  /* --------- 递归排序入口 --------- */
  sort(children: CataItemDto[], sort: CataTreeSort = CataTreeSort.DATE_ASC) {
    let compareFn: (a: CataItemDto, b: CataItemDto) => number;

    switch (sort) {
      case CataTreeSort.DATE_DESC:
        // catatree 越大越新 => 倒序
        compareFn = (a, b) => b.catatree.localeCompare(a.catatree);
        break;
      case CataTreeSort.NAME: {
        // 中文友好排序
        const zhCollator = new Intl.Collator('zh-CN');
        compareFn = (a, b) => zhCollator.compare(a.cataname, b.cataname);
        break;
      }
      default:
        // 默认按时间正序（catatree 升序）
        compareFn = (a, b) => a.catatree.localeCompare(b.catatree);
    }

    this.sortRecursively(children, compareFn);
  }

  /* --------- 私有递归实现 --------- */
  private sortRecursively(
    children: CataItemDto[],
    compare: (a: CataItemDto, b: CataItemDto) => number,
  ) {
    children?.sort(compare);
    children?.forEach((child) =>
      child.children ? this.sortRecursively(child.children, compare) : null,
    );
  }

  // 移动视频到指定分类
  /**
   * @param userid Polyv 账号（与 video_pool.userid、cata.userid 一致，即 user.userId）
   * @param cuplayerUserId Cuplayer 用户 id（与 video_setting.userId、cata_content_item.user_id 一致）；传入时同步中间表
   */
  async moveVideosToCata(
    userid: string,
    body: ChangeCataDto,
    cuplayerUserId?: string,
  ) {
    const { targetCataid } = body;

    // 1. 校验目标分类
    const targetCata = await this.getCata({ userid, cataid: targetCataid });
    if (!targetCata) {
      return portResult.fail('目标分类不存在');
    }
    if (targetCataid > 1 && targetCata.userid !== userid) {
      return portResult.fail('目标分类不属于当前用户');
    }
    if (targetCata.catatype && this.isProtectedCata(targetCata.catatype)) {
      return portResult.fail('目标分类为受保护分类');
    }

    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
    const qb = this.getQueryBuilder(userid, body);
    if (!qb) {
      return portResult.fail('请选择要移动的视频');
    }

    // 3. 批量处理（TypeORM stream() 返回 Node.js Readable，需用 data/end 事件消费）
    const stream = (await qb
      .select([
        'video.video_pool_id as video_pool_id',
        'video.cataid as cataid',
        'video.catatree as catatree',
        'video.size as size',
      ])
      .stream()) as Readable;

    let videoIds: string[] = [];
    let videos: ChangeCataVideo[] = [];

    const BATCH_SIZE = 1000;

    const processBatch = async (
      ids: string[],
      batchVideos: ChangeCataVideo[],
    ) => {
      if (ids.length === 0) return;
      await videoPoolRepository.update(
        { video_pool_id: In(ids) },
        {
          cataid: String(targetCataid),
          catatree: targetCata.catatree,
          lmodify: String(Date.now()),
        },
      );
      if (cuplayerUserId) {
        await this.cataContentItemService.syncVideosMovedToCata(
          cuplayerUserId,
          targetCataid,
          ids,
        );
      }
      await this.increaseCataStats(userid, targetCata, batchVideos);
      await this.decreaseCataStatsByVideos(userid, batchVideos);
    };

    try {
      await new Promise<void>((resolve, reject) => {
        let processing = false;

        const flushBatch = () => {
          if (videoIds.length === 0) return Promise.resolve();
          const batchIds = [...videoIds];
          const batchVideos = [...videos];
          videoIds = [];
          videos = [];
          return processBatch(batchIds, batchVideos);
        };

        stream.on('data', (video: ChangeCataVideo) => {
          videoIds.push(video.video_pool_id);
          videos.push(video);

          if (videoIds.length >= BATCH_SIZE && !processing) {
            processing = true;
            stream.pause();
            flushBatch()
              .then(() => {
                processing = false;
                stream.resume();
              })
              .catch((err: unknown) => {
                stream.destroy();
                reject(err instanceof Error ? err : new Error(String(err)));
              });
          }
        });

        stream.on('end', () => {
          const run = async () => {
            while (processing) {
              await new Promise((r) => setTimeout(r, 10));
            }
            await flushBatch();
            resolve();
          };
          run().catch((err: unknown) =>
            reject(err instanceof Error ? err : new Error(String(err))),
          );
        });

        stream.on('error', (err: Error) => reject(err));
      });

      // // 4. 缓存清理
      // if (totalMoved >= 50 || isAll) {
      //   await this.cacheService.cleanAllVideoCache(userid);
      // } else {
      //   for (const vpid of videoIds) {
      //     await this.cacheService.cleanVideoCache(vpid);
      //   }
      // }

      return portResult.success('移动视频成功');
    } catch (error) {
      outputLogger.error(error);
      console.log(error);
      return portResult.fail('移动分类失败');
    }
  }

  getQueryBuilder(userid: string, body: ChangeCataDto) {
    const {
      isAll,
      vids,
      currentCataid,
      keyword,
      searchType,
      status,
      containSubCata,
      startTime,
      endTime,
    } = body;

    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
    const qb = videoPoolRepository
      .createQueryBuilder('video')
      .where('video.userid = :userid', { userid });

    // 2. 获取要移动的视频ID列表
    if (isAll) {
      if (keyword) {
        if (searchType === 'title') {
          qb.andWhere('video.title LIKE :keyword', { keyword: `%${keyword}%` });
        } else if (searchType === 'tag') {
          qb.andWhere('video.tag LIKE :keyword', { keyword: `%${keyword}%` });
        }
      }
      if (currentCataid) {
        if (containSubCata) {
          qb.andWhere('video.catatree LIKE :catatree', {
            catatree: `${currentCataid}%`,
          });
        } else {
          qb.andWhere('video.cataid = :cataid', { cataid: currentCataid });
        }
      }
      if (status) {
        qb.andWhere('video.status = :status', { status });
      } else {
        qb.andWhere(`video.status <> ${VideoPoolStatus.USER_DELETED}`);
      }
      if (startTime) {
        qb.andWhere('video.ptime >= :startTime', { startTime });
      }
      if (endTime) {
        qb.andWhere('video.ptime <= :endTime', { endTime });
      }
      if (vids && vids.length) {
        qb.andWhere('video.video_pool_id NOT IN (:...vids)', { vids });
      }
    } else {
      if (!vids || vids.length === 0) {
        return;
      }
      qb.andWhere('video.video_pool_id IN (:...vids)', { vids });
    }
    return qb;
  }

  /**
   * 递增目标分类链路上的视频数量和大小
   * @param userid 用户id
   * @param targetCata 目标分类对象（需含catatree）
   * @param videos 本批次移动的视频数组
   */
  async increaseCataStats(
    userid: string,
    targetCata: {
      cataid: number;
      catatree?: string;
      catatype?: number;
      userid?: string;
    },
    videos: ChangeCataVideo[],
  ) {
    if (!targetCata || !targetCata.catatree) {
      return;
    }
    const cataIds = targetCata.catatree.split(',').filter(Boolean);
    const count = videos.length;
    const size = videos.reduce((sum, v) => sum + (Number(v.size) || 0), 0);

    const cataRepository = CataEntityFactory.getRepository(userid);
    for (const cataid of cataIds) {
      await cataRepository
        .createQueryBuilder()
        .update()
        .set({
          articles: () => `articles + ${count}`,
          size: () => `size + ${size}`,
        })
        .where('cataid = :cataid', { cataid: Number(cataid) })
        .execute();
    }
  }

  /**
   * 彻底删除回收站视频时，仅递减分类 size（articles 在软删除时已减过）
   */
  async decreaseCataStatsSizeByVideos(
    userid: string,
    videos: { catatree?: string; size?: string | number }[],
  ) {
    return decreaseCataStatsSizeByVideos(userid, videos);
  }

  async decreaseCataStatsByVideos(userid: string, videos: ChangeCataVideo[]) {
    if (!videos.length) {
      return;
    }
    // 统计每个catatree链路上需要递减的数量和大小
    const cataStatsMap: Record<string, { count: number; size: number }> = {};

    for (const video of videos) {
      const catatree = video.catatree;
      const size = video.size || 0;
      if (!catatree) {
        continue;
      }
      const cataIds = catatree.split(',').filter(Boolean);
      for (const cataid of cataIds) {
        if (!cataStatsMap[cataid]) {
          cataStatsMap[cataid] = { count: 0, size: 0 };
        }
        cataStatsMap[cataid].count -= 1;
        cataStatsMap[cataid].size -= Number(size);
      }
    }

    const cataRepository = CataEntityFactory.getRepository(userid);
    for (const cataid of Object.keys(cataStatsMap)) {
      const { count, size } = cataStatsMap[cataid];
      await cataRepository
        .createQueryBuilder()
        .update()
        .set({
          articles: () => `articles + (${count})`,
          size: () => `size + (${size})`,
        })
        .where('cataid = :cataid', { cataid: Number(cataid) })
        .execute();
    }
  }

  /**
   * 判断是否受保护分类
   */
  isProtectedCata(catatype: CataType) {
    return catatype === CataType.DISK_VIDEOS || catatype === CataType.AI_CLIP;
  }

  /**
   * 修改分类名称
   */
  async updateCata(
    userid: string,
    cataid: number,
    cataname: string,
  ): Promise<PortResultType<boolean>> {
    // 1. 验证分类名称长度
    if (this.isCatanameTooLong(cataname)) {
      return portResult.fail('分类名称过长');
    }

    // 2. 查询分类信息
    const cata = await this.getCata({ userid, cataid });
    if (!cata) {
      return portResult.fail('分类不存在');
    }

    // 3. 验证权限
    if (cata.userid !== userid) {
      return portResult.fail('只能修改自己的分类');
    }

    // 4. 检查是否为受保护分类
    if (cata.catatype && this.isProtectedCata(cata.catatype)) {
      return portResult.fail('受保护分类不允许修改');
    }

    // 5. 更新分类
    const cataRepository = CataEntityFactory.getRepository(userid);
    const result = await cataRepository.update(
      { cataid },
      {
        cataname,
        lmodify: Date.now().toString(),
      },
    );

    if (result.affected && result.affected > 0) {
      outputLogger.info(
        `updateCata, cataid=${cataid}, cataname=${cataname}, opStatus=true`,
      );
      return portResult.success('修改分类成功', true);
    } else {
      return portResult.fail('修改分类失败');
    }
  }

  /**
   * 更新 cata.ext（与 updateCata 相同的归属与受保护分类校验）
   * @param ext 新扩展 JSON；传 null 表示清空 ext 列
   */
  async updateCataExt(
    userid: string,
    cataid: number,
    ext: string | null,
  ): Promise<PortResultType<boolean>> {
    const cata = await this.getCata({ userid, cataid });
    if (!cata) {
      return portResult.fail('分类不存在');
    }
    if (cata.userid !== userid) {
      return portResult.fail('只能修改自己的分类');
    }
    if (cata.catatype && this.isProtectedCata(cata.catatype)) {
      return portResult.fail('受保护分类不允许修改');
    }

    const cataRepository = CataEntityFactory.getRepository(userid);
    const result = await cataRepository.update({ cataid }, {
      lmodify: Date.now().toString(),
      ...(ext === null ? { ext: null } : { ext }),
    } as Parameters<typeof cataRepository.update>[1]);

    if (result.affected && result.affected > 0) {
      outputLogger.info(
        `updateCataExt, cataid=${cataid}, opStatus=true, cleared=${ext === null}`,
      );
      return portResult.success('修改成功', true);
    }
    return portResult.fail('修改失败');
  }

  /**
   * 删除分类及其所有子分类
   */
  async deleteCata(
    userid: string,
    cataid: number,
    /** 与 video_setting.userId 一致；传入时清理 cata_content_item */
    cuplayerUserId?: string,
  ): Promise<PortResultType<boolean>> {
    // 1. 验证分类ID
    if (cataid <= 1) {
      return portResult.fail('默认分类不允许删除');
    }

    // 2. 查询分类信息
    const cata = await this.getCata({ userid, cataid });
    if (!cata) {
      return portResult.fail('分类不存在');
    }

    // 3. 验证权限
    if (cata.userid !== userid) {
      return portResult.fail('只能删除自己的分类');
    }

    // 4. 检查catatree
    if (cata.catatree === '1') {
      outputLogger.info('cata tree is error');
      return portResult.fail('分类树错误');
    }

    // 5. 检查是否为短视频顶层分类
    if (cata.catatype === CataType.SHORT_VOD && Number(cata.parentid) === 1) {
      outputLogger.info(
        `user attempt to delete vod cata, userId=${userid} cataId=${cataid}`,
      );
      return portResult.fail('短视频顶层分类不允许删除');
    }

    const cataRepository = CataEntityFactory.getRepository(userid);
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);

    try {
      // 防御：catatree 为空时禁止执行 LIKE '%'
      if (!cata.catatree) {
        outputLogger.info('cata catatree is blank');
        return portResult.fail('分类树错误');
      }
      // 6. 把属于已删除分类的所有视频改为默认分类
      const videosAffected = await videoPoolRepository.update(
        {
          userid,
          catatree: Like(`${cata.catatree}%`),
        },
        {
          cataid: '1',
          catatree: '1',
          lmodify: Date.now().toString(),
        },
      );

      outputLogger.info(
        `Delete cataId=${cataid} and affected videos=${videosAffected.affected}`,
      );

      const subtreeCatas = await cataRepository.find({
        where: { userid, catatree: Like(`${cata.catatree}%`) },
        select: ['cataid'],
      });
      const subtreeCataids = subtreeCatas.map((c) => Number(c.cataid));
      if (cuplayerUserId && subtreeCataids.length > 0) {
        await this.cataContentItemService.deleteByCataids(
          cuplayerUserId,
          subtreeCataids,
        );
      }

      // 7. 删除分类及其所有子分类
      const deletedCatas = await cataRepository.delete({
        userid,
        catatree: Like(`${cata.catatree}%`),
      });

      outputLogger.info(
        `Delete ${deletedCatas.affected} catas totally. userid=${userid}, parentTree=${cata.catatree}`,
      );

      // 9. 减少父分类的视频数量和大小
      const parentCatatree = cata.catatree?.substring(
        0,
        cata.catatree.lastIndexOf(`,${cataid}`),
      );
      if (parentCatatree) {
        await this.decreaseCataStatsByCatatree(userid, parentCatatree, {
          count: cata.articles || 0,
          size: parseInt(cata.size || '0', 10),
        });
      }

      if (deletedCatas.affected && deletedCatas.affected > 0) {
        outputLogger.info(`deleteCatas, userid=${userid}, opStatus=true`);
        return portResult.success('删除分类成功', true);
      } else {
        return portResult.fail('删除分类失败');
      }
    } catch (error) {
      outputLogger.error('deleteCata error', error);
      return portResult.fail('删除分类失败');
    }
  }

  /**
   * 移动分类到另一个分类下
   */
  async moveCata(
    userid: string,
    fromCataid: number,
    destCataid: number,
  ): Promise<PortResultType<boolean>> {
    // 1. 验证分类ID
    if (fromCataid === destCataid) {
      return portResult.fail('源分类和目标分类不能相同');
    }

    // 2. 查询源分类和目标分类
    const fromCata = await this.getCata({ userid, cataid: fromCataid });
    const destCata = await this.getCata({ userid, cataid: destCataid });

    if (!fromCata || !destCata) {
      return portResult.fail('分类不存在');
    }

    // 3. 验证权限（与Java逻辑一致）
    if (fromCata.userid !== destCata.userid && destCataid !== 1) {
      return portResult.fail('只能移动自己的分类');
    }

    // 4. 检查是否已经是目标分类的子分类
    if (fromCata.parentid === destCataid) {
      return portResult.success('分类已在目标位置', true);
    }

    // 5. 检查是否会造成循环引用
    if (destCata.catatree?.startsWith(fromCata.catatree || '')) {
      return portResult.fail('不能将分类移动到其子分类下');
    }

    const cataRepository = CataEntityFactory.getRepository(userid);
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);

    try {
      // 6. 生成新的catatree
      const newCatatree = `${destCata.catatree || ''},${fromCataid}`;

      // 7. 更新源分类的父节点和catatree
      const updateResult = await cataRepository.update(
        { cataid: fromCataid },
        {
          parentid: destCataid,
          catatree: newCatatree,
          lmodify: Date.now().toString(),
        },
      );

      if (!updateResult.affected || updateResult.affected === 0) {
        return portResult.fail('移动分类失败');
      }

      outputLogger.info(
        `moveCata, fromCataId=${fromCataid}, toCataId=${destCataid}, fromCatatree=${fromCata.catatree}, toCatatree=${newCatatree}, opStatus=true`,
      );

      // 8. 替换所有子分类的catatree（防御空值）
      if (!fromCata.catatree) {
        return portResult.fail('分类树错误');
      }
      await this.replaceCatatree(userid, fromCata.catatree, newCatatree);

      // 9. 替换所有相关视频的catatree
      await videoPoolRepository.update(
        {
          userid,
          catatree: Like(`${fromCata.catatree}%`),
        },
        {
          catatree: () =>
            `REPLACE(catatree, '${fromCata.catatree}', '${newCatatree}')`,
          lmodify: Date.now().toString(),
        },
      );

      // 10. 更新分类统计
      const fromCataIds = this.splitCatatreeToCataIdList(fromCata.catatree);
      const newCataIds = this.splitCatatreeToCataIdList(newCatatree);
      const fromCataCount = fromCata.articles || 0;
      const fromCataSize = parseInt(fromCata.size || '0', 10);

      // 减少原分类链路上的统计
      const diffFromCataIds = fromCataIds.filter(
        (id) => !newCataIds.includes(id),
      );
      if (diffFromCataIds.length > 0) {
        await this.decreaseCataStatsByCataIds(userid, diffFromCataIds, {
          count: fromCataCount,
          size: fromCataSize,
        });
      }

      // 增加目标分类链路上的统计
      const diffToCataIds = newCataIds.filter(
        (id) => !fromCataIds.includes(id),
      );
      if (diffToCataIds.length > 0) {
        await this.increaseCataStatsByCataIds(userid, diffToCataIds, {
          count: fromCataCount,
          size: fromCataSize,
        });
      }

      return portResult.success('移动分类成功', true);
    } catch (error) {
      outputLogger.error('moveCata error', error);
      return portResult.fail('移动分类失败');
    }
  }

  /**
   * 检查分类名称是否过长
   */
  private isCatanameTooLong(cataname: string): boolean {
    return cataname.length > 40;
  }

  /**
   * 替换分类树路径
   */
  private async replaceCatatree(
    userid: string,
    fromCatatree: string,
    toCatatree: string,
  ): Promise<void> {
    const cataRepository = CataEntityFactory.getRepository(userid);
    await cataRepository.update(
      {
        userid,
        catatree: Like(`${fromCatatree}%`),
      },
      {
        catatree: () => `REPLACE(catatree, '${fromCatatree}', '${toCatatree}')`,
        lmodify: Date.now().toString(),
      },
    );
  }

  /**
   * 将catatree字符串分割为分类ID列表
   */
  private splitCatatreeToCataIdList(catatree: string | undefined): number[] {
    if (!catatree) {
      return [];
    }
    return catatree
      .split(',')
      .filter(Boolean)
      .map((id) => parseInt(id, 10));
  }

  /**
   * 根据catatree减少分类统计
   */
  private async decreaseCataStatsByCatatree(
    userid: string,
    catatree: string,
    stats: { count: number; size: number },
  ): Promise<void> {
    const cataIds = this.splitCatatreeToCataIdList(catatree);
    await this.decreaseCataStatsByCataIds(userid, cataIds, stats);
  }

  /**
   * 根据分类ID列表减少分类统计
   */
  private async decreaseCataStatsByCataIds(
    userid: string,
    cataIds: number[],
    stats: { count: number; size: number },
  ): Promise<void> {
    if (cataIds.length === 0) return;

    const cataRepository = CataEntityFactory.getRepository(userid);
    for (const cataid of cataIds) {
      await cataRepository
        .createQueryBuilder()
        .update()
        .set({
          articles: () => `articles + (${-stats.count})`,
          size: () => `size + (${-stats.size})`,
        })
        .where('cataid = :cataid', { cataid })
        .execute();
    }
  }

  /**
   * 根据分类ID列表增加分类统计
   */
  private async increaseCataStatsByCataIds(
    userid: string,
    cataIds: number[],
    stats: { count: number; size: number },
  ): Promise<void> {
    if (cataIds.length === 0) return;

    const cataRepository = CataEntityFactory.getRepository(userid);
    for (const cataid of cataIds) {
      await cataRepository
        .createQueryBuilder()
        .update()
        .set({
          articles: () => `articles + ${stats.count}`,
          size: () => `size + ${stats.size}`,
        })
        .where('cataid = :cataid', { cataid })
        .execute();
    }
  }

  /**
   * 设置分类配置
   */
  async settings(
    userid: string,
    cataid: number,
    isSettings: string,
    keepSource: number,
  ): Promise<PortResultType<boolean>> {
    // 1. 查询分类信息
    const cata = await this.getCata({ userid, cataid });
    if (!cata) {
      return portResult.fail('分类不存在');
    }

    // 2. 验证权限
    if (cata.userid !== userid) {
      return portResult.fail('只能设置自己的分类');
    }

    // 3. 检查是否为一级分类
    if (Number(cata.parentid) !== 1) {
      return portResult.fail('只能设置一级分类');
    }

    // 4. 检查是否为受保护分类
    if (cata.catatype && this.isProtectedCata(cata.catatype)) {
      return portResult.fail('受保护分类不允许设置');
    }

    try {
      // 5. 查询或创建分类配置
      let cataProfile = await this.profileRepo.findOne({
        where: { cataid: String(cataid) },
      });

      let isHas = false;
      if (cataProfile) {
        isHas = true;
      } else {
        cataProfile = new CataProfile();
        cataProfile.cataid = String(cataid);
        cataProfile.createtime = new Date();
        cataProfile.name = cata.cataname || '';
        cataProfile.userid = userid;
        cataProfile.status = 'N';
        cataProfile.ext = '{}';
      }

      // 6. 更新配置
      if (isSettings === 'Y') {
        cataProfile.status = 'Y';
      } else {
        cataProfile.status = 'N';
      }

      // 7. 根据keepSource设置ext字段
      interface CataProfileExt {
        keepsource?: number;
        adownload?: number;
        isEdu?: number;
        watermarklocation?: number;
        watermark_show?: number;
        watermarkurl1?: string;
        watermarkurl2?: string;
        watermarkurl3?: string;
        hlsLevel?: string;
        encode_aac?: string;
      }

      let extObj: CataProfileExt = {};
      if (cataProfile.ext) {
        try {
          extObj = JSON.parse(cataProfile.ext) as CataProfileExt;
        } catch {
          extObj = {};
        }
      }

      if (keepSource === 0) {
        // 不保持源文件，设置默认值
        extObj.keepsource = 0;
        extObj.adownload = 0;
        extObj.isEdu = 0;
        extObj.watermarklocation = 0;
        extObj.watermark_show = 0;
        extObj.watermarkurl1 = '';
        extObj.watermarkurl2 = '';
        extObj.watermarkurl3 = '';
        extObj.hlsLevel = 'open';
        extObj.encode_aac = '';
      } else {
        // 保持源文件
        extObj.keepsource = keepSource;
      }

      cataProfile.ext = JSON.stringify(extObj);

      // 8. 保存配置
      let opStatus: boolean;
      if (isHas) {
        const result = await this.profileRepo.update(
          { cataid: String(cataid) },
          {
            status: cataProfile.status,
            ext: cataProfile.ext,
          },
        );
        opStatus = result.affected ? result.affected > 0 : false;
      } else {
        await this.profileRepo.save(cataProfile);
        opStatus = true;
      }

      outputLogger.info(
        `update cata profile. userId=${userid}, cataid=${cataid}, status=${cataProfile.status}, ext=${cataProfile.ext}, opStatus=${opStatus}`,
      );

      if (opStatus) {
        return portResult.success('设置分类配置成功');
      } else {
        return portResult.fail('设置分类配置失败');
      }
    } catch (error) {
      outputLogger.error('settings error', error);
      return portResult.fail('设置分类配置失败');
    }
  }

  // 获取分类配置
  async getSettings(userid: string, cataid: number) {
    const result = await this.profileRepo.findOne({
      where: {
        cataid: String(cataid),
      },
    });
    const ext = parseJson(result?.ext);
    return portResult.success('success', {
      ...result,
      ext,
    });
  }

  /**
   * 获取分类列表
   * 对应Java中的cataManager.listCatas方法
   */
  async listCatas(options: {
    userid: string;
    cateIds: number[];
    containSub?: boolean;
  }): Promise<Cata[]> {
    const { userid, cateIds, containSub = false } = options;
    if (cateIds.length === 0) {
      return [];
    }
    try {
      // 这里应该实现实际的分类查询逻辑
      // 暂时返回模拟数据，实际实现时需要查询分类表
      outputLogger.info(
        `查询分类信息: userid=${userid}, cataIds=${cateIds.join(',')}, includeDeleted=${containSub}`,
      );
      const repository = CataEntityFactory.getRepository(userid);
      if (containSub) {
        return await repository.find({
          where: {
            userid,
            catatree: Raw((alias) => {
              return cateIds
                .map((id) => `${alias} LIKE '%${id}%'`)
                .join(' OR ');
            }),
          },
        });
      } else {
        return await repository.find({
          where: {
            userid,
            cataid: In(cateIds),
          },
        });
      }
    } catch (error) {
      outputLogger.error(
        `查询分类信息失败: userid=${userid}, cataIds=${cateIds.join(',')}`,
        error,
      );
      return [];
    }
  }
}
