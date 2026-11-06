# 团队协作 API

所有接口都需要管理端 `x-auth-token`，并由服务端按登录账号解析工作区，客户端不能传入或切换工作区 ID。

## 数据模型

- `team_workspace`：每个主账号一个工作区。
- `team_member`：工作区成员，角色为 `owner/admin/editor/viewer`；可关联已有 `cc_user_children` 子账号，也可创建待接受邮箱邀请。
- `team_task`：任务标题、描述、状态、优先级、负责人、截止日期和可选内容关联。
- `team_share`：引用现有素材、视频或超级二维码，并记录查看、评论、编辑权限。
- `team_activity`：成员邀请、角色变化、任务和共享操作动态。
- `team_notification`：任务指派、角色变化和内容共享通知。

## 权限

- `owner`：全部权限，可授予管理员。
- `admin`：管理成员、任务和共享；不能授予管理员或修改其他管理员。
- `editor`：创建任务和共享；只能更新自己创建或被指派的任务。
- `viewer`：只读。

前端能力位仅用于交互提示，所有写操作均在服务端重新校验当前成员角色。

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/team-collaboration/overview` | 工作区、成员、任务、共享、动态、通知、统计与可邀请子账号 |
| GET | `/team-collaboration/members` | 成员列表 |
| POST | `/team-collaboration/members/invite` | 邀请已有子账号或邮箱 |
| POST | `/team-collaboration/members/:memberId/role` | 修改协作角色 |
| POST | `/team-collaboration/members/:memberId/remove` | 移除成员 |
| GET | `/team-collaboration/tasks` | 任务列表 |
| POST | `/team-collaboration/tasks` | 创建任务 |
| POST | `/team-collaboration/tasks/:taskId/update` | 更新任务 |
| POST | `/team-collaboration/tasks/:taskId/delete` | 删除任务 |
| GET | `/team-collaboration/resources` | 当前工作区可共享的素材、视频和超级二维码 |
| GET | `/team-collaboration/shares` | 内容共享列表 |
| POST | `/team-collaboration/shares` | 创建共享 |
| POST | `/team-collaboration/shares/:shareId/revoke` | 取消共享 |
| GET | `/team-collaboration/activities` | 协作动态 |
| GET | `/team-collaboration/notifications` | 当前成员通知 |
| POST | `/team-collaboration/notifications/read` | 单条或全部标记已读 |

## 邮箱邀请

邮箱邀请先保存为 `pending`。当已有同邮箱子账号登录并访问团队协作时，服务端会将待接受邀请绑定到该子账号并切换为 `active`。当前版本不依赖邮件服务发送链接。
