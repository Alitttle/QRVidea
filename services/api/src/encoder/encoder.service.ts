import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { InjectRepository } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { Repository } from 'typeorm';
import axios from 'axios';
import { Readable } from 'node:stream';
import ffmpeg from 'fluent-ffmpeg';
import config from '../config';
import { isPrivateDeploy } from '../config/deploy-mode';
import apollo from '../config/runtime-settings';
import { CosService } from '../cos/cos.service';
import { K8sJobService } from '../k8s-job/k8s-job.service';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import { RustfsProvider } from '../storage/rustfs.provider';
import { EncodeQueueService } from './encode-queue.service';
import {
  buildEncodedVideoThumbUrl,
  parseEncodedMp4Dimensions,
} from './encoder-cover.util';
import {
  EncoderDoneCallbackDto,
  EncoderFailDto,
  EncoderProgressDto,
  SpriteDoneCallbackDto,
} from './encoder.dto';
import { EncoderBw } from './encoder.interface';
import {
  UploadVideoQueue,
  Video_Pool,
  VideoPoolEntityFactory,
} from '../video/entity/video_pool.entity';
import { VideoLog } from '../video/entity/video_log.entity';
import { UploadVideoQueueStatus, VideoPoolStatus } from '../common/type';
import {
  ENCODE_TASK_COUNT,
  UPLOAD_ENCODE_LOCK,
  VIDEO_ENCODE_CONTAINER,
  VIDEO_ENCODE_PROGRESS,
} from '../common/redisStaticVal';
import { outputLogger } from '../common/initLogger';
import { Ext } from '../video/type';
import { mergeAntiRecordExtraIntoExt } from '../video/upload-queue-anti-record';
import { applyVideoDurationToExt } from '../video/video-duration.util';
import { parseJson } from '../common/utils';
import { resolveCatatreeForCataid } from '../cata/resolve-catatree';
const ONE_DAY = 24 * 60 * 60;
const encoderConfig = config.encoder;

@Injectable()
export class EncoderService {
  private readonly logger = new Logger(EncoderService.name);

  constructor(
    private readonly k8sJobService: K8sJobService,
    private readonly encodeQueueService: EncodeQueueService,
    private readonly cosService: CosService,
    private readonly storageFactory: StorageProviderFactory,
    private readonly jwtService: JwtService,
    @InjectRedis() private readonly redis: Redis,
    @InjectRepository(UploadVideoQueue, 'polyv')
    private readonly uploadVideoQueueRepository: Repository<UploadVideoQueue>,
    @InjectRepository(VideoLog, 'polyv')
    private readonly videoLogRepository: Repository<VideoLog>,
  ) {}

  /** 上传成功后异步启动编码，不阻塞上传接口 */
  scheduleEncodeAfterUpload(queue: UploadVideoQueue): void {
    if (!encoderConfig.enabled) {
      return;
    }
    void this.runEncodeForQueueItem(queue).catch((error: unknown) => {
      this.logger.error({
        type: 'scheduleEncodeAfterUpload',
        error: error instanceof Error ? error.message : String(error),
        videoPoolId: queue.videoPoolId,
      });
    });
  }

  private async runEncodeForQueueItem(item: UploadVideoQueue): Promise<void> {
    const lockKey = `${UPLOAD_ENCODE_LOCK}:${item.videoPoolId}`;
    const lock = await this.redis.set(lockKey, '1', 'EX', 300, 'NX');
    if (lock !== 'OK') {
      return;
    }
    try {
      await this.startEncodeFromQueue(item);
    } catch (error: unknown) {
      this.logger.error({
        type: 'runEncodeForQueueItem',
        error: error instanceof Error ? error.message : String(error),
        item,
      });
      await this.uploadVideoQueueRepository.update(
        { videoPoolId: item.videoPoolId },
        { status: UploadVideoQueueStatus.FAIL },
      );
    } finally {
      await this.redis.del(lockKey);
    }
  }

