export interface SubtitleItem {
  /** 单位：毫秒 */
  start: number;
  end: number;
  text: string;
}

export interface VodPlayer {
  currentTime: number;
  duration?: number;
  on(event: string, handler: (data: unknown) => unknown): void;
  play(): void;
  pause?(): void;
  destroy(): void;
}

export interface VodPlayerCtor {
  new (elem: HTMLDivElement, options: Record<string, unknown>, callback?: (player: VodPlayer) => unknown): VodPlayer;
}

declare global {
  interface Window {
    VodPlayer?: VodPlayerCtor;
  }
}