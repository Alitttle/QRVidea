/**
 * D13 契约测试 —— 小程序上传登记的 `uploadType` 复用现成 **218**，PC 路径仍为 **201**
 *
 * 对应 docs/execution-plan.md §10.1 与 CONTEXT.md D13：
 *  - 小程序（手机版 PostObject 直传）登记 `POST /video/upload` 时 `uploadType = 218`
 *    = `UPLOAD_API_VOD_MINIAPP_SDK`（vod-core 里的 value 是 `vod_miniapp_sdk_v1`，"小程序上传sdk"）；
 *  - **PC 路径仍是 201** = `UPLOAD_WEB_ALIYUN_CHUNK`（不传端来源 = PC，既有行为一字不变）；
 *  - **不新增枚举、不改 vod-core** → 断言里**不得出现 220 或任何新值**（Operator 已定）；
 *  - node `src/common/type.ts` 只是**手抄镜像**，权威源是
 *    `vod-core/src/main/java/net/polyv/enumeration/UploadType.java`（DB 存数字 index，
 *    点播侧靠 `getIndexByValue` 反查）→ 镜像必须带注释指向权威源。
 *
 * 为什么这条要测：`upload_video_queue.uploadType` 是排查「视频从哪个端传的」的**唯一字段**，
 * 客户端自报、只进 queue 不进 video_pool；小程序若沿用 201，端来源从此失真（教训第 22 条）。
 *
 * 端来源的传输契约（实现已定，小程序侧必须一致）：
 * `POST /video/upload` 的 body 增加可选字段 **`uploadClient: 'applet' | 'web'`**（不传按 `web` 算）。
 */
import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UploadType } from '../common/type';
import {
  UPLOAD_TYPE_BY_CLIENT,
  UploadClient,
  resolveUploadTypeByClient,
} from '../common/enums/upload-client.enum';
import { UploadVideoDto } from './dto/video.dto';
import { VideoService } from './video.service';

const typeSource = readFileSync(join(__dirname, '../common/type.ts'), 'utf8');
const videoServiceSource = readFileSync(join(__dirname, 'video.service.ts'), 'utf8');

/** 权威源里的常量值（vod-core UploadType.java，不在本仓 → 用字面量锁死，见文件头） */
const AUTHORITATIVE_VOD_MINIAPP_SDK = 218;
const AUTHORITATIVE_WEB_ALIYUN_CHUNK = 201;

const PIPE_OPTIONS = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
};

const numericValues = (): number[] =>
  Object.values(UploadType).filter((value): value is number => typeof value === 'number');

describe('D13 ①：node 镜像枚举里的 218 与权威源一致', () => {
  it('UPLOAD_API_VOD_MINIAPP_SDK 存在且值为 218（权威源：vod-core 的 UploadType.java）', () => {
    expect(UploadType.UPLOAD_API_VOD_MINIAPP_SDK).toBe(AUTHORITATIVE_VOD_MINIAPP_SDK);
    expect(UploadType.UPLOAD_API_VOD_MINIAPP_SDK).toBe(218);
    // 反查也要对得上（DB 只存数字 index，排查时靠数字反查名字）
    expect(UploadType[218]).toBe('UPLOAD_API_VOD_MINIAPP_SDK');
  });

  it('PC 网页的 201（UPLOAD_WEB_ALIYUN_CHUNK）没有被改动', () => {
    expect(UploadType.UPLOAD_WEB_ALIYUN_CHUNK).toBe(AUTHORITATIVE_WEB_ALIYUN_CHUNK);
    expect(UploadType.UPLOAD_WEB_ALIYUN_CHUNK).toBe(201);
    expect(UploadType[201]).toBe('UPLOAD_WEB_ALIYUN_CHUNK');
  });

  it('没有新增枚举值：220 不存在，218 也没有被重复占用（D13：不新增、不改 vod-core）', () => {
    const values = numericValues();

    expect(values).not.toContain(220);
    expect(values).not.toContain(221);
    // 阿里云段（200-299）里 218 只有一个成员占用
    expect(values.filter((value) => value === AUTHORITATIVE_VOD_MINIAPP_SDK)).toHaveLength(1);
    // 200-219 是 vod-core 已占满的段，镜像里不得冒出新的
    const aliyunSegment = values.filter((value) => value >= 200 && value <= 299);
    expect(Math.max(...aliyunSegment.filter((value) => value < 298))).toBeLessThanOrEqual(219);
  });

  it('镜像枚举的注释指向权威源（只在这里加值 = 白加，点播侧 getIndexByValue 认不出）', () => {
    expect(typeSource).toMatch(/vod-core/);
    expect(typeSource).toMatch(/UploadType\.java/);
    // 218 那一条要写清 value 名，便于与 vod-core 对账
    const block218 = typeSource.slice(
      Math.max(0, typeSource.indexOf('UPLOAD_API_VOD_MINIAPP_SDK') - 600),
      typeSource.indexOf('UPLOAD_API_VOD_MINIAPP_SDK'),
    );
    expect(block218).toMatch(/vod_miniapp_sdk_v1/);
  });
});

