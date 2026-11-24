import OSS from 'ali-oss';

export interface SecureVideoParams {
  /** 分类id */
  cataid?: number;
  /** 是否包含子分类 */
  containSubCata?: boolean;
  /** 结束时间 */
  endTime?: number;
  /** 开始时间 */
  startTime?: number;
  /** 搜索关键字，支持视频名称和vid */
  keyword?: string;
  /** 排序方式 */
  order?: string;
  /** 搜索类型 */
  searchType?: string;
  /** 视频状态 */
  status?: number;
  /** 用户id */
  userId?: string;
}

export interface SecureVideoItem {
  videoPoolId: string;
  title: string;
  duration: string;
  uploader: string;
  status: number;
  ptime: number;
  cataId: number;
  cataName: string;
  sourceFilesize: number | null;
  coverImageUrl: string;
  coverThumbUrl: string;
}

export interface SecureVideoListItemNode {
  id: number;
  name: string;
  tags?: string[];
  type?: number;
  c: number;
  nodes?: { id: number; name: string; nodes: SecureVideoListItemNode }[];
}

export interface SecureVideoListItem {
  id: number;
  name: string;
  c: number;
  nodes: SecureVideoListItemNode[];
}

/**
 * COS 上传凭证响应
 */
export interface UploadCredential {
  accessKeyId: string;
  accessKeySecret?: string;
  postPolicy?: { url: string; fields: Record<string, string> };
  expiration: string;
  securityToken?: string;
  dir: string;
  bucket: string;
  /** 腾讯云 COS 地域，如 ap-guangzhou；RustFS 多为 us-east-1 */
  region: string;
  /** COS 兼容字段 / RustFS 公网 endpoint，如 http://127.0.0.1:30900 */
  endpoint: string;
  /** 公网访问 host，与 domain 相同（对齐 global-live-server） */
  host: string;
  domain: string;
  /** 私有化为 rustfs，管理端走 S3 PUT，勿用 cos-js-sdk */
  provider?: 'tencent-cos' | 'rustfs';
}

/**
 * 创建分类
 */
export interface CreateCataDto {
  cataname: string;
  parentid?: number;
}

/**
 * 创建分类响应
 */
export interface CreateCataResDto {
  cataid: number;
}

/**
 * 上传视频
 */
export interface UploadVideoItemDto {
  vid?: string;
  title: string;
  filename: string;
  size: number;
  tag?: string;
  cataId?: string;
  luping?: boolean;
  /** 上传页防录屏意图，写入队列 extra.antiRecord */
  ext?: Record<string, unknown>;
}

/**
 * 上传视频请求
 */
export interface UploadVideoDto {
  videos: UploadVideoItemDto[];
}

/**
 * 上传视频成功
 */
export interface UploadVideoSuccessDto {
  videoPoolId: string;
  videoUrl: string;
}

/**
 * 上传视频失败
 */
export interface UploadVideoFailDto {
  videoPoolId: string;
  failReason?: string;
}

/**
 * 取消上传
 */
export interface CancelUploadDto {
  videoPoolIdList: string[];
}

/**
 * 上传心跳
 */
export interface HearBearItemDto {
  videoPoolId: string;
}

/**
 * 上传心跳请求
 */
export interface UploadHeartBeatDto {
  videos: HearBearItemDto[];
}

/**
 * 获取视频列表参数
 */
export type GetVideoListDto = {
  page: number;
  size: number;
  keyword?: string;
  searchType?: string;
  status?: number;
  cataid?: string;
  order?: string;
  containSubCata?: boolean;
  excludedDeleted?: boolean;
};

