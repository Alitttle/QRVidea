import ffmpeg from 'fluent-ffmpeg';
import * as path from 'path';
import sharp from 'sharp';
import logger from './log';
import * as fs from 'fs';
import { uploadImage } from './cos';
import axios from 'axios';
import config from './config';
import { TOKEN, JOB_NAME, ONLY_GENERATE_SPRITE } from './constants';

// const str = 'https://video-source.kingswayvideo.com/101160411447946835957/vod/video/3igbkaebw3.mp4';
// 1280
// 720

// 默认图片宽度
const DEFAULT_WIDTH = 160;
// 截图间隔时间
const INTERVAL_TIME = 2;
// 截图最大数量
const MAX_COUNT = 200;
// 雪碧图每行图片数量
const ROW_COUNT = 50;

// generateSpritePicture({ videoPath: str, width: 1280, height: 720, duration: 18, id: '3igbkaebw3' }).then(console.log);

/**
 * 生成雪碧图
 * @param options 
 */
export async function generateSpritePicture(options: { id: string, videoPath: string, width: number, height: number, duration: number }) {
  const { folder, count, width, height } = await generateThumbnails(options);
  // 获取folder下所有图片
  const files = fs.readdirSync(folder).sort((a, b) => {
    return Number(a.split('-')[1].replace('.png', '')) - Number(b.split('-')[1].replace('.png', ''));
  });

  const scritePictureUrl = path.resolve(folder, `scritePicture.jpg`);
  // 合成图片
  await sharp({ // 创建画板
    create: {
      width: width * (count < ROW_COUNT ? count : ROW_COUNT), // 画板宽度
      height: height * Math.ceil(count / ROW_COUNT), // 画板高度
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 } // 画板背景色
    },
  })
    .composite(files.map((name, i) => ({
      input: path.resolve(folder, name), // 根据地址项目中要能够找到该路径的图片
      left: (i % ROW_COUNT) * width,
      top: Math.floor(i / ROW_COUNT) * height,
    })))
    .toFile(scritePictureUrl);
  // 上传图片
  const url = await uploadImage(options.id, scritePictureUrl)
  // 删除截图
  fs.rmSync(folder, { recursive: true });
  // 同步雪碧图信息到服务端
  await scriteDone({ id: options.id, width, height, url, count, rowCount: ROW_COUNT, duration: options.duration });
  logger.info({ type: 'spritePicture', message: `生成雪碧图成功`, url, width, height, count });
  return { url, width, height, count };
}

/**
 * 生成缩略图
 * @param options 
 * @returns 
 */
function generateThumbnails(options: { videoPath: string, width: number, height: number, duration: number }) {
  const { videoPath, duration } = options;
  const width = DEFAULT_WIDTH;
  let height = Math.floor(DEFAULT_WIDTH * options.height / options.width);
  // height 不能为奇数
  if (height % 2 === 1) {
    height += 1;
  }
  const count = Math.min(Math.ceil(duration / INTERVAL_TIME), MAX_COUNT);

  return new Promise<{ folder: string, count: number, width: number, height: number }>(resolve => {
    const folder = path.resolve(__dirname, './source/thumbnails');
    ffmpeg(videoPath).thumbnails({
      count,
      filename: 'thumbnail-%s.png',
      size: `${width}x${height}`,
      folder,
    }).on('end', () => {
      logger.info({ type: 'thumbnails', message: `生成缩略图成功` });
      resolve({ folder, count, width, height });
    });
  });
}

function scriteDone(options: {
  id: string, width: number, height: number, url: string, count: number, rowCount: number, duration: number
}) {
  return axios.post(config.spriteDoneUrl, { ...options, jobName: JOB_NAME, toDelJob: ONLY_GENERATE_SPRITE ? 'Y' : 'N' }, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
    },
  }).then(res => {
    logger.info({ type: 'syncEncoderFail', data: res.data });
  }).catch(err => {
    logger.error({ type: 'syncEncoderFail', err, options });
  });
}