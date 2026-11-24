import { request } from '@/request';

export interface TrialStatus {
  startedAt: number | null;
  expiresAt: number | null;
  expired: boolean;
  limits: { fileBytes: number; storageBytes: number; videoSeconds: number };
}

export async function getTrialStatusApi(): Promise<TrialStatus | null> {
  const response = await request.get<TrialStatus | null, undefined>('/watch-resolver/trial-status', undefined);
  const value = response && typeof response === 'object' && 'data' in response
    ? (response as { data: TrialStatus | null }).data : response;
  if (value === null) return null;
  if (!value?.limits || ![value.limits.fileBytes, value.limits.storageBytes, value.limits.videoSeconds].every(n => Number.isFinite(n) && n > 0)) {
    throw new Error('Invalid trial status response');
  }
  return value;
}
