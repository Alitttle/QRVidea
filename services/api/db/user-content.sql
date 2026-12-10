-- Run on the configured cuplayer database before deploying the content-management API.
CREATE TABLE IF NOT EXISTS `user_content` (
  `id` varchar(34) NOT NULL,
  `userid` varchar(50) NOT NULL,
  `accountId` varchar(50) NOT NULL,
  `type` varchar(10) NOT NULL,
  `name` varchar(255) NOT NULL,
  `mime` varchar(128) NOT NULL DEFAULT '',
  `size` bigint NOT NULL DEFAULT 0,
  `url` text NULL,
  `storageId` varchar(34) NULL,
  `status` varchar(10) NOT NULL,
  `createdAt` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_content_owner_state_time` (`userid`, `status`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