  async startEncodeFromQueue(queue: UploadVideoQueue) {
    const sourceUrl = queue.filePath || queue.ossFilePath;
    if (!sourceUrl) {
      throw new Error('missing source url');
    }
    await this.uploadVideoQueueRepository.update(
      { videoPoolId: queue.videoPoolId },
      { status: UploadVideoQueueStatus.PROCESSING },
    );
    await this.ensureVideoPoolProcessing(queue);
    await this.addVideo({
      sourceUrl,
      // 私有桶 ossFilePath 可作二次解析（filePath 公网 URL 无签名）
      ossFilePath: queue.ossFilePath ?? undefined,
      name: queue.title || queue.originalFilename,
      accountId: queue.userid,
      id: queue.videoPoolId,
    });
  }

  async addVideo(options: {
    sourceUrl: string;
    name: string;
    accountId: string;
    id: string;
    failCount?: number;
    index?: number;
    ossFilePath?: string;
  }) {
    const { name, accountId, id, failCount = 0, index = 0 } = options;
    const sourceUrl = await this.resolveSourceUrlForEncode(
      options.sourceUrl,
      options.ossFilePath,
    );
    const token = await this.getToken({ userId: accountId, username: name });
    const lockKey = `${VIDEO_ENCODE_CONTAINER}:lock:${id}`;
    const lock = await this.redis.set(lockKey, '1', 'EX', 1000, 'NX');
    if (lock !== 'OK') {
      return;
    }
    try {
      const videoInfo = await new Promise<ffmpeg.FfprobeData>(
        (resolve, reject) =>
          ffmpeg.ffprobe(sourceUrl, (err, info) => {
            if (err) {
              reject(err instanceof Error ? err : new Error(String(err)));
            } else {
              resolve(info);
            }
          }),
      );
      if (!videoInfo) {
        throw new Error('ffprobe failed');
      }
      await this.saveVideoDurationToExt(
        accountId,
        id,
        videoInfo.format?.duration,
      );
      const videoStream = this.getMaxBitrateStream(videoInfo.streams, 'video');
      if (!videoStream) {
        throw new Error('video stream missing');
      }
      const audioStream = this.getMaxBitrateStream(videoInfo.streams, 'audio');
      const { audioBitrate, sourceVedioBitrate } = this.getBitrate({
        ab: parseInt(String(audioStream?.bit_rate || 0)),
        vb: parseInt(String(videoStream.bit_rate || 0)),
      });
      const tasks = this.getTask({
        sourceVedioBitrate,
        width: videoStream.width,
        height: videoStream.height,
        rotation: videoStream.rotation,
      });
      await this.redis.set(
        `${ENCODE_TASK_COUNT}:${id}`,
        String(tasks.length),
        'EX',
        ONE_DAY,
      );
      await Promise.all(
        tasks.map((task, i) =>
          this.startEncoderJob({
            task,
            videoStream,
            audioBitrate,
            id,
            sourceUrl,
            accountId,
            token,
            failCount,
            duration: videoInfo.format?.duration || 100,
            generateSprite: i === 0 ? 'Y' : 'N',
            index,
          }),
        ),
      );
    } catch (error) {
      console.log('addVideo error', error);
      this.logger.error({
        type: 'addVideo',
        error: error instanceof Error ? error.message : String(error),
        id,
        sourceUrl,
        name,
        accountId,
      });
      await this.uploadVideoQueueRepository.update(
        { videoPoolId: id },
        { status: UploadVideoQueueStatus.FAIL },
      );
    } finally {
      await this.redis.del(lockKey);
    }
  }

