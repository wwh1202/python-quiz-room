# Git 学习文档（12 月修订版：从第一天开始实操）

> **目标：**能在自己的 Python 项目中独立完成初始化、提交、分支、合并、远程同步、冲突处理和密钥保护。

# 第一章 Git 是什么

## 1.1 定义

**【必背】**Git 是分布式版本控制系统，用于记录文件变化、管理版本、比较差异、创建分支和协作开发。Git 是工具；GitHub/GitLab 是代码托管与协作平台。

## 1.2 四个区域

**【必背】**
1. 工作区：当前正在编辑的文件。
2. 暂存区：下一次提交准备纳入的内容。
3. 本地仓库：保存本地提交历史。
4. 远程仓库：服务器上的仓库副本。

流程：**工作区修改 → `git add` → 暂存区 → `git commit` → 本地仓库 → `git push` → 远程仓库**。

# 第二章 初始化与身份配置

```bash
# 查看 Git 是否安装
git --version

# 设置提交记录使用的用户名
git config --global user.name "Your Name"

# 设置提交记录使用的邮箱
git config --global user.email "you@example.com"

# 在当前项目目录初始化 Git 仓库
git init

# 查看当前仓库状态
git status
```

**【必背】**`git init` 创建本地仓库；`git status` 查看文件处于什么状态。

# 第三章 暂存、提交与查看差异

```bash
# 查看工作区中尚未暂存的修改差异
git diff

# 把指定文件放入暂存区
git add main.py

# 把当前目录下所有变更放入暂存区
git add .

# 查看暂存区与上次提交之间的差异
git diff --staged

# 把暂存区内容保存为一次提交
git commit -m "Add product search"

# 查看简洁提交历史
git log --oneline
```

**【必背】**
- `add`：选择哪些修改进入下一次提交。
- `commit`：把暂存区内容保存为本地提交。
- `push`：把本地提交推送到远程。
- commit 不等于 push。

# 第四章 .gitignore 与密钥保护

## 4.1 Python 项目 .gitignore

```gitignore
# 忽略 Python 虚拟环境
.venv/

# 忽略 Python 字节码缓存
__pycache__/

# 忽略 pytest 缓存
.pytest_cache/

# 忽略环境变量和密钥文件
.env

# 忽略日志目录
logs/
```

## 4.2 已经被跟踪的文件

**【必背】**`.gitignore` 主要影响尚未被 Git 跟踪的文件；已跟踪文件不会因为后来加入忽略规则而自动停止跟踪。

```bash
# 从 Git 索引中移除 .env，但保留本地文件
git rm --cached .env

# 提交停止跟踪的变更
git commit -m "Stop tracking local env file"
```

如果 API Key 已经 push 到远程，**立即在服务提供方吊销并轮换密钥**。仅删除文件或补 `.gitignore` 不足以保护已泄露密钥。

# 第五章 分支与合并

```bash
# 查看本地分支
git branch

# 创建 feature 分支并切换过去
git switch -c feature/product-search

# 切换回 main 分支
git switch main

# 把 feature 分支合并到当前分支
git merge feature/product-search
```

**【必背】**分支用于隔离开发工作；合并把一个分支的变更整合到当前分支。

# 第六章 远程仓库

```bash
# 查看已配置的远程仓库
git remote -v

# 添加名为 origin 的远程仓库地址
git remote add origin https://github.com/用户名/仓库名.git

# 把当前 main 分支推送到 origin，并设置上游跟踪
git push -u origin main

# 克隆远程仓库到本地
git clone https://github.com/用户名/仓库名.git

# 获取远程更新并整合到当前分支
git pull

# 只获取远程提交信息，不自动合并
git fetch
```

**【必背】**`fetch` 只获取；`pull` 通常等于 fetch 后再整合（具体整合方式受配置影响）。

# 第七章 冲突处理

**【必背流程】**
1. `git status` 找出冲突文件。
2. 打开文件，查看 `<<<<<<<`、`=======`、`>>>>>>>`。
3. 根据业务逻辑整理最终代码并删除冲突标记。
4. 运行程序和测试。
5. `git add` 冲突文件。
6. `git commit` 完成合并。

```bash
# 查看冲突状态
git status

# 冲突解决后把文件标记为已解决并暂存
git add product_manager.py

# 完成合并提交
git commit -m "Resolve merge conflict"
```

# 第八章 撤销与恢复

- `git restore file`：丢弃工作区中该文件未暂存的修改。
- `git restore --staged file`：把文件从暂存区移回工作区，保留工作区内容。
- `git revert <commit>`：创建一个新提交，反向撤销指定提交，适合共享历史。
- `git reset`：移动当前分支指针；`--hard` 风险高，会丢弃工作区/暂存区内容。
- `git commit --amend`：修改最近一次提交；已共享提交谨慎使用。

```bash
# 丢弃指定文件尚未暂存的修改
git restore main.py

# 将指定文件从暂存区移回工作区
git restore --staged main.py

# 创建一个新提交来反向撤销指定提交
git revert <commit_id>
```

# 第九章 项目日常工作流

1. `git status` 查看当前状态。
2. 创建功能分支。
3. 修改代码并运行测试。
4. `git diff` 检查差异。
5. `git add` 暂存需要提交的文件。
6. `git diff --staged` 再检查一次。
7. `git commit` 提交。
8. `git push` 推送并创建 PR/MR（团队协作时）。

### 本篇刷题

1. 在库存项目中初始化 Git 并完成第一次提交。
2. 修改一个函数，查看 `git diff`，只暂存该文件并提交。
3. 创建 `feature/search` 分支，完成一个小功能并合并。
4. 创建 `.gitignore`，确认 `.venv` 不进入 Git 状态。
5. 模拟 `.env` 已经被跟踪，再执行 `git rm --cached .env`。
6. 解释 fetch 与 pull 的区别。
7. 模拟两个分支修改同一行并解决冲突。

### 本篇面试题

1. Git 解决什么问题？Git 和 GitHub 有什么区别？
2. 工作区、暂存区、本地仓库、远程仓库有什么区别？
3. 为什么要先 add 再 commit？
4. commit 和 push 有什么区别？
5. fetch 和 pull 有什么区别？
6. 什么是分支？为什么开发时使用分支？
7. 合并冲突如何解决？
8. `.gitignore` 为什么无法忽略已经跟踪的文件？
9. API Key 已经 push 到 GitHub 怎么处理？
10. `restore`、`revert`、`reset` 有什么区别？
