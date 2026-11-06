export interface Tag {
  id: string;
  name: string;
  type?: string; // 'custom', etc.
  color?: string;
  description?: string;
  sortOrder?: number;
  isActive?: number;
  createdAt?: string;
  updatedAt?: string;
  viewerToTags?: ViewerTagRelation[];
  viewerCount?: number;
}

export interface ViewerTagRelation {
  id: string;
  viewerId: string;
  tagId: string;
  createdAt: string;
  tag?: Tag;
}

export interface GetTagsParams {
  page: number;
  pageSize: number;
  name?: string;
  includeViewerCount?: 'Y' | 'N';
}

export interface TagListResponse {
  contents: Tag[];
  page: number;
  pageSize: number;
  totalItems: number;
}

export interface CreateTagParams {
  name: string;
  type?: string;
  color?: string;
  description?: string;
  sortOrder?: number;
}

export interface ViewerTagsResponse {
  tags: Tag[];
  viewerToTags: ViewerTagRelation[];
}

export interface AddTagsParams {
  viewerId: string;
  tagIds: string[];
  remark?: string;
}

export interface RemoveTagsParams {
  viewerId: string;
  tagIds: string[];
}