  private async startEncoderJob(options: {
    task: EncoderBw;
    videoStream: ffmpeg.FfprobeStream;
    audioBitrate: number;
    id: string;
    sourceUrl: string;
    accountId: string;
    token: string;
    failCount: number;
    duration: number;
    generateSprite: 'Y' | 'N';
    index: number;
  }) {
    const {
      task,
      videoStream,
      audioBitrate,
      id,
      sourceUrl,
      accountId,
      token,
      failCount,
      duration,
      generateSprite,
      index,
    } = options;
    const { codec_name } = videoStream;
    const { bitrate: vedioBitrate, width, height, br } = task;
    const name = `cuplayer-encoder-${this.removeSpecialChar(id)}-${width}-${height}`;
    const exists = await this.redis.sismember(
      `${VIDEO_ENCODE_CONTAINER}:${id}`,
      name,
    );
    if (exists === 1) {
      return;
    }
    await this.redis.sadd(`${VIDEO_ENCODE_CONTAINER}:${id}`, name);
    await this.redis.hset(
      `${VIDEO_ENCODE_PROGRESS}:brmap:${id}`,
      `${width}-${height}`,
      String(br),
    );
    await this.redis.expire(`${VIDEO_ENCODE_PROGRESS}:brmap:${id}`, ONE_DAY);

    if (config.deployMode === 'private') {
      await this.encodeQueueService.enqueue({
        sourceUrl,
        name,
        accountId,
        id,
        failCount,
        index,
        codecName: codec_name || 'h264',
        vedioBitrate,
        audioBitrate,
        width,
        height,
        br,
        token,
        duration,
        generateSprite,
        onlyGenerateSprite: 'N',
        startProgress: '20',
        platform: 'cuplayer',
        toEncode: 'Y',
      });
      outputLogger.info({
        type: 'startEncoderJob',
        mode: 'enqueue',
        id,
        sourceUrl,
        name,
      });
      await this.upsertVideoLogProcessing(id, accountId, br, vedioBitrate);
      return;
    }

    const jobCpu = encoderConfig.jobCpu || '4000m';
    const jobMemory = encoderConfig.jobMemory || '8192Mi';
    const createJobResult = await this.k8sJobService.createJob({
      name,
      reuseKey: 'cuplayer-vod-encoder',
      // 私有化集群无 kingsway:job 节点与 pullimage Secret
      // 用 isPrivateDeploy()：镜像构建时 config.deployMode 会被收窄为 'cloud'，=== 'private' 过不了 tsc
      skipCloudScheduling: isPrivateDeploy(),
      containers: [
        {
          name: 'cuplayer-vod-encoder',
          image: encoderConfig.image,
          env: [
            { name: 'platform', value: 'cuplayer' },
            { name: 'sourceUrl', value: sourceUrl },
            { name: 'codecName', value: codec_name || 'h264' },
            { name: 'vedioBitrate', value: `${vedioBitrate}` },
            { name: 'audioBitrate', value: `${audioBitrate}` },
            { name: 'width', value: `${width}` },
            { name: 'height', value: `${height}` },
            { name: 'sourceName', value: name },
            { name: 'id', value: id },
            { name: 'toEncode', value: 'Y' },
            { name: 'accountId', value: accountId },
            { name: 'token', value: token },
            { name: 'NODE_ENV', value: process.env.NODE_ENV || 'development' },
            { name: 'failCount', value: `${failCount}` },
            { name: 'index', value: `${index}` },
            { name: 'br', value: `${br}` },
            { name: 'startProgress', value: '20' },
            { name: 'duration', value: `${duration}` },
            { name: 'generateSprite', value: generateSprite },
            { name: 'onlyGenerateSprite', value: 'N' },
            { name: 'jobName', value: name },
          ],
          resources: {
            requests: { cpu: jobCpu, memory: jobMemory },
            limits: { cpu: jobCpu, memory: jobMemory },
          },
        },
      ],
    });
    outputLogger.info({
      type: 'startEncoderJob',
      createJobResult,
      id,
      sourceUrl,
      name,
    });
    await this.upsertVideoLogProcessing(id, accountId, br, vedioBitrate);
  }

  async encodeVideoCallback(data: EncoderDoneCallbackDto, userId: string) {
    const jobName = `cuplayer-encoder-${this.removeSpecialChar(data.id)}-${data.width}-${data.height}`;
    await this.redis.srem(`${VIDEO_ENCODE_CONTAINER}:${data.id}`, jobName);
    await this.encodeQueueService.removeRunning(jobName);
    const br = await this.resolveBrFromDimensions(
      data.id,
      data.width,
      data.height,
    );
    // 先落库再删 Job：Foreground 删除会 SIGTERM 编码器，若先删，成功回调可能被打断且状态仍停在「编码中」
    await this.videoLogRepository.update(
      { video_pool_id: data.id, br },
      {
        status: VideoPoolStatus.SUCCESS,
        percent: 100,
        field1: data.url,
        logtime: String(Date.now()),
      },
    );
    await this.mergeEncodedExt(userId, data.id, {
      br,
      url: data.url,
      m3u8Url: this.toM3u8Url(data.url),
      width: data.width,
      height: data.height,
      vedioBitrate: data.vedioBitrate,
      size: data.size,
    });
    const remain = await this.redis.decr(`${ENCODE_TASK_COUNT}:${data.id}`);
    if (remain <= 0) {
      await this.finishEncode(data.id, userId);
    }
    await this.k8sJobService.delJob(jobName);
  }

