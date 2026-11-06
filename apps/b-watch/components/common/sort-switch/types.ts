export const sortTypes = ['curated', 'latest', 'popular'] as const;

export type SortType = typeof sortTypes[number];
