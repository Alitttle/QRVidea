/* eslint-disable max-len */
import ffmpeg from 'fluent-ffmpeg';
import EventEmitter from 'events';
import logger from './log';
import {
  SOURCE_URL,
  CODEC_NAME,
  SOURCE_NAME,
  TOKEN,
  START_PROGRESS,
  VEDIO_BITRATE,
  AUDIO_BITRATE,
  WIDTH,
  HEIGHT,
  ID,
  FAIL_COUNT,
  IS_RECORD,
  JOB_NAME,
} from './constants';
import * as path from 'path';
import { uploadMp4 } from './cos';
import COS from 'cos-nodejs-sdk-v5';
import axios from 'axios';
import config from './config';
import { alarm } from './alarm';
import * as fs from 'fs';
import { delay } from './common';

class StartPush extends EventEmitter {
  outputUrl: string;
  cosUrl: string;
  progress: number = 0;
  inSyncProgress: boolean = false;
  timeout: NodeJS.Timeout | null = null;
  constructor() {
    super();
    // Per-job paths: concurrent children (maxConcurrent>1) must not share one file.
    const safeJob = String(JOB_NAME || `${ID}_${WIDTH}_${HEIGHT}`)
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .slice(0, 120);
    this.outputUrl = path.resolve(__dirname, `./out_${safeJob}.mp4`);
    this.cosUrl = '';
  }
  async start() {
    console.log({
      type: 'startPush',
      SOURCE_URL, CODEC_NAME, SOURCE_NAME,
      VEDIO_BITRATE, AUDIO_BITRATE, WIDTH, HEIGHT, ID,
    });

    const safeJob = String(JOB_NAME || `${ID}_${WIDTH}_${HEIGHT}`)
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .slice(0, 120);
    const originPath = path.resolve(__dirname, `./src_${safeJob}.mp4`);

    const downloadResult = await downloadFile(SOURCE_URL, originPath);
    console.log('下载完成', { originPath, downloadResult });
    // ffmpeg  -probesize 50M -analyzeduration 100M   source.mp4  -vcodec copy  -max_interleave_delta 0 -max_muxing_queue_size 100000 target.mp4
    // -b:v 664k -maxrate 996k  -bufsize 996k

    // ffmpeg  -probesize 50M -analyzeduration 100M   -protocol_whitelist file,http,https,tcp,tls  -i /data/htmlfile/0/video_source/08e97f260c/7/08e97f260c9366b1b2bbe78606bc1067_2_10x/08e97f260c9366b1b2bbe78606bc1067_2_10x.mp4 -vstats_file /tmp/vstats08e97f260c9366b1b2bbe78606bc1067_0664k10x  -acodec libfdk_aac -ab 120k -ac 2 -vcodec libx264  -profile:v high -preset fast -pix_fmt yuv420p -level 41  -b:v 664k -maxrate 996k  -bufsize 996k     -r 30   -force_key_frames expr:gte(t,n_forced*10) -sc_threshold 0  -vf "scale=1920:1080" -max_interleave_delta 0 -max_muxing_queue_size 100000  -y /tmp/mp408e97f260c9366b1b2bbe78606bc1067_0664k10x.mp4
    let outputOptions: string[] = [
      // '-acodec libfdk_aac',
      `-b:a ${AUDIO_BITRATE}k`,
      '-vcodec libx264',
      '-profile:v high',
      '-pix_fmt yuv420p',
      '-level 41',
      // `-vf scale=${WIDTH}:${HEIGHT},transpose=2`,
      `-vf scale=${WIDTH}:${HEIGHT}`,
      `-b:v ${VEDIO_BITRATE}k`,
      `-maxrate ${VEDIO_BITRATE * 2}k`,
      `-bufsize ${VEDIO_BITRATE * 2}k`,
      '-force_key_frames expr:gte(t,n_forced*10)',
      '-sc_threshold 0',
      '-max_interleave_delta 0',
      '-max_muxing_queue_size 100000',
      '-movflags +faststart',
    ];

    const ffmpegEx = IS_RECORD ? ffmpeg(originPath) : (ffmpeg(originPath).inputOptions('-probesize', '50M', '-analyzeduration', '100M'));
    // 录制视频由于没有码率信息，所以使用crf
    if (IS_RECORD) {
      // ffmpeg -i https://kingsway-static-1304028096.cos.na-siliconvalley.myqcloud.com/101160411447946835957/vod/video/recorded-video-1730709364541.webm -codec copy o.mp4
      outputOptions = [
        '-codec copy',
        '-movflags +faststart',
      ];
    }
    await this.asyncProgress(20);
    ffmpegEx.addOptions(outputOptions).on('start', function (commandLine) {
      logger.info('ffmpeg 命令: ', commandLine);
    }).on('stderr', (stderrLine) => {
      const { time } = getObjectFromStr(stderrLine);
      if (!time) {
        return;
      }
      const currentTime = transformTime(time);
      this.emit('updateTime', currentTime);
    }).on('progress', (progress) => {
      logger.info('Processing: ' + progress.percent + '% done');
      this.asyncProgress(progress.percent ? progress.percent * 0.7 + 20 : progress.percent);
    }).on('error', (err) => {
      logger.info('Cannot process video: ' + err.message);
      this.syncEncoderFail(err.message);
    }).output(this.outputUrl).on('end', () => {
      this.end();
    }).run();
  }

