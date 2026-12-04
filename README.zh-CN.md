<p align="right">
  <a href="https://github.com/gulucaptain/SnapDAG-Skill/blob/main/README.md"><img src="assets/lang-en-off.png" height="28" alt="English"></a>
  <a href="https://github.com/gulucaptain/SnapDAG-Skill/blob/main/README.zh-CN.md"><img src="assets/lang-zh-on.png" height="28" alt="简体中文"></a>
</p>

<p align="center">
  <img src="assets/banner.zh-CN.png" width="100%" alt="SnapDAG：把对话变成可追问的思维导图">
</p>

<p align="center">
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="assets/btn-demo.zh-CN.png" height="44" alt="观看演示"></a>&nbsp;
  <a href="#安装技能"><img src="assets/btn-skill.zh-CN.png" height="44" alt="安装技能"></a>
</p>

<br>

<p align="center">
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="assets/demo-preview.gif" width="88%" alt="演示：点击节点后提问，回答沿着这条路径生成；按住 ⌘ 点选其他节点作为附加知识"></a>
  <br>
  <sub>点击动图观看完整演示视频（英文，70 秒）</sub>
</p>

<br>

## 为什么是 SnapDAG

在一条长对话里探索一个问题，所有分支都挤在同一个上下文里。回头追问方案 B 时，模型还带着方案 A 的细节。

SnapDAG 把每次问答变成一个节点。在某个节点下追问时，只把根节点到它的这条路径发给模型。别的分支里有用的内容，按住 ⌘ 点一下，那个节点会作为附加知识单独带上。

<p align="center">
  <img src="assets/how-it-works.zh-CN.svg" width="78%" alt="在“B 的风险”下追问：主路径带完整上下文，⌘ 点选的节点只带自身内容，其他分支不带入">
</p>

## 开始使用

<p align="center">
  <img src="assets/start.zh-CN.png" width="100%" alt="两种开始方式：在 SnapDAG 里直接提问，或者载入已有的对话">
</p>

**在应用里开始。** 打开 SnapDAG，输入一个问题。回答里有并列方案时，每个方案自动成为一个节点。点任意节点继续追问。

**从对话开始。** 装了技能之后，对你的 Agent 说“把这段对话载入 SnapDAG”。它会按主题切分对话，让你选要保留的主题，给出大纲，确认后生成导图。你的问题保留原话。

**需要联网？** SnapDAG 页面里的提问不能联网。点**复制到对话**，交给你的 Agent 带着搜索和文件问，问完说“写回导图”，回答会挂回原来的节点下。

## 功能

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

## 安装技能

<a href="skills/snapdag/SKILL.md"><img src="assets/btn-skillmd.zh-CN.png" height="40" alt="查看 SKILL.md"></a>

SnapDAG 是标准的 `SKILL.md` 技能，任何支持技能的 Agent 都能用。把文件夹复制到你的 Agent 的技能目录：

```bash
cp -r skills/snapdag <你的 Agent 技能目录>/
```

如果是通过上传文件安装技能的对话应用，把 `skills/snapdag` 文件夹打包成 zip 上传即可。

<details>
<summary><b>快捷键</b></summary>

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
<summary><b>实现方式</b></summary>

<br>

```
SnapDAG/
├── app/index.html           导图应用，单个 HTML 文件
├── skills/snapdag/SKILL.md  Agent 技能
└── assets/                  图片和演示视频
```

`app/index.html` 是在线应用，用到宿主提供的三个能力：`db` 存导图，`sample` 向模型提问，`downloads` 下载 Markdown。直接用浏览器打开会进入本地模式：可以浏览和下载，内容只存在本浏览器，不能提问。

导图存在宿主的文档数据库里，每个节点一个文档，几个回答同时写入也不会互相覆盖：

```
maps/<mapId>                 {title, createdAt, updatedAt, origin}
maps/<mapId>/nodes/<nodeId>  {p, k, t, a, s, r, c}
```

| 字段 | 含义 |
|---|---|
| `p` | 父节点 id，根节点为 `null` |
| `k` | `q` 问答节点，`o` 方案节点 |
| `t` | 问题原文，或方案名 |
| `a` | Markdown 正文 |
| `s` | 问答节点的短标题 |
| `r` | 附加知识引用的节点 id |
| `c` | 创建时间（毫秒），同级节点按它排序 |

</details>

## 隐私

导图默认只有你自己能看到。从分享菜单共享 SnapDAG 后，能打开的人可以读到其中所有导图。

## 路线图

- [x] 多导图、拖动换父节点、编辑、撤销、停止、并行提问、搜索
- [x] Agent 技能：载入对话、从第一问开始、写回导图
- [ ] 本地版：数据存成本地文件，任意命令行 Agent 都可以作为后端
- [ ] 共享前的隐私提示
- [ ] 开源发布

<br>

<p align="center">
  <img src="assets/logo.svg" width="36" alt="SnapDAG logo">
  <br>
  <sub>Branch your thinking.</sub>
</p>
