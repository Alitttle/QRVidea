import axios from 'axios';
import {
  SOURCE_URL, CODEC_NAME, SOURCE_NAME, TOKEN, START_PROGRESS,
  VEDIO_BITRATE, AUDIO_BITRATE, WIDTH, HEIGHT, ID, FAIL_COUNT,
} from './constants';

export async function alarm(msg: any, options?: { tag?: string, isAtAll?: boolean }) {
  const { tag = '错误日志告警', isAtAll = false } = options || {};
  const result = await axios.post(
    `https://oapi.dingtalk.com/robot/send?access_token=885961d91fb51ba086015fee554105f6a8b57cd8ee0db3a2ee0b3478d9e59178`,
    {
      msgtype: 'text',
      text: {
        content: `${tag}：${JSON.stringify({
          msg, SOURCE_URL, CODEC_NAME, SOURCE_NAME, TOKEN, START_PROGRESS,
          VEDIO_BITRATE, AUDIO_BITRATE, WIDTH, HEIGHT, ID, FAIL_COUNT,
          message: '编码错误',
        })}`,
      },
      at: {
        isAtAll
      }
    }
  );
  return result;
}
