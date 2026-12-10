import { UserContent } from '../content/content.entity';
import { User } from '../user/entity/user.entity';
import {
  UploadVideoQueue,
  VideoPoolAll,
  videoPartitionEntities,
} from '../video/entity/video_pool.entity';
import {
  Classify,
  ClassifyVideo,
  VideoSetting,
} from '../video/entity/video_setting.entity';
import { VideoEntityFactory } from '../video/entity/video.entity';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { Packagetype } from '../user/entity/packagetype.entity';
import { CataEntityFactory } from '../cata/entity/cata.entity';
import { CataProfile } from '../cata/entity/cata_profile.entity';
import { VideoMonthlyEntityFactory } from '../video/entity/video_monthly.entity';
import { VideoLog } from '../video/entity/video_log.entity';
import { Album } from '../album/entity/album.entity';
import { AlbumGroup } from '../album/entity/album-group.entity';
import { Flow } from '../resource-check/entity/flow.entity';
import { SpaceStat } from '../resource-check/entity/space-stat.entity';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { UserConfigEntity } from '../user/entity/user-config.entity';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { HostSetting } from '../video/entity/host-setting.entity';
import { PlayProfile } from '../video/entity/play-profile.entity';
import { Ccuserjoinitem } from '../video/entity/ccuserjoinitem.entity';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerOAuth } from '../viewer/entity/viewer-oauth.entity';
import { VTag } from '../viewer/entity/vtag.entity';
import { ViewerToTag } from '../viewer/entity/viewer-to-tag.entity';
import { ViewerToUser } from '../viewer/entity/viewer-to-user.entity';
import { ViewerVideoLike } from '../viewer/entity/viewer-video-like.entity';
import {
  VideoColumn,
  VideoColumnToViewer,
  VideoColumnViewerStat,
} from '../video-column/entities/video-column.entity';
import { VideoColumnAccessPermission } from '../video-column/entities/video-column-access-permission.entity';
import {
  ColumnFormTemplate,
  ViewerFormRecord,
} from '../video-column/entities/column-form-template.entity';
import { SuperAdmin } from '../super-manager/entities/super-admin.entity';
import { Material } from '../material/entity/material.entity';
import { MaterialReplaceLog } from '../material/entity/material-replace-log.entity';
import { MaterialGroup } from '../material/entity/material-group.entity';
import { MaterialTag } from '../material/entity/material-tag.entity';
import { MaterialToTag } from '../material/entity/material-to-tag.entity';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import {
  UserCategoryItem,
  UserVideoCategory,
} from '../user-video-category/entities/user-video-category.entity';
import { VideoOutline } from '../video/entity/video_outline.entity';
import { SubtitleTask } from '../video/entity/subtitle_task.entity';
import { CataContentItem } from '../cata-content-item/entities/cata-content-item.entity';
import { PaymentOrder } from '../billing/entities/payment-order.entity';
import { BillingCustomer } from '../billing/entities/billing-customer.entity';
import { VideoColumnLearningMaterial } from '../video-column/entities/video-column-learning-material.entity';
import { SuperAuditAlert } from '../super-manager/platform/entities/super-audit-alert.entity';
import { SuperAuditSyncMeta } from '../super-manager/platform/entities/super-audit-sync-meta.entity';
import { NotificationLog } from '../notification/entity/notification-log.entity';
import { CustomDomain } from '../custom-domain/entity/custom-domain.entity';
import { DeleteVideoQueue } from '../video/entity/delete-video-queue.entity';
import { ChildApplication } from '../user-children/entities/application.entity';
import { ChildrenAreaAccess } from '../user-children/entities/children-area-access.entity';
import { WatchStatsDaily } from '../overview/watch-stats-daily.entity';
import { UserDailyStats } from '../overview/entities/user-daily-stats.entity';
import { UserHourlyStats } from '../overview/entities/user-hourly-stats.entity';
import { VideoWeeklyStatsEntityFactory } from '../overview/entities/video-weekly-stats.entity';
import {
  TeamActivity,
  TeamMember,
  TeamNotification,
  TeamShare,
  TeamTask,
  TeamWorkspace,
} from '../team-collaboration/entities/team-collaboration.entity';

/** cuplayer（default）连接实体，与 app.module 一致 */
export const cuplayerConnectionEntities = [
  UserContent,
  User,
  // Billing commits quota changes in the same cross-database MySQL transaction.
  AvailableTraffic,
  VideoSetting,
  Viewer,
  ViewerOAuth,
  VTag,
  ViewerToTag,
  ViewerToUser,
  ViewerVideoLike,
  Classify,
  ClassifyVideo,
  VideoColumn,
  VideoColumnToViewer,
  VideoColumnViewerStat,
  VideoColumnAccessPermission,
  ColumnFormTemplate,
  ViewerFormRecord,
  SuperAdmin,
  UserVideoCategory,
  UserCategoryItem,
  VideoOutline,
  CataContentItem,
  PaymentOrder,
  BillingCustomer,
  VideoColumnLearningMaterial,
  SuperAuditAlert,
  SuperAuditSyncMeta,
  NotificationLog,
  TeamWorkspace,
  TeamMember,
  TeamTask,
  TeamShare,
  TeamActivity,
  TeamNotification,
  /** 实体声明 database=cuplayer；TasksService 从 default 注入 */
  CustomPage,
];

/** polyv（primary）连接实体，与 app.module 一致 */
export const polyvConnectionEntities = [
  CcUserChildren,
  AvailableTraffic,
  Packagetype,
  UploadVideoQueue,
  VideoPoolAll,
  ...Object.values(videoPartitionEntities),
  ...Array.from(CataEntityFactory.entities.values()),
  ...Array.from(VideoEntityFactory.entities.values()),
  CataProfile,
  VideoLog,
  AlbumGroup,
  Album,
  UserConfigEntity,
  UserConfigItemEntity,
  HostSetting,
  PlayProfile,
  Ccuserjoinitem,
  Flow,
  SpaceStat,
  Material,
  MaterialGroup,
  MaterialTag,
  MaterialToTag,
  MaterialReplaceLog,
  CustomPage,
  CustomDomain,
  SubtitleTask,
  DeleteVideoQueue,
  ChildApplication,
  ChildrenAreaAccess,
];

/** polyv_analytics 连接实体，与 app.module 一致 */
export const analyticsConnectionEntities = [
  ...Array.from(VideoMonthlyEntityFactory.entities.values()),
  WatchStatsDaily,
  UserDailyStats,
  UserHourlyStats,
  ...Array.from(VideoWeeklyStatsEntityFactory.entities.values()),
];
