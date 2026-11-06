import ffmpeg from 'fluent-ffmpeg';
import { PROJECT_ID, FOLDER_ID, HEIGHT, MP4_URLS, MUSIC_URL, MUSIC_VOLUME, TOKEN, USER_ID, WIDTH, QUALITY } from './constants';
import path from 'path';
import fs from 'fs';
import { sourceConfig, uploadFile } from './cos';
import https from 'https';
import axios from 'axios';
import config from './config';
import logger from './log';
import { v1 as uuid } from 'uuid';

// "@ffmpeg-installer/ffmpeg": "^1.0.20"
// 添加内存监控
const formatMemorySize = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

const monitorMemory = () => {
  const used = process.memoryUsage();
  logger.info({
    message: '内存使用情况',
    heapTotal: formatMemorySize(used.heapTotal),
    heapUsed: formatMemorySize(used.heapUsed),
    rss: formatMemorySize(used.rss)
  });
};

export const startMergeVideo = async () => {
  try {
    // 定期监控内存
    setInterval(monitorMemory, 5000);
    logger.info('参数:', { PROJECT_ID, FOLDER_ID, MP4_URLS, MUSIC_URL, MUSIC_VOLUME, TOKEN, USER_ID, WIDTH, HEIGHT })
    logger.info('开始执行【startMergeVideo】');

    const outputUrl = path.resolve(__dirname, `./output.mp4`);

    const localUrls: string[] = [];
    const downloadList: boolean[] = [];

    await Promise.all(MP4_URLS.map(async (url, index) => {
      const localUrl = path.resolve(__dirname, `./${url.split('/').pop()}`);
      const status = await downloadFile(url, localUrl);
      localUrls[index] = localUrl;
      downloadList.push(status)
    }))

    const downloadSuccess = localUrls.every(url => url && fs.existsSync(url))
    const downloadListVerify = downloadList.every(status => status)
    if (!downloadSuccess || !downloadListVerify) {
      throw {
        msg: '视频下载失败，请检查网络连接或源视频地址',
        PROJECT_ID,
        MP4_URLS,
        localUrls
      }
    }

    logger.info('视频下载完成，开始合并视频...')

    const text = localUrls.map(url => `file '${url}'`).join('\n')
    const fileUrl = path.resolve(__dirname, './file.txt');
    fs.writeFileSync(fileUrl, text)

    logger.info('localUrls', localUrls)
    logger.info('fileUrl', fileUrl)
    logger.info('fileUrl文件内容:' + fs.readFileSync(fileUrl, 'utf-8'))

    const success = await new Promise<boolean>((resolve) => {
      ffmpeg()
        .input(fileUrl)
        .inputOptions([
          '-f concat',
          '-safe 0',
          '-hwaccel auto'  // 启用硬件加速
        ])
        .videoFilters(
          WIDTH > HEIGHT
            ? `scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=increase,crop=${WIDTH}:${HEIGHT}:0:(ih-${HEIGHT})/2` // 横版处理
            : `scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=increase,crop=${WIDTH}:${HEIGHT}:(iw-${WIDTH})/2:0` // 竖版处理
        )
        .outputOptions([
          '-c:v', 'libx264', // 编码
          '-preset', 'ultrafast', // 极速编码
          '-c:a', 'copy' // 复制音频
        ])
        .save(outputUrl)
        .on('start', function (commandLine) {
          logger.info('视频合并执行命令: ' + commandLine);
        })
        .on('progress', function (progress) {
          logger.info('视频合并进度:', progress);
        })
        .on('error', (error) => {
          logger.error('视频合并出错:', error);
          resolve(false);
        })
        .on('end', () => {
          logger.info('视频合并完成！');
          resolve(true);
        })
    })

    logger.info('success:', success)
    if (!success) {
      throw {
        msg: '视频合并失败，请检查日志',
        PROJECT_ID
      }
    }

    const withMusicUrl = await mergeMusic(outputUrl);
    if (!withMusicUrl) {
      throw {
        msg: '背景音乐合成失败',
        PROJECT_ID
      }
    }

    // 将视频上传到COS(源视频桶)
    logger.info('开始上传视频到COS...')
    const cosUrl = await uploadToCos(withMusicUrl);
    logger.info('cosUrl:', cosUrl)
    if (!cosUrl) {
      throw {
        msg: '没有cos地址, 上传失败',
        PROJECT_ID
      }
    }

    // 回调服务端
    const size = fs.statSync(withMusicUrl).size
    await serverCallback(cosUrl, size)
  } catch (error) {
    logger.error(error);
    logger.info('执行错误, 回调服务端', config.mergeVideoFailUrl)
    await axios.post(config.mergeVideoFailUrl,
      {
        quality: QUALITY
      },
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`
        }
      }
    )
  }
};

const serverCallback = async (cosUrl: string, size: number) => {
  logger.info({
    message: '执行完成, 开始回调服务端',
    cosUrl,
    size
  })
  const result = await axios.post(config.mergeVideoDoneUrl,
    {
      size,
      videoUrl: cosUrl,
      folderId: FOLDER_ID,
      quality: QUALITY
    },
    {
      headers: {
        Authorization: `Bearer ${TOKEN}`
      }
    }
  )
  logger.info({
    message: '回调服务端结果',
    result: result.data
  })
}

const uploadToCos = async (videoUrl: string) => {
  const cosUrl = await new Promise<string | false>((resolve) => {
    uploadFile({
      sourceUrl: videoUrl,
      config: sourceConfig,
      dir: `${USER_ID}/${uuid()}.mp4`,
      callback: (error, progressData) => {
        if (error) {
          resolve(false)
        }
        logger.info('上传视频进度:', progressData);
      },
      done: resolve
    })
  })
  return cosUrl;
}

const mergeMusic = async (videoUrl: string): Promise<string | undefined> => {
  const withMusicUrl = path.resolve(__dirname, `./withMusic.mp4`);

  const videoDuration = await getVideoDuration(videoUrl);
  logger.info('合并后的视频时长：', videoDuration)

  if (!videoDuration) {
    logger.info('合成背景音乐时视频时长异常');
    return videoUrl;
  }

  if (!MUSIC_URL) {
    logger.info('没有背景音乐，跳过合成背景音乐步骤')
    return videoUrl;
  }

  // 合并背景音乐到视频中
  return await new Promise((resolve) => {
    ffmpeg()
      // 输入视频和背景音乐（循环）
      .input(videoUrl)
      .input(MUSIC_URL)
      .inputOptions(['-stream_loop -1']) // 循环背景音乐

      // 音频处理链
      .complexFilter([
        // 调整背景音乐音量（50%），添加淡入淡出
        {
          filter: 'volume',
          options: String(MUSIC_VOLUME),
          inputs: '1:a',
          outputs: 'bgm'
        },
        {
          filter: 'afade',
          options: 't=in:ss=0:d=2',
          inputs: 'bgm',
          outputs: 'bgm_fadein'
        },
        {
          filter: 'afade',
          options: `t=out:st=${videoDuration - 3}:d=3`,
          inputs: 'bgm_fadein',
          outputs: 'bgm_processed'
        },
        // 混合视频原声和背景音乐
        {
          filter: 'amix',
          options: { inputs: 2, duration: 'first' },
          inputs: ['0:a', 'bgm_processed'],
          outputs: 'mixed_audio'
        }
      ])

      // 输出设置
      .outputOptions([
        '-map 0:v',            // 视频流
        '-map [mixed_audio]',  // 混合后的音频
        '-c:v copy',           // 不重新编码视频
        `-t ${videoDuration}`  // 按视频时长截断
      ])
      .save(withMusicUrl)

      // 事件监听
      .on('start', (command) => logger.info('背景音乐合成执行命令:', command))
      .on('end', () => {
        logger.info('背景音乐合成完成！')
        resolve(withMusicUrl)
      })
      .on('error', (error) => {
        logger.error('背景音乐合成出错:', error)
        resolve('')
      });
  })
}

function getVideoDuration(videoUrl: string) {
  return new Promise<number | undefined>((resolve) => {
    ffmpeg.ffprobe(videoUrl, (error, metadata) => {
      if (error) {
        resolve(undefined)
      }
      resolve(metadata.format.duration);
    });
  });
}

// 下载文件
const downloadFile = (url: string, path: string) => {
  return new Promise<boolean>((resolve) => {
    const file = fs.createWriteStream(path);
    https.get(url, res => {
      res.pipe(file)
      file
        .on('finish', () => {
          logger.info('pipe-finish');
          file.close();
          resolve(true)
        })
        .on('error', (error) => {
          logger.error('下载文件出错', error)
          resolve(false)
        })
    })
      .on('error', (error) => {
        logger.error('https请求下载文件出错', error)
        resolve(false)
      })
      .on('finish', () => {
        logger.info('https-finish');
      })
  })
};