  private async end() {
    logger.info('pushEnd');
    const checkResult = await this.checkDuration();
    if (!checkResult.status) {
      const alarmData = {
        message: '视频时长不一致',
        outputUrl: this.outputUrl,
        outputInfo: checkResult.outputInfo,
        originInfo: checkResult.originInfo,
      };
      await Promise.all([
        alarm(alarmData),
        this.syncEncoderFail(JSON.stringify(alarmData), 10),
      ]);
      this.emit('fail');
      return;
    }
    this.cosUrl = uploadMp4({
      id: ID,
      sourceUrl: this.outputUrl,
      onUploaded: (size) => {
        if (this.timeout !== null) {
          clearTimeout(this.timeout);
        }
        this.progress = 100;
        this.syncProgress().then(() => {
          this.encoderDone(size).then(() => {
            // this.emit('end', this.cosUrl);
          });
        });
      },
      callback: (error: null | string, progressData?: COS.ProgressInfo) => {
        if (error) {
          logger.error({ type: 'cosProgress', error });
          this.syncEncoderFail(error);
          return;
        }
        if (!progressData || progressData.percent >= 1) {
          return;
        }
        logger.info({ type: 'cosProgress', progressData, cosUrl: this.cosUrl });
        this.asyncProgress(progressData.percent * 100 * 0.1 + 90);
      }
    });
  }

  private async encoderDone(size: number) {
    logger.info({ type: 'encoderDone', IS_RECORD });
    if (IS_RECORD) {
      await this.toReEncodeByRecord();
      return;
    }
    let isSuccess = false;
    while (!isSuccess) {
      try {
        const res = await axios.post(config.callbackUrl, {
          id: ID,
          width: WIDTH,
          height: HEIGHT,
          vedioBitrate: VEDIO_BITRATE,
          audioBitrate: AUDIO_BITRATE,
          url: this.cosUrl,
          size,
        }, {
          headers: {
            Authorization: `Bearer ${TOKEN}`,
          },
        });
        if (isCallbackHttpSuccess(res.status)) {
          isSuccess = true;
        } else {
          logger.error({ type: 'encoderDone', res, ID, cosUrl: this.cosUrl, size, WIDTH, HEIGHT, VEDIO_BITRATE, AUDIO_BITRATE, message: '请求回调失败' });
          await delay(5000);
        }
      } catch (error) {
        logger.error({ type: 'encoderDone', error, ID, cosUrl: this.cosUrl, size, WIDTH, HEIGHT, VEDIO_BITRATE, AUDIO_BITRATE });
        await delay(5000);
      }
    }
  }

  private asyncProgress(progress: number | undefined) {
    if (!progress) {
      return;
    }
    this.progress = progress;
    if (this.inSyncProgress) {
      return;
    }
    this.inSyncProgress = true;
    this.timeout = setTimeout(() => {
      this.syncProgress().then(() => {
        this.inSyncProgress = false;
      });
    }, 500);
  }

