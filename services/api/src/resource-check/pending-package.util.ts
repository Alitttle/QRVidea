export type PendingPackageInfo = {
  startDate: string;
  endDate: string;
} | null;

export function resolvePendingPackageFromWaitOpenRecords(
  records: Array<{ startDate?: string; endDate?: string }>,
): {
  pendingPackage: PendingPackageInfo;
  pendingPackageEndDate: string | null;
} {
  const valid = records.filter((record) => record.startDate && record.endDate);
  if (!valid.length) {
    return { pendingPackage: null, pendingPackageEndDate: null };
  }

  const sortedByStart = [...valid].sort(
    (a, b) =>
      new Date(a.startDate as string).getTime() -
      new Date(b.startDate as string).getTime(),
  );
  const sortedByEnd = [...valid].sort(
    (a, b) =>
      new Date(b.endDate as string).getTime() -
      new Date(a.endDate as string).getTime(),
  );
  const earliest = sortedByStart[0];
  const latestEnd = sortedByEnd[0];

  return {
    pendingPackage: {
      startDate: earliest.startDate as string,
      endDate: earliest.endDate as string,
    },
    pendingPackageEndDate: latestEnd.endDate as string,
  };
}
