# Git 复习文档（12 月闭卷背诵与刷题）

# 第一章 必背概念

- Git：分布式版本控制系统。
- 工作区：当前编辑文件所在区域。
- 暂存区：下一次提交准备纳入的内容。
- 本地仓库：保存本地提交历史。
- 远程仓库：服务器上的仓库副本。
- 分支：指向提交历史的可移动引用，用于隔离开发工作。
- 冲突：Git 无法自动决定如何整合不同修改时产生的待解决状态。

**【必背流程】**修改文件 → `git add` → 暂存区 → `git commit` → 本地仓库 → `git push` → 远程仓库。

# 第二章 命令闭卷默写

```bash
# 查看 Git 版本
git --version

# 配置提交用户名
git config --global user.name "Your Name"

# 配置提交邮箱
git config --global user.email "you@example.com"

# 初始化仓库
git init

# 查看仓库状态
git status

# 查看工作区差异
git diff

# 暂存文件
git add main.py

# 查看暂存区差异
git diff --staged

# 创建提交
git commit -m "Fix product validation"

# 查看提交历史
git log --oneline

# 创建并切换功能分支
git switch -c feature/order

# 切换回主分支
git switch main

# 合并功能分支
git merge feature/order

# 查看远程仓库
git remote -v

# 获取远程更新
git fetch

# 拉取并整合远程更新
git pull

# 推送并设置上游分支
git push -u origin main

# 克隆远程仓库
git clone URL

# 丢弃工作区未暂存修改
git restore main.py

# 将文件移出暂存区
git restore --staged main.py

# 从 Git 跟踪中移除文件但保留本地文件
git rm --cached .env
```

# 第三章 高频区别

| 对比 | 区别 |
|---|---|
| Git / GitHub | 版本控制工具 / 代码托管平台 |
| add / commit | 暂存修改 / 保存本地提交 |
| commit / push | 保存到本地仓库 / 推送到远程 |
| fetch / pull | 获取更新 / 获取并整合 |
| 工作区 / 暂存区 | 当前文件 / 下一次提交候选内容 |
| restore / revert | 恢复文件状态 / 创建反向提交 |
| revert / reset | 保留共享历史并反向提交 / 移动分支指针并可能重置状态 |

# 第四章 场景刷题

1. 新项目如何初始化 Git？
2. 如何只提交 `product_manager.py`？
3. 如何查看暂存区里具体改了什么？
4. 如何创建并切换到 `feature/add-product`？
5. 如何把功能分支合并到 main？
6. 如何查看远程仓库地址？
7. 如何只获取远程更新但不合并？
8. `.env` 已被跟踪，后来加到 `.gitignore`，为什么仍然显示？怎么处理？
9. 密钥已经推送到远程仓库，应该先做什么？
10. 冲突解决后还要做哪两件事？

# 第五章 Git 面试题

1. Git 解决什么问题？
2. 工作区、暂存区、本地仓库有什么区别？
3. 为什么 Git 需要暂存区？
4. `git add` 和 `git commit` 分别做什么？
5. `git commit` 后为什么还要 `git push`？
6. `git fetch` 和 `git pull` 有什么区别？
7. 分支有什么价值？
8. 什么情况下会产生合并冲突？如何解决？
9. `.gitignore` 有什么作用？为什么已跟踪文件不受新增规则影响？
10. API Key 不小心提交并 push，如何处理？
11. `git restore`、`git revert`、`git reset` 有什么区别？

# 第六章 闭卷验收

- [ ] 不看资料写出初始化、暂存、提交、查看历史命令。
- [ ] 解释四个区域。
- [ ] 独立创建、切换、合并分支。
- [ ] 能配置远程仓库并推送。
- [ ] 能区分 fetch 和 pull。
- [ ] 能处理一次冲突并运行测试。
- [ ] 能解释密钥泄露后的吊销/轮换流程。