  async encodeProgress(data: EncoderProgressDto) {
    const redisKey = `${VIDEO_ENCODE_PROGRESS}:${data.id}`;
    const nowProgress = await this.redis.hget(
      redisKey,
      `${data.width}-${data.height}`,
    );
    if (nowProgress && Number(nowProgress) > data.progress) {
      return;
    }
    await this.redis
      .pipeline()
      .hset(redisKey, `${data.width}-${data.height}`, data.progress)
      .expire(redisKey, ONE_DAY)
      .exec();
    const br = await this.resolveBrFromDimensions(
      data.id,
      data.width,
      data.height,
    );
    await this.videoLogRepository.update(
      { video_pool_id: data.id, br },
      {
        percent: Math.floor(data.progress),
        status: VideoPoolStatus.PROCESSING,
      },
    );
  }

  async encodeFail(data: EncoderFailDto, userId: string) {
    outputLogger.error({ type: 'encode-fail', data });
    const jobName = `cuplayer-encoder-${this.removeSpecialChar(data.id)}-${data.width}-${data.height}`;
    await this.encodeQueueService.removeRunning(jobName);
    if (data.failCount >= 3) {
      await this.uploadVideoQueueRepository.update(
        { videoPoolId: data.id },
        { status: UploadVideoQueueStatus.FAIL },
      );
      await this.updateVideoPoolStatus(userId, data.id, VideoPoolStatus.FAIL);
      return;
    }
    await this.addVideo({
      sourceUrl: data.sourceUrl,
      name: data.name,
      accountId: userId,
      id: data.id,
      failCount: data.failCount,
    });
  }

  async spriteDone(data: SpriteDoneCallbackDto) {
    const queue = await this.uploadVideoQueueRepository.findOne({
      where: { videoPoolId: data.id },
    });
    if (!queue) {
      return;
    }
    const videoPoolRepo = VideoPoolEntityFactory.getRepository(queue.userid);
    const videoPool = await videoPoolRepo.findOne({
      where: { video_pool_id: data.id },
    });
    if (!videoPool?.ext) {
      return;
    }
    const ext = parseJson(videoPool.ext) as Ext | null;
    if (!ext) {
      return;
    }
    ext.progressImage = data.url;
    ext.first_image = data.url;
    await videoPoolRepo.update(
      { video_pool_id: data.id },
      { ext: JSON.stringify(ext) },
    );
    if (data.toDelJob === 'Y') {
      await this.redis.srem(
        `${VIDEO_ENCODE_CONTAINER}:${data.id}`,
        data.jobName,
      );
      await this.encodeQueueService.removeRunning(data.jobName);
      await this.k8sJobService.delJob(data.jobName);
    }
  }

  private async finishEncode(videoPoolId: string, userId: string) {
    await this.updateVideoCover(userId, videoPoolId);
    await this.uploadVideoQueueRepository.update(
      { videoPoolId },
      { status: UploadVideoQueueStatus.SUCCESS },
    );
    await this.updateVideoPoolStatus(
      userId,
      videoPoolId,
      VideoPoolStatus.WAITING_REVIEW,
    );
    await this.redis.del(
      `${VIDEO_ENCODE_PROGRESS}:${videoPoolId}`,
      `${ENCODE_TASK_COUNT}:${videoPoolId}`,
    );
  }

