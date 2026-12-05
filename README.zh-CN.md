<div align="center">

# <img src="assets/logo.svg" height="44" align="top" alt="logo"> SnapDAG

### 把对话变成可追问的思维导图

在任意节点下追问，只带这一条分支的上下文　|　支持 Claude 和 Codex

<p>
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="https://img.shields.io/badge/%E6%BC%94%E7%A4%BA-YouTube-e0393e?style=flat-square&labelColor=2D3348&logo=youtube&logoColor=white" alt="演示视频"></a>
  <a href="https://github.com/gulucaptain/SnapDAG-Skill/blob/main/README.md"><img src="https://img.shields.io/badge/README-English-2563eb?style=flat-square&labelColor=2D3348&logo=readme&logoColor=white" alt="English README"></a>
  <a href="https://github.com/gulucaptain/SnapDAG-Skill/stargazers"><img src="https://img.shields.io/github/stars/gulucaptain/SnapDAG-Skill?style=flat-square&logo=github&label=Stars&color=F0A500&labelColor=2D3348" alt="GitHub stars"></a>
  <a href="#安装"><img src="https://img.shields.io/badge/Agent_Skill-SKILL.md-1b2430?style=flat-square&labelColor=2D3348&logo=markdown&logoColor=white" alt="Agent 技能"></a>
  <a href="#安装"><img src="https://img.shields.io/badge/Codex-%E6%8F%92%E4%BB%B6-10a37f?style=flat-square&labelColor=2D3348" alt="Codex 插件"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-5d6672?style=flat-square&labelColor=2D3348" alt="MIT 许可证"></a>
</p>

</div>

<p align="center">
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="assets/banner.zh-CN.png" width="92%" alt="SnapDAG：把对话变成可追问的思维导图"></a>
</p>

<p align="center">👆 点击观看 70 秒演示：沿分支追问、⌘ 点选附加知识、把对话载入导图</p>

<br>

## 🧠 原理：一条分支，一份上下文

在一条长对话里探索一个问题，所有分支都挤在同一个上下文里。回头追问方案 B 时，模型还带着方案 A 的细节。

SnapDAG 把每次问答变成一个节点。在某个节点下追问时，只把根节点到它的这条路径发给模型。别的分支里有用的内容，按住 ⌘ 点一下，那个节点会作为附加知识单独带上。

<p align="center">
  <img src="assets/how-it-works.zh-CN.svg" width="78%" alt="在“B 的风险”下追问：主路径带完整上下文，⌘ 点选的节点只带自身内容，其他分支不带入">
</p>

## 🎬 70 秒看懂 SnapDAG

<p align="center">
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="assets/demo-preview.gif" width="88%" alt="演示：点击节点后提问，回答沿着这条路径生成；按住 ⌘ 点选其他节点作为附加知识"></a>
</p>

## 🚀 开始使用：在对话里一句话启动

<p align="center">
  <img src="assets/start.zh-CN.png" width="100%" alt="两种开始方式：打开 SnapDAG 直接提问，或者把当前对话整理成导图">
</p>

SnapDAG 都是在你和 Claude 或 Codex 的对话框里使用的，有两种开始方式：

**1. 一开始就打开 SnapDAG。** 在新对话里说“打开 SnapDAG”。Claude 会回复你自己那份 SnapDAG 页面的链接（第一次会先帮你建好）；Codex 会在对话旁边打开 SnapDAG 面板。在导图里输入第一个问题，回答里有并列方案时，每个方案自动成为一个节点。点任意节点继续追问。

**2. 把当前对话整理成导图。** 已经聊了一段？说“用 SnapDAG 整理这段对话”。它会按主题切分对话，让你选要保留的主题，给出大纲，确认后生成导图并打开。你的问题保留原话。

也可以直接带着问题开始：说“用 SnapDAG 帮我研究 X”。它会先在对话里回答这个问题，再把这一问一答作为新导图的根节点。

**需要联网？** Codex 版的回答可以自己联网搜索。Claude 版在 Claude 桌面版里装上[本机服务](claude/README.zh-CN.md)后，由你自己的 Claude Code 回答，用 Claude 自带的搜索和网页阅读；在网页版、手机上或没装本机服务时，通过你在 Claude 里连接的搜索连接器联网（Parallel Search、Exa 或 Tavily；Parallel Search 不用注册）：对 Agent 说“帮我连接搜索连接器”，连好后点页面右上角的“刷新连接”。联网开关在页面的“自定义”里。需要读文件或其他工具时，在对话里问，问完说“写回导图”，回答会挂回对应的节点下。

