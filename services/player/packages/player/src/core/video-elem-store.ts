/* eslint-disable no-empty */
export class VideoElemStore {
  public videoList: HTMLVideoElement[] = [];

  private __initRecord = new Map<HTMLVideoElement, boolean>();

  private __usedRecord = new Map<HTMLVideoElement, boolean>();

  constructor() {
    this.__createVideoElem();
    this.__listenEvent();
  }

  private __createSingleVideoElem(autoPush = false): HTMLVideoElement {
    const videoElem = document.createElement('video');

    const videoAttrs: Record<string, string> = {
      crossorigin: 'anonymous',
      playsinline: 'true',
      'webkit-playsinline': 'true',
      'x5-playsinline': 'true'
    };

    for (const key in videoAttrs) {
      videoElem.setAttribute(key, videoAttrs[key])
    }

    if (autoPush) {
      this.videoList.push(videoElem);
    }

    return videoElem;
  }

  private __createVideoElem(count = 10): void {
    for (let i = 0; i < count; i++) {
      const videoElem = this.__createSingleVideoElem();
      this.videoList.push(videoElem);
    }
  }

  /**
   * 初始化数量
   */
  public initCount(count = 10): void {
    const needCount = count - this.videoList.length;
    if (needCount > 0) {
      this.__createVideoElem(needCount);
    }
  }

  public initVideoElem() {
    this.videoList.forEach((videoElem) => {
      try {
        const isInited = this.__initRecord.get(videoElem);
        if (isInited) {
          return;
        }

        if (videoElem.src) {
          return;
        }

        videoElem.play();
        this.__initRecord.set(videoElem, true);
      } catch (e) {}
    });
  }

  /**
   * 监听事件
   */
  private __listenEvent() {
    document.body.addEventListener('click', () => {
      this.initVideoElem();
    });
  }

  /**
   * 获取 video 元素
   */
  public getVideoElem(): HTMLVideoElement {
    let videoElem: HTMLVideoElement | undefined;

    for (let i = 0; i < this.videoList.length; i++) {
      try {
        const target = this.videoList[i];
        const used = !!this.__usedRecord.get(target);
        if (!used) {
          videoElem = target;
          break;
        }
      } catch (e) {}
    }

    if (!videoElem) {
      videoElem = this.__createSingleVideoElem(true);
    }

    if (!videoElem.paused) {
      videoElem.pause();
    }
    this.__usedRecord.set(videoElem, true);

    return videoElem;
  }

  /**
   * 释放 video 元素
   * @param videoElem
   */
  public releaseVideoElem(videoElem: HTMLVideoElement): void {
    try {
      if (!videoElem.paused) {
        videoElem.pause();
      }
      videoElem.removeAttribute('src')
      videoElem.removeAttribute('srcObject')
      videoElem.load()
      this.__usedRecord.delete(videoElem);
    } catch (e) {}
  }
}

const windowKey = '__kingswayPlayerVideoStore';

export function getVideoStore(): VideoElemStore {
  if (!(window as any)[windowKey]) {
    (window as any)[windowKey] = new VideoElemStore();
  }

  return (window as any)[windowKey];
}

(window as any).debugVideoStore = () => {
  console.info(getVideoStore());
};
