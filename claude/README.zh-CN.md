# SnapDAG · Claude 版

[English](README.md)

这是 SnapDAG 的 Claude 版：一个技能（`skills/snapdag/`），在 Claude 网页版和桌面版里打开你自己的 SnapDAG 页面。另外还有一个**可选**的本机服务：在 Claude 桌面版里，页面里的问题改由**你电脑上的 Claude Code** 回答，Claude 自带的联网搜索和网页阅读都能用，不依赖第三方搜索服务，也没有它们的免费额度限制。

没装本机服务时，页面照常能用，回答来自页面内的 Claude；装了以后，在桌面版里自动改用本机 Claude。

## 工作方式

```
SnapDAG 页面（Claude 里的 artifact）
  ├─ 在 Claude 桌面版、装了本机服务：通过本机 MCP 服务 host:snapdag
  │     └─ 你的 Claude Code（claude -p，只开 WebSearch、WebFetch）
  └─ 在网页版 / 手机 / 别人打开共享页面 / 本机服务没运行：
        └─ 页面内的 Claude（sample），由你连接的搜索连接器联网
```

| | 本机 Claude（桌面版） | 页面内的 Claude（其他情况） |
|---|---|---|
| 联网 | Claude 自带搜索 + 阅读网页原文 | 搜索连接器（Parallel Search / Exa / Tavily） |
| 回答里的网页图片 | 下载后显示，并保存成页面自己的图片 | 显示成可点开的图片框（页面不能直接加载网上的图片） |
| 额度 | 你的 Claude Code 账号（订阅或你自己的 API key） | 你的 Claude 账号 + 搜索服务的额度 |
| 需要 | 安装本机服务 | 无（联网需连接搜索连接器） |

页面自动选择，没有切换按钮。提问框只留了 **+**（添加图片；也可以直接粘贴截图或拖进来）、思考深度和“提问”。页面右上角的**自定义**里能看到“回答来自”哪里，也能关掉“回答时联网”（对两种方式都有效，选择会被记住）。

需要读文件、跑代码时，直接在对话里问，再让 Claude 写回导图。

## 安装

### 1. 技能

把 `skills/snapdag/` 装成技能，然后在对话里说“打开 SnapDAG”。

```bash
cp -r skills/snapdag ~/.claude/skills/      # Claude Code / 桌面版的 Code 标签页
```

在 Claude 网页版或桌面版的对话里，可以把 `skills/snapdag` 文件夹打包成 zip，在技能设置里上传（前提是你的组织允许添加技能）。

### 2. 本机服务（可选，只在 Claude 桌面版里生效）