  /** 编码完成后截取首帧并写入 ext（云端上传静态桶；私有化写 nginx-vod thumb URL） */
  private async updateVideoCover(userId: string, videoPoolId: string) {
    const encoded = await this.getMaxResolutionEncodedUrl(videoPoolId);
    if (!encoded) {
      return;
    }
    if (config.deployMode === 'private') {
      await this.updatePrivateVideoCover(userId, videoPoolId, encoded);
      return;
    }
    const thumbUrl = buildEncodedVideoThumbUrl(encoded.url, encoded.width, {
      domains: config.wangsuConfig.vodDomains,
    });
    let thumbStream: Readable | undefined;
    try {
      const response = await axios.get<Readable>(thumbUrl, {
        responseType: 'stream',
        timeout: 30_000,
      });
      thumbStream = response.data;
      if (!thumbStream) {
        return;
      }
      const coverUrl = await this.cosService.uploadVodCoverImage(
        userId,
        videoPoolId,
        thumbStream,
      );
      if (!coverUrl) {
        return;
      }
      await this.saveVideoCoverToExt(userId, videoPoolId, coverUrl);
    } catch (error) {
      thumbStream?.destroy();
      this.logger.error({
        type: 'updateVideoCover',
        error: error instanceof Error ? error.message : String(error),
        videoPoolId,
        thumbUrl,
      });
    }
  }

  /**
   * 私有化：用 nginx-vod `vod thumb` 生成封面。
   * - 集群内地址探测截帧是否可用
   * - ext 写入浏览器可达的 VOD_HLS_DOMAIN thumb URL（material 桶私有，裸 URL 不可用）
   */
  private async updatePrivateVideoCover(
    userId: string,
    videoPoolId: string,
    encoded: { url: string; width: number; height: number },
  ) {
    const internalBase =
      config.vodHlsInternalDomain ||
      config.vodHlsDomain ||
      'http://nginx-vod:8080';
    const publicBase = config.vodHlsDomain || 'http://127.0.0.1:30090';
    const probeUrl = buildEncodedVideoThumbUrl(encoded.url, encoded.width, {
      hlsBaseUrl: internalBase,
    });
    const coverUrl = buildEncodedVideoThumbUrl(encoded.url, encoded.width, {
      hlsBaseUrl: publicBase,
    });
    try {
      const response = await axios.get(probeUrl, {
        responseType: 'arraybuffer',
        timeout: 30_000,
        validateStatus: (status) => status === 200,
      });
      const bytes = response.data as ArrayBuffer;
      if (!bytes || bytes.byteLength < 100) {
        throw new Error(`empty thumb body from ${probeUrl}`);
      }
      await this.saveVideoCoverToExt(userId, videoPoolId, coverUrl);
    } catch (error) {
      this.logger.error({
        type: 'updateVideoCover',
        error: error instanceof Error ? error.message : String(error),
        videoPoolId,
        probeUrl,
        coverUrl,
      });
    }
  }

  private async getMaxResolutionEncodedUrl(
    videoPoolId: string,
  ): Promise<{ url: string; width: number; height: number } | null> {
    const logs = await this.videoLogRepository.find({
      where: {
        video_pool_id: videoPoolId,
        status: VideoPoolStatus.SUCCESS,
      },
    });
    let best: { url: string; width: number; height: number } | null = null;
    for (const log of logs) {
      if (!log.field1) {
        continue;
      }
      const dimensions = parseEncodedMp4Dimensions(log.field1);
      if (!dimensions) {
        continue;
      }
      if (!best || dimensions.width > best.width) {
        best = { url: log.field1, ...dimensions };
      }
    }
    return best;
  }

  private async saveVideoDurationToExt(
    userId: string,
    videoPoolId: string,
    rawSeconds: unknown,
  ) {
    const repo = VideoPoolEntityFactory.getRepository(userId);
    const videoPool = await repo.findOne({
      where: { video_pool_id: videoPoolId },
    });
    if (!videoPool) {
      return;
    }
    const ext =
      (parseJson(videoPool.ext || '{}') as unknown as Ext) || ({} as Ext);
    if (!applyVideoDurationToExt(ext, rawSeconds)) {
      return;
    }
    await repo.update(
      { video_pool_id: videoPoolId },
      {
        ext: JSON.stringify(ext),
        lmodify: String(Date.now()),
      },
    );
  }

