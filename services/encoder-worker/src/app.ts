import {
  SOURCE_URL,
  WIDTH,
  HEIGHT,
  ID,
  DURATION,
  GENERATE_SPRITE,
  ONLY_GENERATE_SPRITE,
  IS_MERGE_VIDEO,
  MP4_URLS,
} from './constants';
import exit, { getIsExited } from './exit';
import StartPush from './startPushVideo';
import { generateSpritePicture } from './spritePicture';
import { startMergeVideo } from './startMergeVideo';
import {
  runQueueConsumer,
  shouldRunQueueConsumer,
} from './queue-consumer';

if (shouldRunQueueConsumer()) {
  runQueueConsumer().catch((error) => {
    console.error({ type: 'queueConsumer.fatal', error });
    process.exit(1);
  });
} else {
  startOneShot();
}

function startOneShot() {
  const pushControler = new StartPush();
  start(pushControler);

  // 监听当前推流时间
  pushControler.on('updateTime', (time) => {
    console.log({ type: 'pushCurrentTime', time });
  });
  // 推流结束
  pushControler.on('end', (url) => {
    if (GENERATE_SPRITE) {
      startSprite(url);
    } else {
      exit('pushDone');
    }
  });
  pushControler.on('fail', () => {
    exit('pushFail');
  });

  process.once('exit', () => exit('exit'));
  process.once('SIGTERM', async () => {
    if (!getIsExited()) {
      await pushControler.syncEncoderFail('SIGTERM');
    }
    exit('sigterm');
  });
  process.on('message', async (message) => {
    if (message === 'shutdown') {
      if (!getIsExited()) {
        await pushControler.syncEncoderFail('SIGTERM');
      }
      exit('shutdown');
    }
  });
}

// 开始运行
function start(pushControler: StartPush) {
  if (IS_MERGE_VIDEO) {
    // 合并视频
    if (!MP4_URLS || MP4_URLS.length === 0) {
      exit('mp4UrlsIsEmpty');
    }
    startMergeVideo();
    return;
  }

  if (ONLY_GENERATE_SPRITE) {
    if (!GENERATE_SPRITE) {
      exit('onlyGenerateSprite');
      return;
    }
    startSprite();
    return;
  }

  // 开始编码（未 catch 时 unhandledRejection / logger ENAMETOOLONG 会导致子进程静默 exit 1）
  pushControler.start().catch((err) => {
    console.error({
      type: 'startPush.fatal',
      error: err instanceof Error ? err.message : String(err),
    });
    exit('startPushFatal');
  });
}

function startSprite(url = SOURCE_URL) {
  generateSpritePicture({
    videoPath: url,
    width: WIDTH,
    height: HEIGHT,
    duration: DURATION,
    id: ID,
  })
    .then(() => {
      exit('spriteDone');
    })
    .catch((err) => {
      console.log('generateSpritePicture error', err);
      exit('spriteError');
    });
}