export interface Ext {
  qid: string;
  seed: number;
  type: string;
  isVip: string;
  my_br: string;
  size1: number;
  size2: number;
  size3: number;
  state: string;
  images: string[];
  luping: string;
  out_br: string;
  rotate: string;
  isAudio: string;
  autoplay: number;
  duration: string;
  fromLive: number;
  images_b: string[];
  password: string;
  playauth: string;
  playtime: string;
  uploadIp: string;
  filesize1: number;
  filesize2: number;
  filesize3: number;
  mp4_link1: string;
  mp4_link2?: string;
  mp4_link3?: string;
  position1: number;
  position2: number;
  position3: number;
  swf_link1: string;
  keepsource: string;
  resolution: string;
  seed_const: number;
  templateId: string;
  callbackurl: string;
  first_image: string;
  md5checksum: string;
  original_ab: string;
  original_ac: string;
  original_ar: string;
  original_br: string;
  playerwidth: number;
  source_file: string;
  domainSwitch: number;
  original_fps: string;
  playerheight: number;
  storage_type: string;
  childusername: string;
  first_image_b: string;
  level_group_1: string;
  progressImage: string;
  video_pool_id: string;
  level_status_1: string;
  target_fileext: string;
  original_tot_fr: string;
  source_filesize: number;
  original_audioft: string;
  original_pix_fmt: string;
  original_profile: string;
  default_videolink: string;
  original_encoding: string;
  original_definition: string;
  display_aspect_ratio: string;
  original_audio_profile: string;
  original_audio_duration: string;
  default_hls_videolink?: string;
  m3u8_link1?: string;
  m3u8_link2?: string;
  m3u8_link3?: string;
  coverimage?: string;
  wechatTitle?: string;
  wechatIntro?: string;
  title?: string;
  intro?: string;
  showViewersEnabled?: 'Y' | 'N';
  baseviewers?: number;
  showLikesEnabled?: 'Y' | 'N';
  baselikes?: number;
  logoimage?: string;
  outlineEnabled?: 'Y' | 'N';
  /** 防录屏：跑马灯 */
  marqueeEnabled?: 'Y' | 'N';
  marqueeType?: 'fixed' | 'nickname';
  marquee?: string;
  marqueeFontSize?: number;
  marqueeFontColor?: string;
  marqueeOpacity?: number;
  marqueeShowMode?: 'roll' | 'flicker';
  marqueeSpeed?: string;
  marqueeDoubleEnabled?: 'Y' | 'N';
  /** 防录屏：水印 */
  watermarkEnabled?: 'Y' | 'N';
  watermarkType?: 'fixed' | 'nickname';
  watermarkContent?: string;
  watermarkFontSize?: 'small' | 'middle' | 'large';
  watermarkOpacity?: number;
}

/**
 * 防录屏设置（跑马灯/水印），保存到 video_pool.ext
 */
export interface AntiRecordSetting {
  /** 防录屏启用开关：跑马灯 or 水印（二选一），关闭时传 N */
  enabled: 'Y' | 'N';
  /** 防录屏类型：marquee-跑马灯 watermark-水印 */
  type: 'marquee' | 'watermark';
  // 跑马灯
  marqueeType?: 'fixed' | 'nickname';
  marquee?: string;
  marqueeFontSize?: number;
  marqueeFontColor?: string;
  marqueeOpacity?: number;
  marqueeShowMode?: 'roll' | 'flicker';
  marqueeSpeed?: string;
  marqueeDoubleEnabled?: 'Y' | 'N';
  // 水印
  watermarkType?: 'fixed' | 'nickname';
  watermarkContent?: string;
  watermarkFontSize?: 'small' | 'middle' | 'large';
  watermarkOpacity?: number;
}

export interface VideoOutlineItem {
  id?: number;
  title: string;
  startTime: string;
  endTime: string;
  startIndex?: number;
  endIndex?: number;
  summary: string[];
  keyword: string[];
}

export interface VideoOutlineDetail {
  videoPoolId: string;
  status:
    | 'disabled'
    | 'pending'
    | 'processing'
    | 'waiting_srt'
    | 'success'
    | 'failed';
  introduction: string;
  outline: VideoOutlineItem[];
  lastError?: string;
  srtUrl?: string;
  outlineEnabled?: 'Y' | 'N';
}

export interface StartVideoOutlineDto {
  vid: string;
  outlineEnabled: 'Y' | 'N';
}

export interface SaveVideoOutlineDto {
  videoPoolId: string;
  introduction: string;
  outline: VideoOutlineItem[];
}

/**
 * 获取视频列表返回单项
 */
export interface GetVideoListItem {
  cataid: string;
  catatree: string;
  userid: string;
  title: string;
  tag: string;
  describ: string;
  publish_url: string;
  adminid: string;
  lmodify: string;
  ptime: string;
  times: string;
  digg: string;
  status: number;
  field1: string;
  field2: string;
  ordertime: number;
  size: string;
  storage_type: string;
  video_pool_id: string;
  outline_enabled?: 'Y' | 'N';
  pdf_material_id?: string;
  ext: Ext; // 可进一步细化
}

/**
 * 获取视频列表返回结构
 */
export interface GetVideoListRes {
  total: number;
  list: GetVideoListItem[];
}

export interface ReviewVideoDto {
  videoPoolId: string;
  action: 'approve' | 'reject';
  reason?: string;
}

export interface ReviewVideoResult {
  videoPoolId: string;
  status: number;
  review: {
    action: 'approve' | 'reject';
    reason: string | null;
    reviewedAt: number;
  };
}

/**
 * 分类设置
 */
export interface CategoryProfileWithVideoCategory {
  cataid: string;
  userid: string;
  playerid: string;
  ext: string;
  createtime: string;
  status: 'Y' | 'N';
  name: string;
}