  private async saveVideoCoverToExt(
    userId: string,
    videoPoolId: string,
    coverUrl: string,
  ) {
    const repo = VideoPoolEntityFactory.getRepository(userId);
    const videoPool = await repo.findOne({
      where: { video_pool_id: videoPoolId },
    });
    if (!videoPool) {
      return;
    }
    const ext =
      (parseJson(videoPool.ext || '{}') as unknown as Ext) || ({} as Ext);
    ext.coverimage = coverUrl;
    ext.first_image = coverUrl;
    ext.first_image_b = coverUrl;
    await repo.update(
      { video_pool_id: videoPoolId },
      {
        ext: JSON.stringify(ext),
        lmodify: String(Date.now()),
      },
    );
  }

  private async ensureVideoPoolProcessing(queue: UploadVideoQueue) {
    const repo = VideoPoolEntityFactory.getRepository(queue.userid);
    const exists = await repo.exists({
      where: { video_pool_id: queue.videoPoolId },
    });
    if (exists) {
      await repo.update(
        { video_pool_id: queue.videoPoolId },
        {
          status: VideoPoolStatus.PROCESSING,
          lmodify: String(Date.now()),
        },
      );
      return;
    }
    const now = Date.now();
    const ext: Partial<Ext> = {
      video_pool_id: queue.videoPoolId,
      uploadIp: queue.clientIp,
      luping: queue.luping || '0',
      storage_type: queue.storage_type || 'ab',
      source_file: queue.ossFilePath || '',
      source_filesize: Number(queue.filesize) || 0,
    };
    mergeAntiRecordExtraIntoExt(ext as Record<string, unknown>, queue.extra);
    const pool = new Video_Pool();
    pool.video_pool_id = queue.videoPoolId;
    pool.userid = queue.userid;
    pool.title = queue.title;
    pool.describ = queue.describ;
    pool.tag = queue.tag;
    pool.cataid = queue.cataid;
    pool.catatree = await resolveCatatreeForCataid(queue.userid, queue.cataid);
    pool.status = VideoPoolStatus.PROCESSING;
    pool.ptime = String(now);
    pool.lmodify = String(now);
    pool.size = queue.filesize;
    pool.storage_type = queue.storage_type || 'ab';
    pool.field1 = queue.source || '';
    pool.ext = JSON.stringify(ext);
    await repo.save(pool);
  }

  private async mergeEncodedExt(
    userId: string,
    videoPoolId: string,
    payload: {
      br: number;
      url: string;
      m3u8Url: string;
      width: number;
      height: number;
      vedioBitrate: number;
      size: number;
    },
  ) {
    const repo = VideoPoolEntityFactory.getRepository(userId);
    const videoPool = await repo.findOne({
      where: { video_pool_id: videoPoolId },
    });
    if (!videoPool) {
      return;
    }
    const ext =
      (parseJson(videoPool.ext || '{}') as unknown as Ext) || ({} as Ext);
    const resolutions = (
      ext.resolution ? String(ext.resolution).split(',') : []
    ).filter(Boolean);
    const outBrs = (ext.out_br ? String(ext.out_br).split(',') : []).filter(
      Boolean,
    );
    const resolution = `${payload.width}x${payload.height}`;
    resolutions[payload.br - 1] = resolution;
    outBrs[payload.br - 1] = String(payload.vedioBitrate);
    ext.resolution = resolutions.join(',');
    ext.out_br = outBrs.join(',');
    this.assignBitrateLinks(ext, payload.br, payload.url, payload.m3u8Url);
    const highest = this.highestBitrateLink(ext);
    ext.default_videolink = highest?.mp4 || payload.url;
    ext.default_hls_videolink =
      highest?.m3u8 ||
      payload.m3u8Url ||
      ext.default_hls_videolink ||
      payload.url;
    ext.my_br = highest ? String(highest.br) : String(payload.br);
    if (payload.br === 1) {
      ext.filesize1 = payload.size;
    } else if (payload.br === 2) {
      ext.filesize2 = payload.size;
    } else if (payload.br === 3) {
      ext.filesize3 = payload.size;
    }
    await repo.update(
      { video_pool_id: videoPoolId },
      {
        ext: JSON.stringify(ext),
        lmodify: String(Date.now()),
      },
    );
  }

