# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

cuplayer-admin 是一个基于 Vue 2.7 + TypeScript + Pinia 的视频管理后台系统，使用 Polyv 生态工具链构建。

## 开发命令

- `pnpm dev` - 启动开发服务器（test 环境）
- `pnpm dev:pre` - 启动 pre 环境开发服务器
- `pnpm dev:prod` - 启动 prod 环境开发服务器
- `pnpm build:dev` - 构建 dev 环境
- `pnpm build:test` - 构建 test 环境
- `pnpm build:pre` - 构建 pre 环境
- `pnpm build:prod` - 构建 prod 环境
- `pnpm lint` - 运行 ESLint 检查
- `pnpm eslint` - 运行 ESLint 并自动修复
- `pnpm stylelint` - 运行 Stylelint 并自动修复
- `pnpm prettier` - 运行 Prettier 格式化
- `pnpm lint:all` - 运行所有 lint 检查

## 技术栈

- **框架**: Vue 2.7 + TypeScript
- **状态管理**: Pinia + pinia-plugin-persistedstate
- **UI 组件**: @polyv/polyv-ui
- **构建工具**: @polyv/web-cli (基于 Rspack)
- **路由**: Vue Router 3
- **HTTP 客户端**: @polyv/request-core + 自定义插件
- **样式**: SCSS + Stylelint
- **代码规范**: ESLint + Prettier

## 项目结构

```
src/
├── apis/          # API 接口定义
├── components/     # 公共组件
├── hooks/         # 自定义 Hooks
├── layout/        # 布局组件
├── pages/         # 页面组件
├── request/       # HTTP 请求封装
├── store/         # Pinia 状态管理
├── styles/        # 样式文件
├── tools/         # 工具函数
├── types/         # TypeScript 类型定义
└── utils/         # 工具类
```

## 核心功能模块

1. **安全视频管理** - 视频上传、编辑、分类管理
2. **专辑管理** - 视频专辑创建和内容设置
3. **二维码生成** - 视频分享二维码
4. **微信分享** - 微信分享功能
5. **账户信息** - 用户信息管理

## 开发注意事项

- 使用 `@/` 别名指向 `src/` 目录
- API 请求使用 `BaseRestfulAPI` 类封装
- 状态管理使用 Pinia，支持持久化存储
- 组件开发遵循 Vue 2.7 Composition API
- 样式使用 SCSS，遵循 Polyv UI 设计规范
- 环境配置通过 `polyv.config.mjs` 管理

## 测试

项目使用 Polyv 内置测试框架，运行 `pnpm test` 启动测试。测试文件位于 `test/` 目录。

## 部署

使用 `pnpm publish:test|pre|prod` 命令发布到对应环境，部署到 Polyv OSS 服务。

<!-- gitnexus:start -->

# GitNexus — Code Intelligence

This project is indexed by GitNexus as **cuplayer-admin** (6224 symbols, 8868 relationships, 201 execution flows). Use the GitNexus MCP tools to understand code, assess impact, and navigate safely.

> If any GitNexus tool warns the index is stale, run `npx gitnexus analyze` in terminal first.

## Always Do

- **MUST run impact analysis before editing any symbol.** Before modifying a function, class, or method, run `gitnexus_impact({target: "symbolName", direction: "upstream"})` and report the blast radius (direct callers, affected processes, risk level) to the user.
- **MUST run `gitnexus_detect_changes()` before committing** to verify your changes only affect expected symbols and execution flows.
- **MUST warn the user** if impact analysis returns HIGH or CRITICAL risk before proceeding with edits.
- When exploring unfamiliar code, use `gitnexus_query({query: "concept"})` to find execution flows instead of grepping. It returns process-grouped results ranked by relevance.
- When you need full context on a specific symbol — callers, callees, which execution flows it participates in — use `gitnexus_context({name: "symbolName"})`.

## Never Do

- NEVER edit a function, class, or method without first running `gitnexus_impact` on it.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis.
- NEVER rename symbols with find-and-replace — use `gitnexus_rename` which understands the call graph.
- NEVER commit changes without running `gitnexus_detect_changes()` to check affected scope.

## Resources

| Resource                                        | Use for                                  |
| ----------------------------------------------- | ---------------------------------------- |
| `gitnexus://repo/cuplayer-admin/context`        | Codebase overview, check index freshness |
| `gitnexus://repo/cuplayer-admin/clusters`       | All functional areas                     |
| `gitnexus://repo/cuplayer-admin/processes`      | All execution flows                      |
| `gitnexus://repo/cuplayer-admin/process/{name}` | Step-by-step execution trace             |

## CLI

| Task                                         | Read this skill file                                        |
| -------------------------------------------- | ----------------------------------------------------------- |
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus/gitnexus-exploring/SKILL.md`       |
| Blast radius / "What breaks if I change X?"  | `.claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?"             | `.claude/skills/gitnexus/gitnexus-debugging/SKILL.md`       |
| Rename / extract / split / refactor          | `.claude/skills/gitnexus/gitnexus-refactoring/SKILL.md`     |
| Tools, resources, schema reference           | `.claude/skills/gitnexus/gitnexus-guide/SKILL.md`           |
| Index, status, clean, wiki CLI commands      | `.claude/skills/gitnexus/gitnexus-cli/SKILL.md`             |

<!-- gitnexus:end -->
