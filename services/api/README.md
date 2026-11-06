# 酷播云 Node.js 服务端项目

## 项目简介
本项目是酷播云服务端的 Node.js 实现，使用 NestJS 框架开发。项目主要提供用户管理、视频管理、认证授权等功能。

## 技术栈
- 框架：NestJS
- 数据库：MySQL
- 缓存：Redis
- 配置：`src/config`（按环境 local / development / production）
- 短信服务：阿里云短信
- 邮件服务：Nodemailer
- API 文档：Swagger

## 开发模式
项目支持自定义开发模式，可以通过以下方式启用：

1. 在 Cursor IDE 中，选择 "Custom Mode"
2. 使用 `custom-mode-prompts/dev.md` 作为提示词
3. 启用后可以使用以下测试相关指令：
   - `/test {文件路径或类名}` - 生成完整的单元测试文件
   - `/test method {类名} {方法名}` - 为特定方法生成测试用例
   - `/test integration {服务名}` - 生成集成测试代码
   - `/test decorator {装饰器名}` - 为自定义装饰器生成测试

示例：
```bash
/test auth.service                    # 为 AuthService 生成测试
/test src/user/user.controller.ts     # 为指定路径的控制器生成测试
/test method AuthService sendPhoneCode # 为特定方法生成测试
/test integration RedisService        # 生成集成测试
/test decorator Lock                  # 为装饰器生成测试
```

## 数据库说明
项目使用两个独立的数据库：

### 1. 保利威数据库 (polyv)
- 数据库名：polyv
- 主要用途：存储保利威点播系统相关数据
- 注意事项：
  - 该数据库的表结构应尽量避免修改
  - 主要用于读取操作
  - 包含用户、视频等核心数据

### 2. 酷播云数据库 (cuplayer)
- 数据库名：cuplayer
- 主要用途：存储酷播云系统特有数据
- 注意事项：
  - 该数据库是从 Java 版本迁移而来
  - 包含大量历史数据
  - 可以添加新表，但修改现有表结构需要谨慎
  - 建议以增加表为主，避免修改现有表结构

## 环境要求
- Node.js >= 16
- MySQL >= 5.7
- Redis >= 6.0

## 安装和运行

### 安装依赖
```bash
npm install
```

### 开发环境运行

| 命令 | `NODE_ENV` | 适用场景 |
|------|------------|----------|
| `npm run dev-local` | `local` | **本机开发**（MySQL/Redis 在 `127.0.0.1`） |
| `npm run dev` | `development` | 连测试机内网 `10.101.11.5`，需 VPN/跳板，否则 `ETIMEDOUT` |

本机开发（需已启动本地 MySQL、Redis，并存在 `polyv` / `cuplayer` / `polyv_analytics` 库）：

```bash
npm run dev-local
```

连远程测试库（需能访问 `10.101.11.5`）：

```bash
npm run dev
```

### 生产环境运行
```bash
npm run build
npm run start:prod
```

### 使用 PM2 运行（开发环境）
```bash
npm run pm2-dev
```

## 项目结构
```
src/
├── auth/           # 认证相关
├── common/         # 公共组件
├── config/         # 配置文件
├── user/           # 用户相关
├── video/          # 视频相关
└── main.ts         # 应用入口
```

## 配置说明
配置在 `src/config` 中按环境合并（`index.ts` + `local.ts` / `development.ts` / `production.ts`）。

需在环境文件中填写 **`dataSource`**（原 Apollo `backend.vod-datasource`）：
- `dataSource.mysql.cuplayer|primary|analytics|live`：`url`（`jdbc:mysql://...`）、`username`、`password`
- `dataSource.redis.vod|vodV2|singlepoint`：`host`、`port`、`password`

其它原 Apollo 项对应字段：`wxAppletLogin`、`legacyAliyunOss`、`imageAliyunBuckets`、`registerEmailDefaultTemplate`、`videoDfnNumMap` 等，见 `src/config/interface.ts` 与 `defaults.ts` 占位。

## 服务端口
- 开发环境：3015
- 生产环境：3015

## API 文档
- 开发环境：http://172.18.144.54:3015/api

## 注意事项
1. 数据库操作需要特别注意，尤其是对保利威数据库的操作
2. 新增功能时优先考虑在酷播云数据库中创建新表
3. 修改现有表结构时需要充分评估影响
4. 生产环境部署前需要确保配置正确