  private assignBitrateLinks(
    ext: Ext,
    br: number,
    mp4Url: string,
    m3u8Url: string,
  ) {
    if (br === 1) {
      ext.mp4_link1 = mp4Url;
      ext.m3u8_link1 = m3u8Url;
      return;
    }
    if (br === 2) {
      ext.mp4_link2 = mp4Url;
      ext.m3u8_link2 = m3u8Url;
      return;
    }
    if (br === 3) {
      ext.mp4_link3 = mp4Url;
      ext.m3u8_link3 = m3u8Url;
    }
  }

  private highestBitrateLink(
    ext: Ext,
  ): { br: number; mp4: string; m3u8: string } | null {
    const links = [
      { br: 3, mp4: ext.mp4_link3, m3u8: ext.m3u8_link3 },
      { br: 2, mp4: ext.mp4_link2, m3u8: ext.m3u8_link2 },
      { br: 1, mp4: ext.mp4_link1, m3u8: ext.m3u8_link1 },
    ];
    return links.find((item) => item.mp4) ?? null;
  }

  private toM3u8Url(url: string): string {
    if (!url) {
      return url;
    }
    if (url.endsWith('.m3u8')) {
      return url;
    }
    let hlsUrl = url;
    if (config.deployMode === 'private' && config.vodHlsDomain) {
      // 私有化：将 mp4 公网 URL 映射到 nginx-vod 域名，保留 path
      try {
        const parsed = new URL(hlsUrl);
        const base = config.vodHlsDomain.replace(/\/$/, '');
        hlsUrl = `${base}${parsed.pathname}`;
      } catch {
        // keep original
      }
    } else if (hlsUrl.includes('://video.kingswayvideo.com/')) {
      hlsUrl = hlsUrl.replace(
        '://video.kingswayvideo.com/',
        '://video-hls.kingswayvideo.com/',
      );
    }
    if (hlsUrl.endsWith('.mp4')) {
      return `${hlsUrl}/index.m3u8`;
    }
    return hlsUrl;
  }

  private async upsertVideoLogProcessing(
    videoPoolId: string,
    userId: string,
    br: number,
    bitrate: number,
  ) {
    const exists = await this.videoLogRepository.exists({
      where: { video_pool_id: videoPoolId, br },
    });
    const now = Date.now();
    if (exists) {
      await this.videoLogRepository.update(
        { video_pool_id: videoPoolId, br },
        {
          status: VideoPoolStatus.PROCESSING,
          percent: 0,
          userid: userId,
          ptime: String(now),
        },
      );
      return;
    }
    const log = new VideoLog();
    log.video_pool_id = videoPoolId;
    log.br = br;
    log.userid = userId;
    log.status = VideoPoolStatus.PROCESSING;
    log.percent = 0;
    log.ptime = String(now);
    log.definition = `${bitrate}k`;
    log.storage_type = 'ab';
    await this.videoLogRepository.save(log);
  }

  private async updateVideoPoolStatus(
    userId: string,
    videoPoolId: string,
    status: VideoPoolStatus,
  ) {
    const repo = VideoPoolEntityFactory.getRepository(userId);
    await repo.update(
      { video_pool_id: videoPoolId },
      { status, lmodify: String(Date.now()) },
    );
  }

  private async resolveBrFromDimensions(
    videoPoolId: string,
    width: number,
    height: number,
  ): Promise<number> {
    const key = `${VIDEO_ENCODE_PROGRESS}:brmap:${videoPoolId}`;
    const cached = await this.redis.hget(key, `${width}-${height}`);
    if (cached) {
      return Number(cached);
    }
    const logs = await this.videoLogRepository.find({
      where: { video_pool_id: videoPoolId },
    });
    if (logs.length === 1) {
      return logs[0].br;
    }
    return 1;
  }

