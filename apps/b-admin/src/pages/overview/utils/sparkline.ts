export function buildSparklinePath(
  data: number[],
  width = 100,
  height = 42
): string {
  if (!data.length) {
    return '';
  }

  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const padding = 4;
  const usableHeight = height - padding * 2;

  return data
    .map((value, index) => {
      const x = data.length === 1 ? 0 : (index / (data.length - 1)) * width;
      const y = height - padding - ((value - min) / range) * usableHeight;
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
}