describe('D13 ②：端来源 → uploadType 的映射（小程序 218 / PC 201）', () => {
  it('applet → 218，web → 201', () => {
    expect(resolveUploadTypeByClient(UploadClient.APPLET)).toBe(218);
    expect(resolveUploadTypeByClient(UploadClient.WEB)).toBe(201);
    expect(UPLOAD_TYPE_BY_CLIENT[UploadClient.APPLET]).toBe(
      UploadType.UPLOAD_API_VOD_MINIAPP_SDK,
    );
    expect(UPLOAD_TYPE_BY_CLIENT[UploadClient.WEB]).toBe(
      UploadType.UPLOAD_WEB_ALIYUN_CHUNK,
    );
  });

  it('不传 / 传空 / 传未知端 → 一律按 PC 算（201），既有调用方行为不变', () => {
    for (const input of [undefined, null, '', 'ios', 'android', 'unknown', 218]) {
      expect(resolveUploadTypeByClient(input as never)).toBe(201);
    }
  });

  it('字符串字面量与枚举等价（小程序传的是 JSON 字符串 "applet"）', () => {
    expect(resolveUploadTypeByClient('applet')).toBe(218);
    expect(resolveUploadTypeByClient('web')).toBe(201);
    expect(UploadClient.APPLET).toBe('applet');
    expect(UploadClient.WEB).toBe('web');
  });
});

describe('D13 ③：POST /video/upload 的入参契约（uploadClient 可选，不传即 PC）', () => {
  const videos = [
    { title: '测试视频', filename: 'a.mp4', size: 1024 * 1024 },
  ] as UploadVideoDto['videos'];

  it('小程序登记：带 uploadClient="applet" 通过校验', async () => {
    const dto = plainToInstance(UploadVideoDto, { videos, uploadClient: 'applet' });

    await expect(validate(dto, PIPE_OPTIONS)).resolves.toHaveLength(0);
    expect(dto.uploadClient).toBe(UploadClient.APPLET);
  });

  it('PC 登记：不带 uploadClient 也通过校验（既有请求体一字不改）', async () => {
    const dto = plainToInstance(UploadVideoDto, { videos });

    await expect(validate(dto, PIPE_OPTIONS)).resolves.toHaveLength(0);
    expect(dto.uploadClient).toBeUndefined();
  });

  it('非法端来源被拒（不能让调用方随便塞一个值把统计写脏）', async () => {
    const dto = plainToInstance(UploadVideoDto, { videos, uploadClient: 'smart-tv' });

    const errors = await validate(dto, PIPE_OPTIONS);

    expect(errors.map((error) => error.property)).toContain('uploadClient');
  });
});

