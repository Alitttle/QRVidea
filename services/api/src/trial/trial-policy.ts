export const TRIAL_LIMITS = Object.freeze({
  days: 14, qrCodes: 3, storageBytes: 500 * 1024 * 1024,
  fileBytes: 100 * 1024 * 1024, videoSeconds: 180, transcodes: 6, scans: 1000,
});

export interface TrialState {
  basePackageId?: number | null;
  startedAt: number | null;
  qrCodes: number;
  bytes: number;
  transcodes: number;
  scans: number;
}

export function emptyTrial(): TrialState {
  return { startedAt: null, qrCodes: 0, bytes: 0, transcodes: 0, scans: 0 };
}

export function trialDeadline(state: TrialState): number | null {
  return state.startedAt === null ? null : state.startedAt + TRIAL_LIMITS.days * 86400000;
}

export function trialExpired(state: TrialState, now = Date.now()): boolean {
  const deadline = trialDeadline(state);
  return deadline !== null && now >= deadline;
}
