export interface ColumnSwipePlayRoute {
  path: string
  query: {
    vid: string
  }
}

export const buildColumnSwipePlayRoute = (columnId: string, videoId: string): ColumnSwipePlayRoute => {
  return {
    path: `/column/${columnId}/play`,
    query: {
      vid: videoId,
    },
  }
}

