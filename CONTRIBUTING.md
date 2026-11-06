# 贡献规范

## 分支

从最新的 `main` 创建功能分支：

```powershell
git switch main
git pull --rebase origin main
git switch -c feature/short-description
```

## 提交前检查

```powershell
git status
git diff
```

只暂存本次任务涉及的文件。不要使用未经检查的 `git add .`。

## 提交信息

建议使用以下前缀：

- `feat:` 新功能
- `fix:` 修复问题
- `style:` 仅视觉样式调整
- `refactor:` 不改变行为的重构
- `docs:` 文档
- `chore:` 构建、依赖或维护工作

示例：

```text
fix: keep only one sidebar group expanded
```

## Pull Request

提交前至少完成：

1. 相关页面的本地构建。
2. A、B 普通后台或超管后台中受影响流程的浏览器验证。
3. 控制台无新增报错。
4. 确认没有数据库、媒体、真实 `.env` 或 License 进入提交。