describe('D13 ④：上传登记落库的 uploadType（可观测结果）', () => {
  const GB = 1024 * 1024 * 1024;

  const buildService = () => {
    const service = Object.create(VideoService.prototype) as VideoService;
    const uploadVideoQueueRepository = {
      exists: jest.fn().mockResolvedValue(false),
      save: jest.fn().mockResolvedValue([]),
    };
    (service as any).userRepository = {
      findOne: jest.fn().mockResolvedValue({ userId: 'cc-user-1', packagetypeId: 3 }),
    };
    (service as any).userResourceAvailableService = {
      getSpaceItemStateByUserId: jest.fn().mockResolvedValue({
        getDisplayTotalAvailable: () => 100 * GB,
        isNoAmountAndOutOfAvailable: () => false,
      }),
    };
    (service as any).uploadVideoQueueRepository = uploadVideoQueueRepository;
    (service as any).redis = { zadd: jest.fn().mockResolvedValue(1) };
    jest.spyOn(service, 'isHaveStorage').mockReturnValue(true);
    jest.spyOn(service, 'generateVideoPoolId').mockReturnValue('test-pool-id');
    return { service, uploadVideoQueueRepository };
  };

  const savedTasks = (repo: { save: jest.Mock }) =>
    (repo.save.mock.calls[0]?.[0] ?? []) as Array<{ uploadType: number }>;

  const upload = (service: VideoService, body: UploadVideoDto) =>
    service.uploadVideo({
      user: { userid: 'user-1', ccUserId: 'cc-user-1' } as never,
      body,
      ip: '127.0.0.1',
    });

  it('小程序登记（uploadClient=applet）→ upload_video_queue.uploadType = 218', async () => {
    const { service, uploadVideoQueueRepository } = buildService();

    const result = await upload(service, {
      videos: [{ title: '手机拍的视频', filename: 'a.mp4', size: 10 * 1024 * 1024 }],
      uploadClient: UploadClient.APPLET,
    } as UploadVideoDto);

    expect(result.success).toBe(true);
    expect(savedTasks(uploadVideoQueueRepository)).toEqual([
      expect.objectContaining({ uploadType: 218 }),
    ]);
  });

  it('PC 登记（不传 uploadClient）→ uploadType 仍是 201（既有行为不变）', async () => {
    const { service, uploadVideoQueueRepository } = buildService();

    await upload(service, {
      videos: [{ title: 'PC 上传的视频', filename: 'a.mp4', size: 10 * 1024 * 1024 }],
    } as UploadVideoDto);

    expect(savedTasks(uploadVideoQueueRepository)).toEqual([
      expect.objectContaining({ uploadType: 201 }),
    ]);
  });

  it('显式传 web → 201', async () => {
    const { service, uploadVideoQueueRepository } = buildService();

    await upload(service, {
      videos: [{ title: 'PC 上传的视频', filename: 'a.mp4', size: 10 * 1024 * 1024 }],
      uploadClient: UploadClient.WEB,
    } as UploadVideoDto);

    expect(savedTasks(uploadVideoQueueRepository)).toEqual([
      expect.objectContaining({ uploadType: 201 }),
    ]);
  });

  it('一次登记多个视频 → 每条都是 218（端来源是请求级的，不是单文件级的）', async () => {
    const { service, uploadVideoQueueRepository } = buildService();

    await upload(service, {
      videos: [
        { title: '视频1', filename: 'a.mp4', size: 1024 },
        { title: '视频2', filename: 'b.mp4', size: 2048 },
      ],
      uploadClient: UploadClient.APPLET,
    } as UploadVideoDto);

    const tasks = savedTasks(uploadVideoQueueRepository);
    expect(tasks).toHaveLength(2);
    expect(tasks.every((task) => task.uploadType === 218)).toBe(true);
  });

  it('两条登记路径（新上传 / 替换视频）都用端来源算出的值，没有哪条写死 201', () => {
    // uploadVideo 里按 body.uploadClient 解析一次，再分别传给 uploadNewVideo / replaceVideo
    expect(videoServiceSource).toMatch(/resolveUploadTypeByClient\(body\.uploadClient\)/);
    // 写死 `uploadType: UploadType.UPLOAD_WEB_ALIYUN_CHUNK` 的赋值必须为 0；
    // 201 只允许作为「不传端来源时按 PC 算」的默认值出现
    const hardcoded =
      videoServiceSource.match(/uploadType\s*[:=]\s*UploadType\.UPLOAD_WEB_ALIYUN_CHUNK/g) ?? [];
    const asDefault =
      videoServiceSource.match(
        /options\.uploadType\s*\?\?\s*UploadType\.UPLOAD_WEB_ALIYUN_CHUNK/g,
      ) ?? [];

    expect(hardcoded).toHaveLength(0);
    expect(asDefault.length).toBeGreaterThanOrEqual(2); // uploadNewVideo + replaceVideo
  });
});
