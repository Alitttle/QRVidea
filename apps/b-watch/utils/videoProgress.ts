export const computeProgressPercentage = (current: number, duration: number): number => {
  const safeCurrent = Number.isFinite(current) ? current : 0
  const safeDuration = Number.isFinite(duration) ? duration : 0

  if (safeDuration <= 0) {
    return 0
  }

  const clampedCurrent = Math.min(Math.max(safeCurrent, 0), safeDuration)
  const percent = (clampedCurrent / safeDuration) * 100

  if (!Number.isFinite(percent)) {
    return 0
  }

  return Math.min(Math.max(percent, 0), 100)
}

