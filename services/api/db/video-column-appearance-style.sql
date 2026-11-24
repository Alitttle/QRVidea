-- Select the configured cuplayer database. Apply only when SHOW COLUMNS confirms this column is absent.
-- Review existing definitions instead of running this twice; no explicit row backfill is required.
ALTER TABLE `video_column`
  ADD COLUMN `appearance_style` varchar(20) NOT NULL DEFAULT 'whiteSlide'
  COMMENT '外观风格：white/deepBlue/red/gold/whiteSlide';
