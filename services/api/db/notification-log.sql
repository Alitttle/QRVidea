-- Select the configured cuplayer database before applying to a fresh installation.
-- Existing tables are not changed by this statement; review SHOW CREATE TABLE first.
CREATE TABLE IF NOT EXISTS `notification_log` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `userid` varchar(50) COLLATE utf8_unicode_ci NOT NULL COMMENT '主账号 id',
  `type` varchar(20) NOT NULL COMMENT 'expire_30/expire_15/expire_7/flow_80/flow_95/space_80/space_95',
  `trigger_date` date NOT NULL COMMENT '触发日（Asia/Shanghai）',
  `channel` varchar(32) NOT NULL COMMENT '发送渠道',
  `status` varchar(32) NOT NULL COMMENT 'sent/failed_no_quota/failed_other/skipped_no_openid/skipped_pending_package/skipped_no_template',
  `wx_errcode` int DEFAULT NULL,
  `detail` varchar(512) COLLATE utf8_unicode_ci DEFAULT NULL COMMENT '补充说明，不含个人联系方式',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_notification_log_user_type_date` (`userid`, `type`, `trigger_date`),
  KEY `idx_notification_log_trigger_date` (`trigger_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci COMMENT='客户提醒发送记录';

-- 历史 pending 行保留为审计痕迹，不自动重发；不得为迁移重建表或清空历史结果。
-- Do not rebuild the table or delete historical results. Back up payload before considering its removal.
-- Optional reviewed migration only (not executed by this script): ALTER TABLE notification_log DROP COLUMN payload;
-- Optional reviewed migration only: ALTER TABLE notification_log MODIFY COLUMN status varchar(32) NOT NULL
-- COMMENT 'sent/failed_no_quota/failed_other/skipped_no_openid/skipped_pending_package/skipped_no_template';
