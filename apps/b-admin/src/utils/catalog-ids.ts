/** Parse comma-separated catalog IDs from access / cata fields. */
export function parseCatalogIds(raw: string | undefined | null): number[] {
  if (!raw?.trim()) {
    return [];
  }
  const seen = new Set<number>();
  const ids: number[] = [];
  for (const part of raw.split(',')) {
    const n = Number(part.trim());
    if (!Number.isFinite(n) || n <= 0 || seen.has(n)) {
      continue;
    }
    seen.add(n);
    ids.push(n);
  }
  return ids;
}

export function formatCatalogIds(ids: number[]): string {
  return parseCatalogIds(ids.join(',')).join(',');
}

/** Join catalog names; unmatched ids keep their numeric text so saved values stay visible. */
export function catalogLabels(
  ids: number[],
  names: Record<number, string>
): string {
  return ids
    .map((id) => {
      const name = names[id];
      if (name && name.trim()) {
        return name.trim();
      }
      return String(id);
    })
    .join('、');
}
