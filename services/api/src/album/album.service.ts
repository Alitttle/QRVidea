import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { portResult, PortResultType } from '../common/common';
import { UserService } from '../user/user.service';
import { Album } from './entity/album.entity';
import { replaceHtmlStr, parseJson, isObject } from '../common/utils';
import { AlbumGroup } from './entity/album-group.entity';
import { YesNoStatus } from '../resource-check/resource.types';
import { outputLogger } from '../common/initLogger';
import { RedisLockSimple } from '../common/redis-lock/redis-lock-advanced.decorator';
import {
  ALBUM_GROUP_CREATE_LOCK,
  ALBUM_GROUP_REMOVE_VIDEO_LOCK,
} from '../common/redisStaticVal';
import { ListVideoParamDto } from './dto/live-video.dto';
import { VideoFilterParamDto } from './dto/video-filter-param.dto';
import { VideoService } from '../video/video.service';
import { VideoPoolQueryExample } from './dto/video-pool-query-example.dto';
import { VideoPoolCriteriaBuilder } from './dto/video-pool-criteria-builder.dto';
import { VideoPoolExtDto } from '../video/dto/video-ext.dto';
import { CataService } from '../cata/cata.service';
import apollo from '../config/runtime-settings';
import { VideoStatus } from '../video/dto/video-status.dto';
import { VideoSortTypeUtil } from '../video/dto/video-sort-type';
import { PaginationDto } from '../common/dto/pagination.dto';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { Video_Pool } from '../video/entity/video_pool.entity';
import {
  AddVideosToGroupDto,
  AlbumGroupExtVideoParam,
} from './dto/add-videos-to-group.dto';
import { RemoveVideoFromGroupDto } from './dto/remove-video-from-group.dto';
import { VideoBasicInfoDto } from '../video/dto/video.dto';
import { UpdateAlbumSettingsDto } from './dto/update-album-settings.dto';
import { MoveVideoDto } from './dto/move-video.dto';

type VideoPoolWithParsedExt = Omit<Video_Pool, 'ext'> & {
  ext: VideoPoolExtDto | null;
};

@Injectable()
export class AlbumService {
  constructor(
    @InjectRepository(Album, 'polyv')
    private albumRepository: Repository<Album>,
    private userService: UserService,
    @InjectRepository(AlbumGroup, 'polyv')
    private albumGroupRepository: Repository<AlbumGroup>,
    private videoService: VideoService,
    private cataService: CataService,
  ) {}