/**
 * 视频分类列表
 */
export interface VideoCategory {
  cataid: string | number;
  parentid: string | number;
  cataname: string;
  catatree: string;
  catatype: number;
  articles: number;
  cataProfile?: CategoryProfileWithVideoCategory;
  children?: VideoCategory[];
}

/**
 * 上传文件
 */
export type UploadStatus =
  | 'ready'
  | 'uploading'
  | 'paused'
  | 'done'
  | 'cancelled'
  | 'error';

export interface Uploader {
  start: (
    onProgress: (p: number) => void
  ) => Promise<OSS.MultipartUploadResult>;
  pause: () => void;
  resume: () => void;
  cancel: () => void;
  getCheckpoint: () => unknown;
  isPaused: () => boolean;
}

export interface UploadFile {
  id: number;
  name: string;
  format: string;
  size: string;
  category: string;
  progress: number;
  status: UploadStatus;
  raw: File;
  uploader?: Uploader;
  videoPoolId?: string;
}

/**
 * 分类树转换
 */
export interface VideoCategoryTree {
  id: string;
  label: string;
  children?: VideoCategoryTree[];
  articles: number;
  parentid: string;
  cataProfile?: CategoryProfile;
}

/**
 * 批量移动视频到指定分类 DTO
 */
export interface ChangeCataDto {
  /** 目标分类ID */
  targetCataid: string;
  /** 是否全选 */
  isAll: boolean;
  /** 视频ID列表 */
  vids: string[];
  /** 当前分类ID(全选时用) */
  currentCataid?: string;
  /** 搜索关键词 */
  keyword?: string;
  /** 视频状态 */
  status?: string;
  /** 搜索类型 */
  searchType?: string;
  /** 是否包含子分类 */
  containSubCata?: boolean;
  /** 起始时间 */
  startTime?: number;
  /** 结束时间 */
  endTime?: number;
}

/**
 * 删除视频 DTO
 */
export interface DeleteVideoDto {
  isDeleteAll: boolean;
  videoPoolIdList: string[];
  cataid: string;
}

/**
 * 恢复视频 DTO
 */
export interface RestoreVideoDto {
  isRecoverAll: boolean;
  videoPoolIdList: string[];
}

/** 回收站彻底删除（对应后端 DeleteVideosDto） */
export interface DeleteVideosPermanentDto {
  isDeleteAll: boolean;
  videoPoolIdList: string[];
  keyword?: string;
}

export interface VideoDetail {
  title: string;
  describ: string;
  first_image: string;
}

export interface VideoViews {
  baselikes: number;
  showLikesEnabled: 'Y' | 'N';
  baseviewers: number;
  showViewersEnabled: 'Y' | 'N';
  times: number;
}

export interface VideoInfo extends VideoDetail, VideoViews {}

/**
 * 保存视频配置请求参数
 */
export interface SaveVideoConfigDto {
  vid: string;
  title?: string;
  videoCoverImg?: string;
  'intro-hidden'?: string;
  showViewersEnabled?: 'Y' | 'N';
  baseViewers?: number;
  showLikesEnabled?: 'Y' | 'N';
  baseLikes?: number;
  logoImage?: string;
  pdfMaterialId?: string;
}

/**
 * 更换小图(替换第一张封面图)
 */
export interface EditPoolFImageDto {
  vid: string;
  firstImage: string;
}

/**
 * 保存视频基本设置
 */
export interface SaveVideoBasicSettingsDto {
  videoPoolId: string;
  title?: string;
  ext?: {
    password?: string;
    marqueeEnabled?: 'Y' | 'N';
    marqueeType?: 'fixed' | 'nickname';
    marquee?: string;
    marqueeFontSize?: number;
    marqueeFontColor?: string;
    marqueeOpacity?: number;
    marqueeShowMode?: 'roll' | 'flicker';
    marqueeSpeed?: string;
    marqueeDoubleEnabled?: 'Y' | 'N';
    watermarkEnabled?: 'Y' | 'N';
    watermarkType?: 'fixed' | 'nickname';
    watermarkContent?: string;
    watermarkFontSize?: 'small' | 'middle' | 'large';
    watermarkOpacity?: number;
  };
}

export interface CategoryProfile {
  cataid: string;
  userid: string;
  playerid: string;
  ext: CategoryProfileExt;
  createtime: string;
  status: 'Y' | 'N';
  name: string;
}

export interface CategoryProfileExt {
  watermark_diaph: string;
  hlsLevel: string;
  definition: string;
  watermarkurl1: string;
  watermarkurl2: string;
  width: string;
  bw: string;
  watermarkurl3: string;
  isEdu: string;
  watermark_show: string;
  autoplay: string;
  height: string;
  closeview: string;
  watermarklocation: string;
  keepsource: string;
  adownload: string;
}

