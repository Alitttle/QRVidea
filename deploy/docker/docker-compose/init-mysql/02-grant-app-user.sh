#!/bin/bash
# MySQL 官方镜像只给 MYSQL_USER 授权 MYSQL_DATABASE（默认 cuplayer）。
# API 还需要 polyv / polyv_analytics，在此补齐（仅首次初始化数据目录时执行）。
set -euo pipefail
APP_USER="${MYSQL_USER:-vod}"
mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" -e "
  GRANT ALL PRIVILEGES ON polyv.* TO '${APP_USER}'@'%';
  GRANT ALL PRIVILEGES ON cuplayer.* TO '${APP_USER}'@'%';
  GRANT ALL PRIVILEGES ON polyv_analytics.* TO '${APP_USER}'@'%';
  FLUSH PRIVILEGES;
"