  async createAlbum(
    userId: string,
    title: string | null,
  ): Promise<PortResultType<{ album: Album }>> {
    try {
      // 检查用户信息
      const albumsMaxNum =
        await this.userService.getMaxAlbumNumByUserId(userId);
      const albumCount = await this.getAlbumCountByUserId(userId);

      if (albumCount > albumsMaxNum) {
        throw new HttpException('专辑数量超过限制', HttpStatus.BAD_REQUEST);
      }

      title = replaceHtmlStr(String(title));
      if (!title) {
        throw new HttpException('专辑标题不能为空', HttpStatus.BAD_REQUEST);
      }

      const album = this.albumRepository.create({
        albumId: this.generateRandomKey(),
        userId,
        status: 'Y',
        title,
        createdTime: new Date(),
        lastModified: new Date(),
      });

      const savedAlbum = await this.albumRepository.save(album);

      return portResult.success('创建专辑成功', { album: savedAlbum });
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException('创建专辑失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async getUserAlbums(
    userId: string,
  ): Promise<(Album & { videoCount: number })[]> {
    const albumList = await this.albumRepository.find({
      where: { userId, status: 'Y' },
      order: { createdTime: 'DESC' },
    });
    // 查询每个专辑的视频数量, 即每个专辑下的分组的视频数量
    return await Promise.all(
      albumList.map(async (album) => {
        const result = await this.albumGroupRepository
          .createQueryBuilder('group')
          .select('SUM(group.videoCount)', 'total')
          .where('group.albumId = :albumId', {
            albumId: album.albumId,
          })
          .getRawOne<{ total: number }>();
        const videoCount = result?.total || 0;
        return { ...album, videoCount };
      }),
    );
  }

  private generateRandomKey(): string {
    return (
      Math.random().toString(36).substring(2, 15) +
      Math.random().toString(36).substring(2, 15)
    );
  }

  private getAlbumCountByUserId(userId: string) {
    return this.albumRepository.count({
      where: { userId, status: 'Y' },
    });
  }

  async deleteAlbum(
    userId: string,
    albumId: string,
  ): Promise<PortResultType<null>> {
    try {
      // 查找专辑是否存在且属于当前用户
      const album = await this.albumRepository.findOne({
        where: { albumId, userId, status: 'Y' },
      });

      if (!album) {
        throw new HttpException('专辑不存在或无权限删除', HttpStatus.NOT_FOUND);
      }

      // 软删除：将状态设置为 'N'
      await this.albumRepository.update(
        { albumId, userId },
        { status: 'N', lastModified: new Date() },
      );

      return portResult.success('删除专辑成功', null);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException('删除专辑失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * 创建专辑分组
   */
  @RedisLockSimple(`${ALBUM_GROUP_CREATE_LOCK}:{albumId}`, {
    ttl: 30,
    retryTimes: 0,
    retryDelay: 100,
    errorMessage: '操作繁忙，请稍后重试',
  })
  async createGroup(options: {
    userId: string;
    albumId: string;
    title?: string;
  }): Promise<number> {
    const { userId, albumId, title } = options;

    // 获取当前专辑下所有分组的最大rank值
    const currentMaxRank = await this.getCurrentMaxRank(albumId);

    const albumGroup = await this.albumGroupRepository.save({
      userId,
      albumId,
      status: YesNoStatus.YES,
      title: replaceHtmlStr(title || '未命名分组') || '未命名分组',
      createdTime: new Date(),
      lastModified: new Date(),
      rank: currentMaxRank + 1,
    });

    console.log(`add album group, albumId=${albumId}, ops=true`);

    return albumGroup.id;
  }

  /**
   * 获取当前专辑下所有分组的最大rank值
   */
  async getCurrentMaxRank(albumId: string): Promise<number> {
    const group = await this.getByAlbumId(albumId);
    if (group === null) {
      return 0;
    }
    return group.rank || 0; // 因为已经按rank降序排列，第一个就是最大的
  }

  /**
   * 根据专辑ID获取所有分组
   */
  async getByAlbumId(albumId: string): Promise<AlbumGroup | null> {
    return this.albumGroupRepository.findOne({
      select: { id: true, rank: true },
      where: { albumId, status: YesNoStatus.YES },
      order: { rank: 'DESC' },
    });
  }

  /**
   * 根据专辑ID获取分组列表
   */
  async getGroupsByAlbumId(albumId: string, userId: string) {
    const album = await this.albumRepository.findOne({
      where: { albumId, status: YesNoStatus.YES },
    });
    if (!album) {
      return portResult.fail('专辑不存在');
    }
    const result = await this.albumGroupRepository.find({
      where: { albumId, status: YesNoStatus.YES },
      order: { rank: 'DESC' },
    });
    if (result && result.length > 0) {
      const { ext } = result[0] || {};
      if (ext && ext !== '[]' && ext !== '{}') {
        const vids = parseJson(ext) as AlbumGroupExtVideoParam[] | null;
        if (vids && vids.length > 0) {
          vids.sort((a, b) => a.rank - b.rank);
          (result[0] as AlbumGroup & { videos: VideoBasicInfoDto[] }).videos =
            await this.videoService.getVideosBasicInfo(
              userId,
              vids.map((v) => v.vid),
            );
        }
      }
    }
    return portResult.success('success', {
      album,
      groups: result,
    });
  }

  async getPublicAlbumShare(albumId: string) {
    const normalizedAlbumId = albumId.trim();
    if (!normalizedAlbumId) {
      return portResult.fail('专辑不存在');
    }
    const album = await this.albumRepository.findOne({
      where: { albumId: normalizedAlbumId, status: YesNoStatus.YES },
    });
    if (!album) {
      return portResult.fail('专辑不存在');
    }
    const groupResult = await this.getGroupsByAlbumId(
      normalizedAlbumId,
      album.userId,
    );
    const sourceGroups = (
      groupResult.success && groupResult.data
        ? (groupResult.data as { groups?: AlbumGroup[] }).groups
        : []
    ) || [];
    const groups =
      sourceGroups.length > 0
        ? await Promise.all(
            sourceGroups.map(async (group) => ({
              id: group.id,
              title: group.title,
              rank: group.rank,
              videoCount: group.videoCount,
              videos: await this.getVideosByGroupId({
                groupId: group.id,
                userId: album.userId,
              }),
            })),
          )
        : [];
    return portResult.success('', {
      album: {
        albumId: album.albumId,
        title: album.title,
        ext: parseJson(album.ext || '{}'),
        createdTime: album.createdTime,
        lastModified: album.lastModified,
      },
      groups,
    });
  }

  async getVideosByGroupId(options: { groupId: number; userId: string }) {
    const { groupId, userId } = options;
    const group = await this.getGroupById(groupId);
    if (!group) {
      return [];
    }
    const { ext } = group;
    if (ext && ext !== '[]' && ext !== '{}') {
      const vids = parseJson(ext) as AlbumGroupExtVideoParam[] | null;
      if (vids && vids.length > 0) {
        vids.sort((a, b) => a.rank - b.rank);
        return await this.videoService.getVideosBasicInfo(
          userId,
          vids.map((v) => v.vid),
        );
      }
    }
    return [];
  }

  async listVideo(options: {
    userId: string;
    childUserid?: string;
    query: ListVideoParamDto;
  }) {
    try {
      const { userId, childUserid, query } = options;
      const isChildUserOnly =
        await this.userService.isChildUserOnly(childUserid);

      // 查询视频列表
      const paginator = await this.searchVideos({
        // Java 强制仅查询非加密视频
        query: { ...query, seed: 0 },
        userId,
        isChildUserOnly,
        childUserid,
      });

      return portResult.success('', paginator);
    } catch (error) {
      throw new HttpException(
        '获取视频列表失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 搜索视频列表
   * 对应Java中的searchVideos方法
   */
  async searchVideos(options: {
    query: ListVideoParamDto;
    userId: string;
    isChildUserOnly: boolean;
    childUserid?: string;
    seed?: number;
  }) {
    const { query, userId, isChildUserOnly, childUserid, seed } = options;

    const {
      page = 1,
      pageSize = 10,
      keyword,
      searchType = 'title',
      status,
      cataid,
      videoid,
      containSubCata,
      startTime,
      endTime,
    } = query;

    if (!userId) {
      throw new Error('用户ID不能为空');
    }

    let videoStatus: number | null = null;
    if (
      ['status', 'titleAndStatus'].includes(searchType) &&
      status !== undefined
    ) {
      videoStatus = parseInt(status, 10);
    }

    let uploader = null;
    let vidOrTitle = null;
    let vid = null;
    if (searchType === 'uploader' && keyword) {
      uploader = keyword;
    } else if (searchType === 'vid' && keyword) {
      vid = keyword;
    } else if (keyword) {
      vidOrTitle = keyword;
    }

    let filterChildUserId = null;
    if (isChildUserOnly) {
      filterChildUserId = childUserid;
    }

    const filter: VideoFilterParamDto = {
      userid: userId,
      cateIds: [cataid || 1],
      // 与 Java 一致: 未传或为 undefined/null 时默认包含子分类
      containSubCata: containSubCata == null ? true : containSubCata,
      videoid,
      videoPoolId: vid,
      seed,
      uploader,
      keyword: vidOrTitle,
      childUserid: filterChildUserId,
      startTime,
      endTime,
      sortType: query.order ?? 'ptime',
    };

    if (videoStatus !== null) {
      filter.status = [videoStatus];
    }

    try {
      const example = await this.createFilterExample(filter);

      if (!example) {
        return new PaginationDto<Video_Pool & { ext: VideoPoolExtDto | null }>({
          pageSize,
          page,
          totalItems: 0,
        });
      }

      // 统计符合条件的总记录数
      const totalItems = await this.countVideosByExample(example);

      // 分页信息
      const paginator = new PaginationDto<VideoPoolWithParsedExt>({
        pageSize,
        page,
        totalItems,
      });

      // 有符合条件的记录才去查询
      const limitSize = paginator.getLimitSize();
      if (totalItems > 0 && limitSize > 0) {
        // 应用分页到同一个查询构建器
        const offset = (page - 1) * pageSize;
        const queryBuilder = example.buildQuery();
        queryBuilder.skip(offset).take(pageSize);

        // 执行查询
        const videoPools = await queryBuilder.getMany();

        paginator.contents = videoPools.map((v) => ({
          ...v,
          ext: v.ext ? (parseJson(v.ext) as VideoPoolExtDto | null) : null,
        }));
      }

      return paginator;
    } catch (error) {
      console.log(error);
      outputLogger.error('查询视频列表失败', error);
      throw new Error('查询视频列表失败');
    }
  }

  /**
   * 创建视频过滤查询条件
   * 对应Java中的createFilterExample方法
   */
  // eslint-disable-next-line sonarjs/cognitive-complexity
  async createFilterExample(
    filter: VideoFilterParamDto,
  ): Promise<VideoPoolQueryExample | null> {
    if (!filter.userid) {
      console.log('用户ID不能为空');
      return null;
    }

    const hostid = filter.userid.substring(0, 1);

    // 如果没有提供 queryBuilder，创建一个模拟的（实际使用时应该从 Repository 获取）
    const tableName = VideoPoolEntityFactory.getTableName(filter.userid);
    const qb = VideoPoolEntityFactory.getRepository(
      filter.userid,
    ).createQueryBuilder(tableName);
    const example = new VideoPoolQueryExample(qb, tableName);
    example.setHostid(hostid);

    const userid = filter.userid;
    const containSubCata = filter.containSubCata ?? true;
    const videoId = filter.videoid;
    const seed = filter.seed;
    const videoStatus = filter.status;
    const uploader = filter.uploader;
    let vidOrTitle = filter.keyword;
    let videoPoolId = filter.videoPoolId;
    const filterChildUserId = filter.childUserid;
    const startTime = filter.startTime;
    const endTime = filter.endTime;

    // 处理vid带hostid的情况,以userid开头，长度为34
    if (
      vidOrTitle &&
      vidOrTitle.startsWith(userid) &&
      vidOrTitle.length === 34
    ) {
      vidOrTitle = vidOrTitle.substring(0, vidOrTitle.lastIndexOf('_'));
    }
    if (
      videoPoolId &&
      videoPoolId.startsWith(userid) &&
      videoPoolId.length === 34
    ) {
      videoPoolId = videoPoolId.substring(0, videoPoolId.lastIndexOf('_'));
    }

    const criteria = example.createCriteria();
    criteria.andUseridEqualTo(userid);

    if (filter.excludedDeleted !== false) {
      criteria.andStatusNotEqualTo(-1); // VideoStatus.video_del
    }

    // 处理根据播放列表ID筛选视频
    if (videoId) {
      const videoPoolIds = await this.listVideoPoolIdByVideoId(userid, videoId);
      if (!videoPoolIds || videoPoolIds.length === 0) {
        return null;
      }
      criteria.andVideoPoolIdIn(videoPoolIds);
    }

    if (videoPoolId && videoPoolId.length < 32) {
      // 输入不全的时候才需要模糊搜vpid
      criteria.andVideoPoolIdLike(videoPoolId + '%');
    }
    if (videoPoolId && videoPoolId.length >= 32) {
      criteria.andVideoPoolIdEqualTo(videoPoolId);
    }

    // 是否是子帐号上传，且子帐号只能查看自己
    if (filterChildUserId) {
      criteria.andField1EqualTo(filterChildUserId);
    }

    // 原来后台，默认分类会传0，要做一下兼容。用catatree来查询，因为有索引
    const cateIds = filter.cateIds || [1];
    const validCateIds = cateIds.filter((id) => id != null);

    if (validCateIds.includes(0) || validCateIds.includes(1)) {
      // 默认分类在表中是不存在的，单独处理
      if (!containSubCata) {
        criteria.andCatatreeEqualTo('1');
      }
    } else if (validCateIds.length > 0) {
      await this.appendCataIdsCriteria({
        criteria,
        userid,
        containSubCata,
        cateIds: validCateIds,
      });

      // 部分特殊的用户, 本身视频数比较多, mysql自动选择userId_ptime索引查不出来, 需要强制走 idx_userid_catatree_status 索引
      // 一般不需要配置, 查询参数有catatree的时候数据库大部分情况下都是会自动选择 idx_userid_catatree_status索引的
      if (
        containSubCata &&
        validCateIds.length === 1 &&
        apollo.getForceUseUseridCatatreeStatusIdxUserIds().includes(userid)
      ) {
        example.setForceIndex('idx_userid_catatree_status');
      }
    }

    // 处理状态筛选
    if (videoStatus && videoStatus.length > 0) {
      const nonNullVideoStatus = [
        ...new Set(videoStatus.filter((s) => s != null)),
      ];

      if (this.containPublishStatus(videoStatus)) {
        nonNullVideoStatus.push(VideoStatus.VIDEO_PUBLISH_OK2); // VideoStatus.video_publish_ok2
        nonNullVideoStatus.push(VideoStatus.VIDEO_PUBLISH_OK); // VideoStatus.video_publish_ok
      }

      const distinctStatus = [...new Set(nonNullVideoStatus)];
      if (distinctStatus.length > 0) {
        criteria.andStatusIn(distinctStatus);
      }
    }

    // 处理上传者过滤
    if (uploader) {
      if (uploader === '主' || uploader === '主账' || uploader === '主账号') {
        example.setKeywordContainMaster(1);
      }
      if (
        uploader.toLowerCase() === 'a' ||
        uploader.toLowerCase() === 'ap' ||
        uploader.toLowerCase() === 'api'
      ) {
        example.setKeywordContainAPI(1);
      }
    }

    // 是否加密视频条件
    // 留意ext中的原生类型可能会对条件判断产生影响
    const ext = new VideoPoolExtDto();
    ext.seed = seed ?? -1; // 与Java一致: ObjectUtils.defaultIfNull(seed, -1)
    ext.childusername = uploader ?? undefined; // 与Java一致: 不设置默认值

    if (filter.playAuthEnable !== undefined) {
      ext.playauth = filter.playAuthEnable ? 'Y' : 'N';
    }
    example.setExt(ext);

    if (vidOrTitle) {
      // vid或标题关键字模糊过滤
      example.setKeyword(vidOrTitle);
    }

    // 创建时间过滤
    if (startTime) {
      criteria.andPtimeGreaterThanOrEqualTo(startTime);
    }
    if (endTime) {
      criteria.andPtimeLessThanOrEqualTo(endTime);
    }

    // 修改时间过滤
    if (filter.startModifyTime) {
      criteria.andLmodifyGreaterThanOrEqualTo(filter.startModifyTime);
    }
    if (filter.endModifyTime) {
      criteria.andLmodifyLessThanOrEqualTo(filter.endModifyTime);
    }

    // 标签过滤
    if (filter.tag) {
      criteria.andTagLike('%' + filter.tag + '%');
    }

    // 排序
    if (filter.sortType) {
      const orderByClause = this.getOrderByClause(filter.sortType);
      example.setOrderByClause(orderByClause);
    }

    return example;
  }

  /**
   * 添加分类ID查询条件
   * 对应Java中的appendCataIdsCriteria方法
   */
  private async appendCataIdsCriteria(options: {
    criteria: VideoPoolCriteriaBuilder;
    userid: string;
    containSubCata: boolean;
    cateIds: number[];
  }): Promise<void> {
    const { criteria, userid, containSubCata, cateIds } = options;
    // 获取分类信息
    const catas = await this.cataService.listCatas({
      userid,
      cateIds,
      containSub: false,
    });
    if (!catas || catas.length === 0) {
      return;
    }

    if (!containSubCata) {
      // 不包含子分类，直接使用分类树进行精确匹配
      const catatreeValues = catas.map((cata) => cata.catatree);
      criteria.andCatatreeIn(catatreeValues.filter((v) => v !== undefined));
      return;
    }

    // 包含子分类，需要构建 LIKE 查询条件
    // 对应Java中的: catatree like '1,2,3%' or catatree like '1,2,4%'
    if (catas.length === 1) {
      // 单个分类，直接使用LIKE查询
      const cata = catas[0];
      criteria.andCatatreeLike(`${cata.catatree}%`);
    } else {
      // 多个分类，使用OR条件
      const orConditions = catas
        .map((cata, index) => {
          const paramName = `catatree_${index}`;
          return `catatree LIKE :${paramName}`;
        })
        .join(' OR ');

      const parameters: Record<string, string> = {};
      catas.forEach((cata, index) => {
        parameters[`catatree_${index}`] = `${cata.catatree}%`;
      });

      criteria.getQueryBuilder().andWhere(`(${orConditions})`, parameters);
    }
  }

  /**
   * 检查是否包含发布状态
   * 对应Java中的containPublishStatus方法
   */
  private containPublishStatus(videoStatus: number[]): boolean {
    // 检查是否包含发布状态（60）
    return (
      videoStatus.includes(VideoStatus.VIDEO_PUBLISH_OK) ||
      videoStatus.includes(VideoStatus.VIDEO_PUBLISH_OK2)
    );
  }

  /**
   * 获取排序子句
   * 对应Java中的filter.getSortType().getOrderByClause()
   */
  private getOrderByClause(sortType: string): string {
    return VideoSortTypeUtil.getOrderByClause(sortType);
  }

  /**
   * 根据播放列表ID获取视频池ID列表
   * 对应Java中的listVideoPoolIdByVideoId方法
   */
  private async listVideoPoolIdByVideoId(
    userid: string,
    videoId: string,
  ): Promise<string[]> {
    const videoPoolIds: string[] = [];

    try {
      const video = await this.videoService.getVideoInfoByVid({
        videoId,
        userId: userid,
      });

      if (!video) {
        console.log(`未找到视频信息: userid=${userid}, videoid=${videoId}`);
        return videoPoolIds;
      }

      const playListExt = this.videoService.getExt(video.ext);
      if (!playListExt || playListExt === '{}') {
        console.log(`播放列表扩展字段为空: ${videoId}`);
        return videoPoolIds;
      }

      // 处理扩展字段格式
      let processedExt = playListExt;

      // 兼容旧版格式
      if (processedExt.startsWith('[{')) {
        processedExt = `{"videolist" : ${processedExt}}`;
      }

      // 处理转义字符
      if (processedExt.indexOf('"[') !== -1) {
        processedExt = processedExt.replace(/\\/g, '');
        processedExt = processedExt.replace(/"\[/g, '[');
        processedExt = processedExt.replace(/\]"/g, ']');
      }

      // 解析JSON并提取视频池ID列表
      const extJson = parseJson(processedExt);
      const videoList = extJson?.videolist;

      if (Array.isArray(videoList)) {
        for (const videoItem of videoList) {
          if (isObject(videoItem) && typeof videoItem.vpid === 'string') {
            videoPoolIds.push(videoItem.vpid);
          }
        }
      }

      console.log(
        `从播放列表 ${videoId} 中解析出 ${videoPoolIds.length} 个视频池ID`,
      );
      return videoPoolIds;
    } catch (error) {
      outputLogger.error(
        `解析播放列表视频池ID失败: videoId=${videoId}, userid=${userid}`,
        error,
      );
      return videoPoolIds;
    }
  }

  /**
   * 统计符合条件的视频总数
   * 对应Java中的videoPoolManualMapper.countByExample(example)
   */
  private async countVideosByExample(
    example: VideoPoolQueryExample,
  ): Promise<number> {
    try {
      console.log('统计视频总数');

      // 使用与列表查询相同的条件构建查询，确保计数和列表使用完全相同的筛选条件
      // 计数时不需要排序，避免无谓的干扰
      const originalOrder = (
        example as unknown as {
          orderByClause?: string;
        }
      ).orderByClause;
      (example as unknown as { orderByClause?: string }).orderByClause =
        undefined;

      const totalItems = await example.buildQuery().getCount();

      // 恢复排序条件
      (example as unknown as { orderByClause?: string }).orderByClause =
        originalOrder;

      if (!totalItems) {
        return 0;
      }
      return totalItems;
    } catch (error) {
      outputLogger.error('统计视频总数失败', error);
      return 0;
    }
  }

  /**
   * 应用排序
   * 对应Java中的orderByClause处理
   */
  private applyOrderBy(example: VideoPoolQueryExample, order?: string): void {
    let orderByClause: string;

    if (order === 'title') {
      // 对应Java中的: convert(title using gbk) asc, ptime desc
      orderByClause = 'convert(title using gbk) ASC, ptime DESC';
    } else {
      // 默认按创建时间倒序
      orderByClause = 'ptime DESC';
    }

    // 如果example中已有排序子句，优先使用
    if (example.orderByClause) {
      orderByClause = example.orderByClause;
    }

    example.setOrderByClause(orderByClause);
  }

  /**
   * 缩放视频分辨率相关字段到指定清晰度数量
   * @param videoPool 视频池对象
   */
  public scaleResolutions(videoPool: Video_Pool): void {
    if (!videoPool) {
      return;
    }
    // 获取用户允许的清晰度数量
    const dfNum = apollo.getVideoDfnNumMap(String(videoPool.userid)) || -1;
    if (!dfNum || dfNum <= 0) {
      return;
    }
    // 解析ext字段
    const ext = parseJson(videoPool.ext) as VideoPoolExtDto | null;
    if (!ext) {
      return;
    }
    if (!ext.resolution || String(ext.resolution).trim() === '') {
      return;
    }
    if (ext.keepsource === '1') {
      return;
    }
    // 分割分辨率和码率
    let resolutions = String(ext.resolution).split(',');
    let outBrs = ext.out_br ? String(ext.out_br).split(',') : [];
    const oldDfNum = resolutions.length;
    if (oldDfNum >= dfNum) {
      return;
    }

    // 处理分辨率和码率
    resolutions = this.scaleAndFillArray(resolutions, dfNum);
    ext.resolution = resolutions.join(',');
    outBrs = this.scaleAndFillArray(outBrs, dfNum);
    ext.out_br = outBrs.join(',');

    // 以ext为map，补齐相关字段
    const extMap = { ...ext };

    this.scaleResolutionsField(extMap, 'swf_link', oldDfNum, dfNum);
    this.scaleResolutionsField(extMap, 'level_status_', oldDfNum, dfNum);
    // scaleResolutionsField(extMap, 'webm_link', oldDfNum, dfNum); // 注释掉
    this.scaleResolutionsField(extMap, 'position', oldDfNum, dfNum);
    this.scaleResolutionsField(extMap, 'size', oldDfNum, dfNum);
    this.scaleResolutionsField(extMap, 'filesize', oldDfNum, dfNum);
    this.scaleResolutionsField(extMap, 'mp4_link', oldDfNum, dfNum);
    this.scaleResolutionsField(extMap, 'level_group_', oldDfNum, dfNum);
    this.scaleResolutionsField(extMap, 'filesize', oldDfNum, dfNum);

    extMap['oldDfNum'] = oldDfNum;

    // 更新ext
    videoPool.ext = JSON.stringify(extMap);
  }

  // scaleAndFillArray: 补齐到dfNum长度，简单实现为复制最后一个元素
  private scaleAndFillArray(arr: string[], targetLen: number): string[] {
    const result = [...arr];
    while (result.length < targetLen) {
      result.push(result.length > 0 ? result[result.length - 1] : '');
    }
    return result;
  }

  // scaleResolutions: 针对ext对象的某个字段（或前缀字段）补齐数组
  private scaleResolutionsField(
    extMap: { [key: string]: unknown },
    fieldName: string,
    oldDf: number,
    dfNum: number,
  ) {
    const copy = extMap[`${fieldName}${oldDf}`];
    for (let i = oldDf + 1; i <= dfNum; i++) {
      const key = `${fieldName}${i}`;
      extMap[key] = copy;
    }
  }

  /**
   * 添加视频到分组
   */
  async addVideosToGroup(
    addVideosDto: AddVideosToGroupDto,
  ): Promise<PortResultType<void>> {
    const { id, vids } = addVideosDto;
    const group = await this.getGroupById(id);
    if (!group) {
      return portResult.info('分组不存在', 500);
    }

    // 解析现有的视频列表
    let albumVideos: AlbumGroupExtVideoParam[] = [];
    if (group.ext && group.ext !== '[]' && group.ext !== '{}') {
      albumVideos =
        (parseJson(group.ext) as AlbumGroupExtVideoParam[] | null) || [];
    }

    if (!albumVideos || vids.length === 0) {
      return portResult.info('参数错误', 501);
    }

    // 获取分组视频列表中最大的rank
    let currentMaxRank = 0;
    if (albumVideos.length > 0) {
      currentMaxRank = Math.max(...albumVideos.map((v) => v.rank));
    }

    // 重复的视频数
    let duplicateVidCount = 0;
    const alreadyInGroupVidSet = new Set(albumVideos.map((v) => v.vid));
    const vidsArray = vids.split(',');

    // 处理每个视频ID
    for (const vid of vidsArray) {
      if (alreadyInGroupVidSet.has(vid)) {
        duplicateVidCount++;
        continue;
      }
      const albumVideo = new AlbumGroupExtVideoParam(vid, ++currentMaxRank);
      albumVideos.push(albumVideo);
      alreadyInGroupVidSet.add(vid);
    }

    let responseMsg =
      duplicateVidCount > 0
        ? `所选内容有${duplicateVidCount}个文件重复添加, 已为您过滤重复文件`
        : null;

    // 检查数量限制（模拟从配置中获取最大限制）
    const maxCountLimit = apollo.getAlbumGroupMaxVideoLimit();
    if (albumVideos.length > maxCountLimit) {
      albumVideos = albumVideos.slice(0, maxCountLimit);
      responseMsg = `最多添加${maxCountLimit}个视频, 超出的文件添加失败`;
    }

    // 更新分组
    const success = await this.updateGroup(group.id, {
      videoCount: albumVideos.length,
      ext: JSON.stringify(albumVideos),
      lastModified: new Date(),
    });

    console.log(
      `add vids [${vidsArray.join(',')}] to album_group = ${group.id}, ops = ${JSON.stringify(success)}`,
    );

    return responseMsg ? portResult.fail(responseMsg) : portResult.success('');
  }

  /**
   * 从分组中移除视频
   */
  @RedisLockSimple(`${ALBUM_GROUP_REMOVE_VIDEO_LOCK}:{id}`, {
    ttl: 30,
    retryTimes: 0,
    retryDelay: 100,
    errorMessage: '操作繁忙，请稍后重试',
  })
  async removeVideoFromGroup(
    removeVideoDto: RemoveVideoFromGroupDto,
  ): Promise<PortResultType<void>> {
    const { id, vid } = removeVideoDto;
    const group = await this.getGroupById(id);
    if (!group) {
      return portResult.info('分组不存在', 500);
    }

    // 检查扩展字段是否存在
    if (!group.ext || group.ext === '[]' || group.ext === '{}') {
      return portResult.info('分组中没有视频', 501);
    }

    // 解析现有的视频列表
    const albumVideos: AlbumGroupExtVideoParam[] =
      (parseJson(group.ext) as AlbumGroupExtVideoParam[] | null) || [];

    if (!albumVideos || albumVideos.length === 0) {
      return portResult.info('分组中没有视频', 501);
    }

    // 查找要移除的视频
    const videoIndex = albumVideos.findIndex((video) => video.vid === vid);
    if (videoIndex === -1) {
      return portResult.info('视频不在该分组中', 503);
    }

    // 移除视频
    albumVideos.splice(videoIndex, 1);

    // 更新分组信息
    const updateData: Partial<AlbumGroup> = {
      videoCount: albumVideos.length,
      ext: JSON.stringify(albumVideos),
      lastModified: new Date(),
    };

    try {
      const result = await this.updateGroup(id, updateData);
      if (result.affected && result.affected > 0) {
        console.log(`remove vid [${vid}] from album_group = ${id}, ops = true`);
        return portResult.success('移除视频成功');
      } else {
        outputLogger.error(
          `remove vid [${vid}] from album_group = ${id}, ops = false`,
        );
        return portResult.info('移除视频失败', 504);
      }
    } catch (error) {
      outputLogger.error('更新分组失败:', error);
      return portResult.info('移除视频失败', 504);
    }
  }

  getGroupById(id: number): Promise<AlbumGroup | null> {
    return this.albumGroupRepository.findOne({
      where: { id },
    });
  }

  async updateGroup(groupId: number, group: Partial<AlbumGroup>) {
    return this.albumGroupRepository.update(groupId, group);
  }

  async deleteGroup(options: { groupId: number; userId: string }) {
    const { groupId, userId } = options;
    return this.albumGroupRepository.delete({ id: groupId, userId });
  }

  /**
   * 修改专辑设置
   * 对应Java中的update方法
   */
  async updateAlbumSettings(
    userId: string,
    updateAlbumSettingsDto: UpdateAlbumSettingsDto,
  ): Promise<PortResultType<null>> {
    try {
      const { albumId, title, ...extParams } = updateAlbumSettingsDto;

      // 查找专辑是否存在且属于当前用户
      const album = await this.albumRepository.findOne({
        where: { albumId, userId, status: 'Y' },
      });

      if (!album) {
        throw new HttpException('专辑不存在或无权限修改', HttpStatus.NOT_FOUND);
      }

      // 构建更新数据
      const updateData: Partial<Album> = {
        lastModified: new Date(),
      };

      // 处理标题
      if (title !== undefined) {
        if (title) {
          const processedTitle = replaceHtmlStr(title);
          if (processedTitle) {
            updateData.title = processedTitle;
          }
        }
        // 如果title为空字符串，不更新title字段，保持原值
      }

      // 处理扩展参数
      if (Object.keys(extParams).length > 0) {
        const extData = {
          describ: extParams.describ,
          coverType: extParams.coverType,
          coverContent: extParams.coverContent,
          coverBtnTip: extParams.coverBtnTip,
          themeColor: extParams.themeColor,
          bgColor: extParams.bgColor || 'black', // 默认黑色背景
          align: extParams.align || 'center', // 默认居中对齐
          titleShowFlag: extParams.titleShowFlag,
        };

        // 移除undefined值
        const cleanExtData = Object.fromEntries(
          Object.entries(extData).filter(([_, value]) => value !== undefined),
        );

        updateData.ext = JSON.stringify(cleanExtData);
      }

      // 执行更新
      const result = await this.albumRepository.update(
        { albumId, userId },
        updateData,
      );

      if (result.affected && result.affected > 0) {
        console.log(`update album ${albumId}, ops = true`);
        return portResult.success('修改专辑设置成功', null);
      } else {
        outputLogger.error(`update album ${albumId}, ops = false`);
        return portResult.fail('修改专辑设置失败');
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      outputLogger.error('修改专辑设置失败', error);
      throw new HttpException(
        '修改专辑设置失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // 移动视频
  async moveVideo(userid: string, body: MoveVideoDto) {
    const { from, target, vid, targetVid } = body;

    console.log(
      `moveVideo called: userid=${userid}, from=${from}, target=${target}, vid=${vid}, targetVid=${targetVid}`,
    );

    // 检查是否为同分组移动
    const inSameGroup = from === target;

    // 获取来源分组
    const fromGroup = await this.albumGroupRepository.findOne({
      where: { id: from },
    });

    // 获取目标分组
    const targetGroup = inSameGroup
      ? fromGroup
      : await this.albumGroupRepository.findOne({
          where: { id: target },
        });

    // 验证分组是否存在
    if (!fromGroup || !targetGroup) {
      outputLogger.error(
        `分组不存在: fromGroup=${!!fromGroup}, targetGroup=${!!targetGroup}`,
      );
      return portResult.fail('分组不存在');
    }

    // 验证分组是否属于当前用户
    if (fromGroup.userId !== userid || targetGroup.userId !== userid) {
      outputLogger.error(
        `无权限操作: fromGroup.userId=${fromGroup.userId}, targetGroup.userId=${targetGroup.userId}, userid=${userid}`,
      );
      return portResult.fail('无权限操作该分组');
    }

    console.log(`fromGroup.ext: ${fromGroup.ext}`);
    if (!inSameGroup) {
      console.log(`targetGroup.ext: ${targetGroup.ext}`);
    }

    // 同分组内移动
    if (inSameGroup) {
      const ops = await this.moveInSameGroup(fromGroup, vid, targetVid);
      console.log(
        `move video in same group, albumId: ${fromGroup.albumId}, vid: ${vid}, from: ${from}, to: ${target}, targetVid: ${targetVid}, ops: ${ops}`,
      );
      return ops ? portResult.success('移动成功') : portResult.fail('移动失败');
    }

    // 跨分组移动
    // 从来源分组移除视频
    const removeOps = await this.removeGroupVideo(vid, fromGroup);
    console.log(
      `remove vid: ${vid} from group: ${fromGroup.id}, ops: ${removeOps}`,
    );
    if (!removeOps) {
      return portResult.fail('从原分组移除视频失败');
    }

    // 插入到目标分组
    const insertOps = await this.insertVideo(target, vid, targetVid);
    console.log(
      `add vid: ${vid} to group: ${target}, targetVid: ${targetVid}, ops: ${insertOps}`,
    );
    if (!insertOps) {
      return portResult.fail('添加到目标分组失败');
    }

    return portResult.success('移动成功');
  }

  // 同分组内移动视频
  private async moveInSameGroup(
    group: AlbumGroup,
    vid: string,
    targetVid?: string,
  ): Promise<boolean> {
    try {
      console.log(
        `moveInSameGroup: groupId=${group.id}, vid=${vid}, targetVid=${targetVid}`,
      );
      console.log(`group.ext: ${group.ext}`);

      // 解析现有的视频列表
      let albumVideos: Array<{ vid: string; rank: number }> = [];
      if (group.ext && group.ext !== '[]' && group.ext !== '{}') {
        const parsed = parseJson(group.ext) as Array<{
          vid: string;
          rank: number;
        }> | null;
        albumVideos = parsed || [];
      }

      if (!albumVideos || albumVideos.length === 0) {
        return false;
      }

      // 根据rank从大到小排序（与Java保持一致）
      albumVideos.sort((a, b) => b.rank - a.rank);

      // 找到要移动的视频
      const fromVideo = albumVideos.find((video) => video.vid === vid);
      if (!fromVideo) {
        return false;
      }

      const fromRank = fromVideo.rank;

      // 确定目标rank
      let targetRank: number;
      if (targetVid) {
        const targetVideo = albumVideos.find(
          (video) => video.vid === targetVid,
        );
        if (!targetVideo) {
          return false;
        }
        targetRank = targetVideo.rank;
      } else {
        // 置底：当前最大rank（与Java保持一致）
        targetRank = albumVideos[0].rank;
      }

      // 判断是向上移动还是向下移动
      const increase = fromRank - targetRank > 0;

      // 调整所有视频的rank值
      for (const video of albumVideos) {
        const rank = video.rank;
        if (increase && rank >= targetRank && rank < fromRank) {
          // 向上移动：目标位置到原位置之间的视频rank+1
          video.rank = rank + 1;
        } else if (!increase && rank > fromRank && rank <= targetRank) {
          // 向下移动：原位置到目标位置之间的视频rank-1
          video.rank = rank - 1;
        } else if (rank === fromRank) {
          // 移动的视频设置新的rank
          video.rank = targetRank;
        }
      }

      console.log('更新ext:', JSON.stringify(albumVideos));
      // 更新分组
      await this.albumGroupRepository.update(group.id, {
        ext: JSON.stringify(albumVideos),
        lastModified: new Date(),
      });

      return true;
    } catch (error) {
      outputLogger.error('同分组内移动视频失败', error);
      return false;
    }
  }

  // 从分组中移除视频
  private async removeGroupVideo(
    vid: string,
    group: AlbumGroup,
  ): Promise<boolean> {
    try {
      // 解析现有的视频列表
      let albumVideos: Array<{ vid: string; rank: number }> = [];
      if (group.ext && group.ext !== '[]' && group.ext !== '{}') {
        const parsed = parseJson(group.ext) as Array<{
          vid: string;
          rank: number;
        }> | null;
        albumVideos = parsed || [];
      }

      if (!albumVideos || albumVideos.length === 0) {
        return false;
      }

      // 移除视频（与Java保持一致，不重新分配rank值）
      albumVideos = albumVideos.filter((video) => video.vid !== vid);

      // 更新分组
      await this.albumGroupRepository.update(group.id, {
        videoCount: albumVideos.length,
        ext: JSON.stringify(albumVideos),
        lastModified: new Date(),
      });

      return true;
    } catch (error) {
      outputLogger.error('从分组移除视频失败', error);
      return false;
    }
  }

  // 插入视频到分组
  private async insertVideo(
    targetGroupId: number,
    vid: string,
    targetVid?: string,
  ): Promise<boolean> {
    try {
      // 获取目标分组
      const targetGroup = await this.albumGroupRepository.findOne({
        where: { id: targetGroupId },
      });

      if (!targetGroup) {
        return false;
      }

      // 解析现有的视频列表
      let albumVideos: Array<{ vid: string; rank: number }> = [];
      let isNew = false;
      let targetRank: number;

      if (
        !targetGroup.ext ||
        targetGroup.ext === '[]' ||
        targetGroup.ext === '{}'
      ) {
        albumVideos = [];
        isNew = true;
        targetRank = 1;
      } else {
        const parsed = parseJson(targetGroup.ext) as Array<{
          vid: string;
          rank: number;
        }> | null;
        albumVideos = parsed || [];

        // 根据rank从大到小排序（与Java保持一致）
        albumVideos.sort((a, b) => b.rank - a.rank);

        if (targetVid) {
          const targetVideo = albumVideos.find(
            (video) => video.vid === targetVid,
          );
          if (!targetVideo) {
            return false;
          }
          targetRank = targetVideo.rank;
        } else {
          // 置底：当前最大rank + 1
          targetRank = albumVideos.length > 0 ? albumVideos[0].rank + 1 : 1;
        }
      }

      // 检查视频是否已存在
      const existingVideo = albumVideos.find((video) => video.vid === vid);
      if (existingVideo) {
        return false; // 视频已存在
      }

      // 如果不是新分组，需要调整其他视频的rank值
      if (!isNew) {
        for (const video of albumVideos) {
          if (video.rank >= targetRank) {
            video.rank = video.rank + 1;
          }
        }
      }

      // 添加新视频
      albumVideos.push({ vid, rank: targetRank });

      // 更新分组
      await this.albumGroupRepository.update(targetGroupId, {
        videoCount: albumVideos.length,
        ext: JSON.stringify(albumVideos),
        lastModified: new Date(),
      });

      return true;
    } catch (error) {
      outputLogger.error('插入视频到分组失败', error);
      return false;
    }
  }
}
