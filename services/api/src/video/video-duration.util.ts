import { Ext } from './type';

export function normalizeVideoDurationSeconds(raw: unknown): number | null {
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  return seconds;
}

/** 将秒数格式化为 ext.duration，例如 159 -> "00:02:39" */
export function formatVideoDuration(seconds: number): string {
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;
  const hoursStr = String(hours).padStart(2, '0');
  const minutesStr = String(minutes).padStart(2, '0');
  const secondsStr = String(remainingSeconds).padStart(2, '0');
  return `${hoursStr}:${minutesStr}:${secondsStr}`;
}

export function applyVideoDurationToExt(
  ext: Partial<Ext>,
  rawSeconds: unknown,
): boolean {
  const seconds = normalizeVideoDurationSeconds(rawSeconds);
  if (seconds === null) {
    return false;
  }
  ext.playtime = String(seconds);
  ext.duration = formatVideoDuration(seconds);
  return true;
}