/**
 * 创建专辑请求参数
 */
export interface CreateAlbumDto {
  title: string;
}

/**
 * 创建专辑响应
 */
export interface CreateAlbumResDto {
  album: {
    albumId: string;
    title: string;
    createTime: string;
  };
}

/**
 * 专辑信息
 */
export interface AlbumInfo {
  albumId: string;
  userId: string;
  title: string;
  status: string;
  ext: string;
  createdTime: string;
  lastModified: string;
}

/**
 * 创建专辑分组请求参数
 */
export interface CreateAlbumGroupDto {
  albumId: string;
  title?: string;
}

/**
 * 创建专辑分组响应
 */
export interface CreateAlbumGroupResDto {
  groupId: string;
  title: string;
  albumId: string;
  createTime: string;
}

/**
 * 专辑分组视频信息
 */
export interface AlbumGroupVideo {
  videoPoolId: string;
  title: string;
  coverImage: string;
  coverImageBig: string;
  duration: number;
  durationFormatted: string;
  playCount: number;
  status: number;
}

/**
 * 专辑分组信息
 */
export interface AlbumGroup {
  id: number;
  userId: string;
  albumId: string;
  title: string;
  videoCount: number;
  status: string;
  rank: number;
  ext: any;
  createdTime: string;
  lastModified: string;
  videos?: AlbumGroupVideo[];
}

/**
 * 获取专辑分组列表响应
 */
export interface GetAlbumGroupsResDto {
  album: AlbumInfo;
  groups: AlbumGroup[];
}

/**
 * 添加视频到专辑分组请求参数
 */
export interface AddVideosToGroupDto {
  id: number;
  vids: string;
}

/**
 * 添加视频到专辑分组响应
 */
export interface AddVideosToGroupResDto {
  status: string;
  message: string;
  statusCode: number;
  data: any;
  success: boolean;
}

/**
 * 专辑视频列表查询参数
 */
export interface AlbumVideoListParams {
  page?: number;
  pageSize?: number;
  keyword?: string;
  searchType?: string;
  status?: number;
  cataid?: number;
  videoid?: string;
  order?: string;
  containSubCata?: boolean;
  seed?: number;
  startTime?: number;
  endTime?: number;
}

/**
 * 专辑视频项
 */
export interface AlbumVideoItem {
  video_pool_id: string;
  cataid: string;
  catatree: string;
  userid: string;
  title: string;
  ext: Ext;
  tag: string;
  describ: string;
  publish_url: string;
  adminid: string;
  lmodify: string;
  ptime: string;
  times: string;
  digg: string;
  status: number;
  field1: string;
  field2: string;
  ordertime: number;
  size: string;
  storage_type: string;
}

/**
 * 专辑视频列表响应
 */
export interface AlbumVideoListResponse {
  description: string;
  contents: AlbumVideoItem[];
  pageSize: number;
  page: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

/**
 * 从专辑分组中移除视频请求参数
 */
export interface RemoveVideoFromGroupDto {
  /** 分组ID */
  id: number;
  /** 视频ID */
  vid: string;
}

/**
 * 从专辑分组中移除视频响应
 */
export interface RemoveVideoFromGroupResDto {
  status: string;
  message: string;
  statusCode: number;
  data: any;
  success: boolean;
}

/**
 * 修改专辑设置
 */
export interface UpdateAlbumDto {
  albumId: string;
  title?: string;
  describ?: string;
  coverType?: 'image' | 'video';
  coverContent?: string;
  coverBtnTip?: string;
  themeColor?: string;
  bgColor?: 'black' | 'white' | 'transparent';
  align?: 'left' | 'center' | 'right';
  titleShowFlag?: 'Y' | 'N';
}

export interface SharePageFoolterSettingResult {
  isFreePackageUser: 'Y' | 'N';
  sharePageFooterEnabled: 'Y' | 'N';
  sharePageFooterContent: string;
  sharePageFooterUrl: string;
}

export interface UpdateSharePageFooterDto {
  sharePageFooterContent?: string;
  sharePageFooterUrl?: string;
  sharePageFooterEnabled?: 'Y' | 'N';
}

export interface getHostSettingResult {
  userid: string;
  enableHost: string | null;
  disableHost: string | null;
  settingType: number;
  domainNum: number;
}

export interface UpdateHostSettingResult {
  disableHost?: string;
  enableHost?: string;
  settingType?: number;
}

// 移动视频参数类型
export interface MoveVideoDto {
  from: number;
  target: number;
  vid: string;
  targetVid?: string;
}
