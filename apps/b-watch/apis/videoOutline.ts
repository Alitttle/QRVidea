/** 视频章节大纲类型（观看端章节面板） */
export interface VideoOutlineChapter {
  id?: number
  title: string
  startTime: string
  endTime?: string
  summary?: string[]
}

export interface ViewerOutlineData {
  status: string
  introduction?: string
  chapters: VideoOutlineChapter[]
  lastError?: string
}

/** 章节大纲暂未接入 kingsway API，返回空数据占位 */
export async function fetchViewerOutline(_videoId: string): Promise<ViewerOutlineData | null> {
  return null
}