**有图片？** 提问时点提问框左边的 **+** 附图，或直接粘贴截图。把对话整理成导图、写回导图时，对话里的图片（你附的图、AI 生成或展示过的图）会一起挂到对应节点上。回答里的网页图片也会显示出来：Codex 版由插件下载；Claude 版由本机服务下载并保存，没有本机服务时显示成可以点开原图的图片框。

## ✨ 能做什么

<p align="center">
  <img src="assets/feature-1.zh-CN.png" width="32%" alt="拖动换父节点">
  <img src="assets/feature-2.zh-CN.png" width="32%" alt="随时撤销">
  <img src="assets/feature-3.zh-CN.png" width="32%" alt="并行回答，随时停止">
  <br>
  <img src="assets/feature-4.zh-CN.png" width="32%" alt="搜索和键盘">
  <img src="assets/feature-5.zh-CN.png" width="32%" alt="带到对话里问">
  <img src="assets/feature-6.zh-CN.png" width="32%" alt="导出和外观">
</p>

另外还有：多张导图集中管理，节点可以直接编辑，提问框实时显示这次带了多少上下文。路径太长时，较远的节点只带开头 500 字。

<a id="安装"></a>

## 📦 安装：Claude 版和 Codex 版

SnapDAG 有两个版本，导图完全一样，按你用的应用选择。

| | Claude 版 | Codex 版 |
|---|---|---|
| 运行在 | Claude（artifact 页面） | Codex 桌面版（插件） |
| 回答来自 | 你的 Claude 账号，可通过搜索连接器联网；桌面版装上本机服务后，由你的 Claude Code 回答，自带联网 | 你已登录的 Codex 账号，可联网搜索 |
| 导图保存在 | Claude 的 artifact 存储 | 你电脑上的 `~/.snapdag/` |
| 文件夹 | [`claude/`](claude) | [`codex/`](codex) |

### ⚡ 最省事：交给你的 Agent 安装

把仓库地址发到对话里，让 Agent 帮你装：

> 帮我安装 SnapDAG：https://github.com/gulucaptain/SnapDAG-Skill ，按它 README 里的安装步骤来。

- **在 Codex 里**，Codex 会克隆仓库并运行安装脚本；它请求执行命令时点允许即可。装完重启 Codex。
- **在 Claude 里**（网页版或桌面版），Claude 会取回 `claude/skills/snapdag` 文件夹，打包成一个技能文件。从 Claude 给出的文件卡片保存为技能即可（前提是你的组织允许添加技能）。

装好后说“打开 SnapDAG”。如果你的 Agent 不能执行命令或下载文件，就按下面的步骤手动安装。

### 🔧 手动安装

**Claude 版**是标准的 `SKILL.md` 技能。把文件夹复制到你的 Agent 的技能目录：

```bash
cp -r claude/skills/snapdag <你的 Agent 技能目录>/
```

如果是通过上传文件安装技能的对话应用，把 `claude/skills/snapdag` 文件夹打包成 zip 上传即可。

然后对 Claude 说“打开 SnapDAG”。第一次使用时，Claude 会用技能里自带的 `app/index.html` 为你发布一份自己的应用并给出链接，之后一直用这个页面。应用需要在 Claude 网页版或桌面版里使用，那里的页面才能保存数据、向 Claude 提问。

想在 Claude 桌面版里用你自己的 Claude Code 回答（自带联网、网页图片），再装本机服务（需要 Node.js 20+ 和已登录的 Claude Code），装完完全退出并重新打开 Claude 桌面版。详见 [claude/README.zh-CN.md](claude/README.zh-CN.md)。

```bash
cd SnapDAG-Skill/claude && node scripts/install.mjs
```

**Codex 版**需要 macOS、Node.js 22.13+，以及已登录的 Codex CLI。安装后重启 Codex，在聊天里选择 SnapDAG。详见 [codex/README.zh-CN.md](codex/README.zh-CN.md)。

```bash
git clone https://github.com/gulucaptain/SnapDAG-Skill.git
cd SnapDAG-Skill/codex && node scripts/install.mjs
```

<details>
<summary><b>⌨️ 快捷键</b></summary>

<br>

