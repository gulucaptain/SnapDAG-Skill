# SnapDAG（Codex 版）

[English](README.md)

SnapDAG 把对话变成一张可以继续追问的思维导图。这个文件夹是 Codex 版：一个 Codex 桌面版插件，在侧边面板里打开导图。在导图里提的问题，由你已登录的 Codex 账号回答，答案流式写进节点并自动保存。

导图本身和 [`../claude`](../claude) 里的 Claude 版一样：同样的画布、分支、方案节点和上下文规则。

> 状态：首个公开预览版（0.2.0），在 macOS 的 Codex 桌面版上测试过。

## 🧰 系统要求

- macOS，装有 Codex 桌面版
- Codex CLI，并已登录（`codex login`）
- Node.js 22.13 或更高版本

## 📦 安装、更新与卸载

```sh
git clone https://github.com/gulucaptain/SnapDAG-Skill.git
cd SnapDAG-Skill/codex
node scripts/install.mjs
```

然后重启 Codex。在任意对话里说 **“打开 SnapDAG”**，导图会在对话旁边打开；说 **“用 SnapDAG 整理这段对话”**，会把当前对话整理成导图。也可以从插件入口选择 SnapDAG。

`dist/` 已经打包好，不需要 `npm install`。安装脚本会注册一个名为 `snapdag-local` 的本地插件源，安装 `snapdag-codex` 插件，并创建数据文件夹。

**更新：**`git pull`，再运行一次 `node scripts/install.mjs`，重启 Codex。导图数据不受影响。

**卸载：**在 Codex 的插件设置里移除 SnapDAG，再运行 `codex plugin marketplace remove snapdag-local`。导图会留在 `~/.snapdag/`，删掉这个文件夹才会清除。

## 🚀 怎么用

- **沿分支提问。**选中一个节点再提问，回答只看得到从根节点到这个节点的路径。
- **引用其他分支。**按住 ⌘/Ctrl 点击其他节点，把它们作为补充上下文。只发送这些节点自身的内容，不带它们所在的整条分支。
- **方案拆成节点。**回答里有 2–6 个并列方案时，每个方案成为一个节点，可以分别追问。
- **停止、重新回答、编辑。**停止会保留已生成的部分。重新回答会替换旧的方案节点，但你已经在下面追问过的方案会保留。
- **图片。**粘贴截图、拖进提问框，或点提问框左边的 **+** 选“图片”，可附 PNG、JPEG、GIF、WebP，每张不超过 8 MB；发送前图片显示在输入框下方。问题、路径和引用里的图片会一起发给 Codex，每次最多 8 张，离当前问题近的优先。点击任意图片可以放大查看。把对话载入导图时，对话里的图片也会一起保存到对应节点。
- **链接和网页图片。**回答里的链接会在浏览器里打开。回答里的网页图片由插件下载（只接受公开的 HTTPS 地址，不超过 8 MB），和附件一起保存。
- **示意图。**回答里可以有 Mermaid 或 SVG 示意图，面板里直接画出来。
- **模型和深度。**在“自定义 → 回答模型”里选模型。快速 / 标准 / 深入分别对应 low / Codex 默认 / high 推理深度。状态栏显示实际使用的模型和深度。
- **带到对话。**点 **+** 里的“带到对话”，把这条分支和你的问题发到 Codex 主对话里，那里还能读文件、运行代码；说“写回导图”，回答会挂回这个节点下。
- **下载**任意导图为 Markdown（Codex 不允许面板直接下载时，会存到“下载”文件夹）。
- 还没发送的**问题草稿**按导图保存。

分支很长时，压缩方式和面板提示一致：路径超过约 2.4 万字后，较早步骤的回答截成前 500 字，离当前问题最近的两步保留全文。

## 🤖 回答是怎么生成的

插件会为面板在后台启动官方的 Codex App Server。每个问题在一个独立的临时会话里回答：

- 只读沙箱，关闭命令执行、应用、其他插件和写文件；
- 允许联网搜索，用于需要最新资料的问题；
- 上下文只有所选分支和引用，不会带上你主聊天的历史。

回答会计入你的 Codex 用量。

## 🔒 数据保存在你的电脑上

导图保存在你电脑上的 `~/.snapdag/`：

- `snapdag.sqlite` 是全部导图；
- `assets/` 是附带的图片和下载的网页图片。

运行安装脚本前设置 `SNAPDAG_DATA_DIR`，可以换到别的文件夹。备份时先退出 Codex，再复制整个文件夹。目前删除节点不会删除它的图片文件。

## ⚠️ 已知限制

- 只在 macOS 上测过。启动脚本是 shell 脚本，暂不支持 Windows。
- 同一个 Codex 窗口里最多同时生成三个回答。一个回答 10 分钟没有任何新进展时会自动停止，并保留已生成的部分。
- 面板提示 “thread not found” 时，关闭导图，再从聊天里重新打开。

## 🩺 常见问题

- **Codex 里找不到 SnapDAG。**安装后要重启 Codex。可以运行 `codex plugin marketplace list`，确认 `snapdag-local` 指向这个文件夹。
- **提示“回答服务未连接”，或者回答一直不开始。**在终端运行 `codex login`，把 Codex CLI 更新到最新，再点“刷新连接”。后台的报错记录在 `~/.snapdag/codex.log`。
- **找不到 Node.js。**安装 Node.js 22.13 或更高版本，再运行一次 `node scripts/install.mjs`；安装脚本会记下要用哪个 Node.js。
- **移动或重命名了这个文件夹。**在新位置再运行一次 `node scripts/install.mjs`。

## 🛠️ 开发

```sh
npm ci
npm run sync-ui   # 把 ../claude/src/snapdag/app/index.html 复制到 app/upstream.html
npm run build     # 重新生成 dist/
npm test
```

`scripts/build.mjs` 保留 Claude 版的界面，只替换平台层（存储、提问、停止、重连、图片上传）。`npm run probe:answer`、`probe:image`、`probe:reconnect` 会用你的 Codex 账号在临时文件夹里真实提问，会消耗额度。

目录结构见英文 README。

## 📄 许可证

MIT，见 [LICENSE](../LICENSE)。第三方依赖见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
