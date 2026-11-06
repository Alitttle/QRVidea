# GitHub 协作流程

## 首次发布

仓库管理员执行：

```powershell
cd D:\QRVeo-GitHub
git status
git add .
git commit -m "chore: initialize QRVeo monorepo"
git remote add origin https://github.com/<account>/<repository>.git
git push -u origin main
```

也可以在 GitHub Desktop 中选择 `File -> Add local repository`，再点击 `Publish repository`。

## 每天开始工作

```powershell
git switch main
git pull --rebase origin main
```

## 开发功能

```powershell
git switch -c feature/member-feature-name
```

修改并验证后：

```powershell
git status
git diff
git add apps/b-admin
git commit -m "feat: describe the change"
git push -u origin feature/member-feature-name
```

在 GitHub 创建 Pull Request，由另一名队员合并。

## GitHub Desktop

1. 点击 `Fetch origin` 或 `Pull origin`。
2. 修改代码。
3. 检查 `Changes` 列表。
4. 填写 Commit summary。
5. 点击 `Commit to main` 或 `Commit to feature-branch`。
6. 点击 `Push origin`。

Commit 只保存到本机，Push 才会上传。