| 按键 | 作用 |
|---|---|
| `Enter` / `Shift+Enter` | 发送 / 换行 |
| `⌘` + 点击 | 把节点加为附加知识 |
| `←` `→` `↑` `↓` | 父节点 / 子节点 / 上一个、下一个同级节点 |
| `/` | 搜索节点 |
| `Delete` | 删除选中的分支 |
| `⌘Z` | 撤销删除或移动 |
| 双击空白处 | 缩放到整张导图 |

</details>

<details>
<summary><b>🛠️ 实现方式</b></summary>

<br>

```
SnapDAG/
├── claude/                       Claude 版（见 claude/README.zh-CN.md）
│   ├── skills/snapdag/           发布的技能：SKILL.md + app/index.html（构建生成）
│   ├── src/snapdag/              技能和导图应用的源文件
│   └── server/                   可选的本机服务（Claude 桌面版）
├── codex/                        Codex 版插件（见 codex/README.zh-CN.md）
├── assets/                       图片和演示视频
└── LICENSE
```

Codex 版的界面由 `claude/src/snapdag/app/index.html` 构建而来，只替换平台层：导图存进本地 SQLite 文件，回答来自 Codex App Server。

`app/index.html` 是在线应用，用到宿主提供的五个能力：`db` 存导图，`sample` 向模型提问（可附图片），`assets` 保存图片，`downloads` 下载 Markdown，`mcp` 连接本机服务 `host:snapdag`（Claude 桌面版），或通过用户自己的搜索连接器联网（Parallel Search、Exa 或 Tavily）。直接用浏览器打开会进入本地模式：可以浏览和下载，内容只存在本浏览器，不能提问。

导图存在宿主的文档数据库里，每个节点一个文档，几个回答同时写入也不会互相覆盖：

```
maps/<mapId>                 {title, createdAt, updatedAt, origin}
maps/<mapId>/nodes/<nodeId>  {p, k, t, a, s, r, im, c}
```

| 字段 | 含义 |
|---|---|
| `p` | 父节点 id，根节点为 `null` |
| `k` | `q` 问答节点，`o` 方案节点 |
| `t` | 问题原文，或方案名 |
| `a` | Markdown 正文 |
| `s` | 问答节点的短标题 |
| `r` | 附加知识引用的节点 id |
| `im` | Claude 版：提问时附带图片的 id。回答里的图片以 `/_blob/<id>` 写在正文里，显示为图片（Codex 版把图片以 `snapdag-asset://` 链接写在 Markdown 里） |
| `c` | 创建时间（毫秒），同级节点按它排序 |

</details>

## 🔒 隐私：导图存在哪里

**Claude 版：**导图默认只有你自己能看到。从分享菜单共享 SnapDAG 后，能打开的人可以读到其中所有导图。用页面内的 Claude 联网时，搜索词会发给你选的搜索连接器；用本机服务时，回答和联网用的是你自己的 Claude Code 账号。

**Codex 版：**导图保存在你电脑上的 `~/.snapdag/`。每次提问只把所问的分支（和其中的图片）发给 Codex。

## 🗺️ 路线图

- [x] 多导图、拖动换父节点、编辑、撤销、停止、并行提问、搜索
- [x] Agent 技能：载入对话、从第一问开始、写回导图
- [x] Codex 版：桌面插件，导图存在本机，回答可联网搜索
- [x] 提问可附图片，回答可画示意图
- [x] Claude 版本机服务：用你自己的 Claude Code 回答，自带联网和网页图片
- [x] 把对话载入导图时，对话里的图片一起带上
- [x] 开源发布（MIT）
- [ ] 共享前的隐私提示
- [ ] Codex 版支持 Windows 和 Linux

## 📖 引用

如果 SnapDAG 对你的研究或写作有帮助，欢迎引用：

```bibtex
@misc{snapdag2026,
  title        = {SnapDAG: Turning Conversations into Mind Maps You Can Keep Asking},
  author       = {{SnapDAG contributors}},
  year         = {2026},
  howpublished = {\url{https://github.com/gulucaptain/SnapDAG-Skill}}
}
```

## 📄 许可证

[MIT](LICENSE)。Codex 版用到的第三方依赖见 [codex/THIRD_PARTY_NOTICES.md](codex/THIRD_PARTY_NOTICES.md)。

## 🤝 参与贡献

欢迎提 Issue、提功能建议，也欢迎分享你用 SnapDAG 做的导图。如果它对你有帮助，点个 ⭐ 能让更多人看到它。

<br>

<p align="center">
  <img src="assets/logo.svg" width="36" alt="SnapDAG logo">
  <br>
  <sub>Branch your thinking.</sub>
</p>