  private getTask(options: {
    sourceVedioBitrate: number;
    width?: number;
    height?: number;
    rotation?: string | number;
  }): EncoderBw[] {
    let { sourceVedioBitrate } = options;
    const rotation = parseInt(String(options.rotation || 0));
    if (rotation && Math.abs(Math.ceil(rotation / 90)) % 2 === 1) {
      const { width, height } = options;
      options.width = height;
      options.height = width;
    }
    const { width, height } = options;
    const [bw1, bw2, bw3] = encoderConfig.bwDefault;
    const firstBound = (bw2.bitrate + bw1.bitrate) / 2;
    const secondBound = (bw3.bitrate + bw2.bitrate) / 2;
    const list: EncoderBw[] = [];
    if (sourceVedioBitrate < firstBound) {
      if (sourceVedioBitrate < encoderConfig.vedioBitRateLimit.min) {
        sourceVedioBitrate = encoderConfig.vedioBitRateLimit.min;
      }
      list.push({ ...bw1, bitrate: sourceVedioBitrate });
    } else if (sourceVedioBitrate < secondBound) {
      list.push({ ...bw1 });
      list.push({ ...bw2, bitrate: sourceVedioBitrate });
    } else {
      list.push({ ...bw1 });
      list.push({ ...bw2 });
      if (sourceVedioBitrate < bw3.bitrate) {
        list.push({ ...bw3, bitrate: sourceVedioBitrate });
      } else {
        list.push({ ...bw3 });
      }
    }
    if (width && height) {
      if (list.length === 1) {
        list[0].height = Math.min(bw3.height, height);
      }
      return list
        .map((v) => {
          v.width = Math.ceil((v.height * width) / height);
          if (v.width % 2 === 1) {
            v.width -= 1;
          }
          return v;
        })
        .sort((a, b) => a.width - b.width);
    }
    return list.sort((a, b) => a.width - b.width);
  }

  private getBitrate(options: { ab: number; vb: number }) {
    const { ab, vb } = options;
    const sourceAudioBitrate = Math.floor((ab || 0) / 1000);
    const audioBitrate = Math.min(
      Math.max(sourceAudioBitrate, encoderConfig.audioBitRateLimit.min),
      encoderConfig.audioBitRateLimit.max,
    );
    const sourceVedioBitrate = Math.floor(vb / 1000);
    return { sourceAudioBitrate, audioBitrate, sourceVedioBitrate };
  }

  private getMaxBitrateStream(
    streams: ffmpeg.FfprobeData['streams'],
    type: 'video' | 'audio',
  ) {
    const arr = streams
      .filter((stream) => stream.codec_type === type)
      .filter((stream) => stream.bit_rate)
      .filter((stream) => typeof stream.bit_rate === 'number');
    if (arr.length > 1) {
      return arr.reduce((prev, current) =>
        prev.bit_rate && current.bit_rate && prev.bit_rate > current.bit_rate
          ? prev
          : current,
      );
    }
    return arr[0] || null;
  }

  private normalizeSourceUrl(sourceUrl: string) {
    if (sourceUrl.startsWith('http')) {
      return sourceUrl;
    }
    const aliyun = apollo.getAliyunSetting();
    return `https://${aliyun.definedDomain}/${sourceUrl.replace(/^\//, '')}`;
  }

  /**
   * 私有化 RustFS 桶为 private，裸 http://127.0.0.1:30900/... 会 403；
   * 转为内网 endpoint 的预签名 GET，供本机 ffprobe / 下游拉流。
   */
  private async resolveSourceUrlForEncode(
    sourceUrl: string,
    ossFilePath?: string,
  ): Promise<string> {
    const normalized = this.normalizeSourceUrl(sourceUrl);
    if (config.deployMode !== 'private') {
      return normalized;
    }
    const provider = this.storageFactory.getProvider();
    if (!(provider instanceof RustfsProvider)) {
      return normalized;
    }
    for (const candidate of [normalized, sourceUrl, ossFilePath || '']) {
      if (!candidate) continue;
      const parsed = provider.parseObjectRef(candidate);
      if (parsed) {
        return provider.presignGet(parsed);
      }
    }
    return normalized;
  }

  async getToken(user: { userId: string; username: string }) {
    const payload = {
      username: user.username,
      userId: user.userId,
      role: 'manager',
      jwtType: 'internal',
    };
    const token = this.jwtService.sign(payload, {
      secret: config.jwtConfig.secret,
    });
    await this.redis.set(token, JSON.stringify(payload), 'EX', ONE_DAY);
    return token;
  }

  private removeSpecialChar(str: string) {
    return str.replace(/\/|\+|=/g, '').toLowerCase();
  }
}
