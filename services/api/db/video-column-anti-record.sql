-- Select the configured cuplayer database. Apply only when SHOW COLUMNS confirms this column is absent.
-- Existing rows remain NULL (disabled); do not enable 防录屏 for existing customer content automatically.
ALTER TABLE `video_column`
  ADD COLUMN `anti_record_config` TEXT NULL COMMENT '专栏级防录屏配置 JSON，NULL=关闭';