前提：macOS 或 Linux（Windows 需要官方安装的 `claude.exe`）、Node.js 20+、[Claude Code](https://code.claude.com) 已安装，并且你**自己**在终端运行过 `claude` 完成登录（或设置了你自己的 `ANTHROPIC_API_KEY`）。

```bash
cd SnapDAG/claude
node scripts/install.mjs
```

然后**完全退出**并重新打开 Claude 桌面版（macOS 用 ⌘Q）。打开你的 SnapDAG 页面，点右上角“刷新连接”。第一次用本机 Claude 时，Claude 会请你允许页面使用本机服务 snapdag，点允许。

安装脚本会：
- 找到你的 Claude Code（也可以用 `--claude /路径/claude` 指定）并检查能否运行；
- 把 `dist/server.mjs` 复制到 `~/.snapdag-claude/`（避开 macOS 对“文稿”文件夹的访问授权）；
- 在 Claude 桌面版的 `claude_desktop_config.json` 里登记 `snapdag`，改动前先备份原文件；配置文件不是有效 JSON 时不做任何改动。

其他命令：`node scripts/install.mjs --dry-run`（只显示要改什么）、`--uninstall`（移除）。更新 SnapDAG 后重新运行一次安装脚本，并在对话里说“更新 SnapDAG”，让 Claude 用新版页面重新发布你的页面（导图数据不受影响）。

页面声明的能力（技能会替你声明）：

```json
{"db": {}, "sample": {"images": true}, "assets": {}, "downloads": {},
 "mcp": {"servers": [
   {"server": "host:snapdag", "tools": ["status", "start_answer", "get_answer", "cancel_answer", "fetch_image"]},
   {"server": "Parallel Search", "tools": ["web_search"]},
   {"server": "Exa", "tools": ["web_search_exa"]},
   {"server": "Tavily", "tools": ["tavily_search"]}]}}
```

## 图片

- **页面里提问时附的图**：点 **+** 选图，或直接粘贴、拖进提问框。图片存成页面自己的图片，显示在问题下方，追问时会一起发给 Claude。
- **把对话整理成导图、写回导图时**：技能会逐轮清点对话里的图（你附的图、Claude 生成或展示过的图），上传到你的页面，挂到对应节点：你附的图显示在问题下方，Claude 的图显示在回答里原来的位置。找不到原文件的图，会在节点里留一行说明，并在回复里告诉你缺了哪几张。
- **回答里的网页图片**：页面本身只能显示它自己的图片。用本机 Claude 时，本机服务会下载这些图片（只限公开的 HTTPS 地址、PNG/JPEG/WebP/GIF、每张 700 KB 以内），页面显示出来并保存成自己的图片，之后在网页版、手机上也能看到。没有本机服务时，显示成可以点开原图的图片框。

## 设置（可选）

在运行安装脚本前设置这些环境变量，会一起写进配置：

| 变量 | 作用 | 默认 |
|---|---|---|
| `SNAPDAG_MODEL` | 回答用的模型（如 `opus`、`sonnet`） | 你的 Claude Code 默认模型 |
| `SNAPDAG_SAFE_MODE` | `0` 时加载你的 CLAUDE.md、hooks、插件 | 开（隔离） |
| `SNAPDAG_MAX_JOBS` | 同时回答的数量上限 | 3 |

页面的“快速 / 标准 / 深入”对应 Claude Code 的 effort：low / medium / high。

## 安全与隐私

- 本机 Claude 只开 `WebSearch` 和 `WebFetch`：不能读写文件、不能运行命令，也不加载你的 MCP 服务器、CLAUDE.md、hooks 和插件（`--safe-mode`）。工作目录是空的 `~/.snapdag-claude/work`。
- 下载网页图片时只访问公开的 HTTPS 地址：本机、局域网和保留地址一律拒绝，重定向也逐个检查。
- 网页内容可能夹带针对 AI 的指令。本机 Claude 能读网页，理论上可能被诱导去访问别的网址并带上当前分支的内容；它碰不到你电脑上的文件，但涉及未发表研究的分支，可以先在“自定义”里关掉“回答时联网”再问。
- 用量算在你自己的 Claude Code 账号上。SnapDAG 不替你登录，也不保存任何凭据。
- 页面关闭后 5 分钟内没人来取的回答会自动停止；单个回答最长 15 分钟。
- 目前只有页面的主人能在 Claude 桌面版里用本机服务；你共享出去的页面，别人打开时用页面内的 Claude。

## 排查

| 现象 | 处理 |
|---|---|
| “自定义”里显示回答来自“Claude（页面内）” | 确认在 Claude 桌面版里打开；运行过安装脚本并完全重启了 Claude；点“刷新连接” |
| “本机服务没有运行” | 同上；或在 Claude 桌面版的开发者设置里查看 snapdag 的日志 |
| “还没有登录” | 在终端运行 `claude` 登录，或设置你自己的 `ANTHROPIC_API_KEY` 后重新运行安装脚本 |
| “找不到 Claude Code” | 安装 Claude Code 后重新运行安装脚本，或用 `--claude` 指定路径 |
| 网页图片没显示，只有图片框 | 正在用页面内的 Claude，或那个地址不是公开的图片；页面是旧版时，说“更新 SnapDAG” |
| 整理出的导图里缺图 | 把原图发到对话里，告诉 Claude 属于哪个节点，让它补上 |
| 对话里想检查 | 让 Claude 调用 snapdag 的 `status` 工具 |

## 开发

```bash
npm install
npm run build   # 由 src/snapdag 生成 skills/snapdag，打包 dist/server.mjs
npm test        # 本机服务、任务、MCP 协议、构建检查
python3 test/e2e/page_e2e.py   # 可选：用 Playwright 模拟 Claude 跑页面场景
```

| 路径 | 内容 |
|---|---|
| `src/snapdag/app/index.html`、`src/snapdag/SKILL.md` | 页面和技能的源文件，只在这里改 |
| `scripts/page.mjs`、`scripts/skill.mjs` | 构建时加上本机服务、**+** 菜单、网页图片；锚点对不上时构建会直接报错 |
| `skills/snapdag/` | 构建结果，也就是发布的技能，不要手改 |
| `server/` → `dist/server.mjs` | 本机服务 |

Codex 版的面板也由 `src/snapdag/app/index.html` 构建（见 [`../codex`](../codex)）。改了页面后，在 `../codex` 里运行 `npm run sync-ui && npm run build && npm test`。