  private async syncProgress() {
    if (IS_RECORD) {
      return;
    }
    // 进度占比
    const progress = (100 - START_PROGRESS) / 100 * this.progress + START_PROGRESS;
    return axios.post(config.progressUrl, {
      id: ID,
      width: WIDTH,
      height: HEIGHT,
      progress,
    }, {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
      },
    }).then(res => {
      logger.info({ type: 'syncProgress', data: res.data });
    }).catch(err => {
      logger.error({ type: 'syncProgress', err, ID });
    });
  }

  syncEncoderFail(reson: string, failCount?: number) {
    return axios.post(config.failUrl, {
      id: ID,
      width: WIDTH,
      height: HEIGHT,
      reson,
      failCount: failCount || (FAIL_COUNT + 1),
      sourceUrl: SOURCE_URL,
      name: SOURCE_NAME,
    }, {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
      },
    }).then(res => {
      logger.info({ type: 'syncEncoderFail', data: res.data });
    }).catch(err => {
      logger.error({ type: 'syncEncoderFail', err, ID, reson });
    });
  }

  private async checkDuration() {
    const originInfo = await this.getVideoInfo(SOURCE_URL);
    const outputInfo = await this.getVideoInfo(this.outputUrl);
    if (!originInfo || !outputInfo) {
      return { status: false, outputInfo, originInfo };
    }
    if (!originInfo.videoDuration) {
      return { status: true, outputInfo, originInfo };
    }
    // 超出的最大百分比
    const maxPercent = 0.1;
    const dif = Math.abs(originInfo.videoDuration - outputInfo.videoDuration);
    return {
      status: dif < 2 || dif / originInfo.videoDuration < maxPercent,
      outputInfo, originInfo
    };
  }

  private async toReEncodeByRecord() {
    logger.info({ type: 'toReEncodeByRecord', message: 'not implemented' });
  }

  private async getVideoInfo(url: string) {
    const videoInfo = await new Promise<ffmpeg.FfprobeData>((resolve) =>
      ffmpeg.ffprobe(url, (err, info) => resolve(info)),
    );
    if (!videoInfo) {
      return;
    }
    const { streams, format } = videoInfo;
    const videoStream = streams.find((v) => v.codec_type === 'video');
    const audioStream = streams.find((v) => v.codec_type === 'audio');
    const videoDuration = Number(String(videoStream?.duration));
    const audioDuration = Number(String(audioStream?.duration));
    if (isNaN(videoDuration) || isNaN(audioDuration)) {
      if (format) {
        const duration = Number(String(format.duration));
        if (isNaN(duration)) {
          return;
        }
        return {
          videoDuration: duration,
          audioDuration: duration
        };
      }
      return;
    }
    return { videoDuration, audioDuration };
  }
}

/** NestJS @Post often returns 201; cloud APIs may return 200. */
export function isCallbackHttpSuccess(status: number): boolean {
  return status >= 200 && status < 300;
}

export default StartPush;

/**
 * 从字符串中提取对象
 * @param str 处理的字符串
 * @returns 
 */
function getObjectFromStr(str: string) {
  const mat = str.match(/[^\s=]*=\s*[^\s]*/g);
  if (!mat || !mat.length) {
    return {};
  }
  return mat.reduce((r, v) => {
    const [, key, value] = (v.match(/([^\s=]*)=(\s*[^\s]*)/)) || [];
    if (key !== undefined && value !== undefined) {
      r[key] = value.trim();
    }
    return r;
  }, {} as { [key: string]: any });
}

/**
 * 将字符串转为时间戳，单位毫秒
 * @param str 转换的对象
 * @returns 
 */
function transformTime(str: string) {
  if (!(/\d\d:\d\d:\d\d\.\d\d/.test(str))) {
    return 0;
  }
  return str.split(':').reduce((sum, v, i) => {
    switch (i) {
      case 0:
        return sum + Number(v) * 60 * 60 * 1000;
      case 1:
        return sum + Number(v) * 60 * 1000;
      case 2:
        return sum + Number(v) * 1000;
      default:
        return sum;
    }
  }, 0);
}

async function downloadFile(url: string, outputPath: string) {
  const writer = fs.createWriteStream(outputPath);

  const response = await axios({
    url,
    method: 'GET',
    responseType: 'stream', // 以流的形式获取数据
  });

  // 将数据写入本地文件
  response.data.pipe(writer);

  return new Promise((resolve, reject) => {
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
}
