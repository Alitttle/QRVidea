/**
 * API 接口类型定义
 */

// 用户信息类型
export interface Viewer {
  id: string
  nickname: string
  avatar: string
  email: string
  phone: string
  created_at: string
  updated_at: string
}

// OAuth 信息类型
export interface ViewerOAuth {
  id: string
  viewer_id: string
  provider: string
  openid: string
  unionid: string
  nickname: string
  avatar: string
  created_at: string
  updated_at: string
}

// 微信登录响应数据类型
export interface WechatLoginData {
  viewer: Viewer
  viewerOAuth: ViewerOAuth
  isNewViewer: boolean
  token: string
}

// 表单字段类型枚举
export type FormFieldType = 'name' | 'text' | 'textarea' | 'phone' | 'email' | 'radio' | 'checkbox' | 'region' | 'image'

// 表单字段定义
export interface FormField {
  fieldKey: string
  fieldLabel: string
  fieldType: FormFieldType
  required?: boolean
  maxLength?: number
  placeholder?: string
  options?: string[]
}

// 表单模板
export interface FormTemplate {
  id: number
  name: string
  description?: string
  fields: FormField[]
}

// 信息登记记录状态
export type FormRecordStatus = 'not_submitted' | 'pending_review' | 'approved' | 'rejected'

// 信息登记弹出时机
export type FormShowTiming = 'now' | 'before_subscribe' | 'after_subscribe'

// 观众信息登记状态响应
export interface ViewerFormStatusData {
  required: boolean
  recordStatus: FormRecordStatus
  canWatch: boolean
  showTiming?: FormShowTiming
  formTemplate?: FormTemplate
  lastFormData?: Record<string, any>
  reviewNote?: string
}

// 观众提交信息登记响应
export interface SubmitFormResponseData {
  needReview: boolean
  canWatch: boolean
}

// 专栏详情 API 响应数据类型
export interface SharePageFooterView {
  visible: boolean
  content: string
  url: string
}

export interface ColumnDetailData {
  columnId: number
  userId?: string
  columnName: string
  columnIntro: string
  coverUrl: string
  columnDesc: string
  publishChannel: string
  antiRecord?: {
    enabled: boolean
    contentType: 'fixed' | 'nickname' | 'nicknamePhone' | null
  } | null
  shelfStatus: number
  shelfAt: Record<string, any>
  accessType: string
  /** white / deepBlue / red / gold / whiteSlide；缺省按旧版滑动模版 */
  appearanceStyle?: string
  formNeedReview?: boolean
  formShowBeforeSubscribe?: boolean
  formTemplate?: {
    id: number
    name: string
  } | null
  classify?: {
    user?: {
      userId?: string
    }
  }
  created_at: string
  updated_at: string
}

// 专栏订阅状态 API 响应数据类型
export interface ColumnSubscriptionStatusData {
  isSubscribed: boolean
}

// 视频列表项 API 响应数据类型
export interface VideoListItem {
  videoPoolId: string
  title: string
  coverImage: string
  coverImageBig: string
  duration: number
  durationFormatted: string
  playCount: number
  status: number
  describ: string
  intro: string
  updateTime: string
  viewCount: number;
  totalLikeCount: string;
  pdfMaterialId?: string;
  pdfUrl?: string;
  pdfTitle?: string;
  antiRecordEnabled?: boolean;
}

// 视频列表分页数据 API 响应数据类型
export interface VideoListData {
  list: VideoListItem[]
  total: number
  page: number
  pageSize: number
}

export interface LearningMaterialItem {
  materialId: string
  title: string
  fileSize: number
  fileUrl: string
  source?: 'video' | 'column'
}

export interface ColumnLearningMaterialsData {
  enabled: boolean
  list: LearningMaterialItem[]
}

