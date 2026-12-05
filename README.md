<div align="center">

# <img src="assets/logo.svg" height="44" align="top" alt="logo"> SnapDAG

### Turn conversations into mind maps you can keep asking

Follow up on any node with only that branch as context　|　For Claude and Codex

<p>
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="https://img.shields.io/badge/Demo-YouTube-e0393e?style=flat-square&labelColor=2D3348&logo=youtube&logoColor=white" alt="Demo on YouTube"></a>
  <a href="https://github.com/gulucaptain/SnapDAG-Skill/blob/main/README.zh-CN.md"><img src="https://img.shields.io/badge/README-%E4%B8%AD%E6%96%87-2563eb?style=flat-square&labelColor=2D3348&logo=readme&logoColor=white" alt="中文 README"></a>
  <a href="https://github.com/gulucaptain/SnapDAG-Skill/stargazers"><img src="https://img.shields.io/github/stars/gulucaptain/SnapDAG-Skill?style=flat-square&logo=github&label=Stars&color=F0A500&labelColor=2D3348" alt="GitHub stars"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Agent_Skill-SKILL.md-1b2430?style=flat-square&labelColor=2D3348&logo=markdown&logoColor=white" alt="Agent skill"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Codex-plugin-10a37f?style=flat-square&labelColor=2D3348" alt="Codex plugin"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-5d6672?style=flat-square&labelColor=2D3348" alt="MIT license"></a>
</p>

</div>

<p align="center">
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="assets/banner.png" width="92%" alt="SnapDAG — Turn conversations into mind maps you can keep asking."></a>
</p>

<p align="center">👆 Click to watch the 70-second demo: asking along a branch, ⌘-click knowledge, and loading a chat into a map</p>

<br>

## 🧠 How it works: one branch, one context

In one long chat, every branch of a question ends up in the same context. Ask about option B, and the model is still carrying the details of option A.

SnapDAG turns each question and answer into a node. When you follow up under a node, only the path from the root to that node goes to the model. Something useful in another branch? ⌘-click it, and that one node comes along as extra knowledge.

<p align="center">
  <img src="assets/how-it-works.svg" width="78%" alt="Asking under “B’s risks”: the main path is sent in full, the ⌘-clicked node brings only its own content, other branches are left out.">
</p>

## 🎬 See it in 70 seconds

<p align="center">
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="assets/demo-preview.gif" width="88%" alt="Click a node and ask; the answer grows along that path. ⌘-click another node to bring it in as extra knowledge."></a>
</p>

## 🚀 Get started from your chat

<p align="center">
  <img src="assets/start.png" width="100%" alt="Two ways to start: open SnapDAG and ask, or turn the chat you are in into a map.">
</p>

You use SnapDAG from your chat with Claude or Codex. There are two ways in:

**1. Open SnapDAG at the start.** In a new chat, say *“Open SnapDAG”*. Claude replies with a link to your own SnapDAG page (it sets the page up the first time); Codex opens the SnapDAG panel beside the chat. Type your first question in the map. When an answer lists parallel options, each one becomes its own node. Click any node to keep asking.

**2. Turn the current chat into a map.** Already deep in a conversation? Say *“Organize this conversation with SnapDAG”*. The agent splits the chat into topics, lets you pick which ones to keep, shows an outline, and after you confirm builds the map and opens it. Your questions are kept word for word.

You can also start with a question: *“Use SnapDAG to research X”*. The agent answers it in the chat first, then makes that answer the root of a new map.

**Need the web?** In the Codex edition, answers can search the web on their own. In the Claude edition, with the [local server](claude/README.md) installed in the Claude desktop app, your own Claude Code answers, with Claude's built-in search and page reading. On the web, on phones, or without the local server, answers search through a search connector you connect in Claude (Parallel Search, Exa or Tavily; Parallel Search needs no account): ask your agent to *“connect a search connector”*, then click **Reconnect** at the top right of the page. The web switch lives under **Customize**. For files or other tools, ask your agent in the chat, then say *“write it back”*: the answer lands under the right node.

**Images?** Attach them with the **+** at the left of the question box, or paste a screenshot. When a chat is loaded into a map or an answer is written back, the chat's images (yours, and the ones the AI made or showed) go to the matching nodes. Web images in answers show too: the Codex edition downloads them through the plugin; the Claude edition downloads and keeps them through the local server, and without it shows a box that opens the original.

## ✨ What you can do

<p align="center">
  <img src="assets/feature-1.png" width="32%" alt="Drag to re-parent">
  <img src="assets/feature-2.png" width="32%" alt="Undo anything">
  <img src="assets/feature-3.png" width="32%" alt="Parallel answers, with stop">
  <br>
  <img src="assets/feature-4.png" width="32%" alt="Search and keyboard">
  <img src="assets/feature-5.png" width="32%" alt="Bring a branch to chat">
  <img src="assets/feature-6.png" width="32%" alt="Export and themes">
</p>

Plus many maps in one place, editable nodes, and a live count of how much context each question carries. When a path gets long, distant nodes are trimmed to their first 500 characters.

<a id="install"></a>

## 📦 Install: Claude or Codex

SnapDAG comes in two editions with the same map. Pick the one for the app you use.

| | Claude edition | Codex edition |
|---|---|---|
| Runs in | Claude, as an artifact | Codex desktop app, as a plugin |
| Answers from | your Claude account, with web search through your search connector; in the desktop app with the local server, your own Claude Code with built-in web search | your signed-in Codex account, with web search |
| Maps saved in | Claude’s artifact storage | `~/.snapdag/` on your computer |
| Folder | [`claude/`](claude) | [`codex/`](codex) |

### ⚡ The easy way: let your agent install it

Paste the repository link into a chat and ask your agent to install it:

> Install SnapDAG from https://github.com/gulucaptain/SnapDAG-Skill. Follow the Install section of its README.

- **In Codex**, Codex clones the repository and runs the installer for you; approve the commands when it asks. Restart Codex afterwards.
- **In Claude** (web or desktop), Claude fetches the `claude/skills/snapdag` folder and prepares it as a skill file. Save it from the file card Claude shows, if your organization allows adding skills.

Then say *“Open SnapDAG”*. If your agent cannot run commands or fetch files, use the manual steps below.

### 🔧 Manual install

**Claude edition.** It ships as a standard `SKILL.md` skill. Copy the folder into your agent’s skills directory:

```bash
cp -r claude/skills/snapdag <your-agent-skills-dir>/
```

For a chat app that installs skills from a file, zip the `claude/skills/snapdag` folder and upload it.

Then tell Claude *“Open SnapDAG”*. The first time, Claude publishes your own copy of the app (the skill folder carries it in `app/index.html`) and gives you the link; after that it reuses that page. The app needs Claude on the web or desktop, where artifacts can store data and ask Claude.

To have your own Claude Code answer in the desktop app (built-in web search, web images), also install the local server (Node.js 20+ and a signed-in Claude Code), then quit and reopen the Claude desktop app. Details in [claude/README.md](claude/README.md).

```bash
cd SnapDAG-Skill/claude && node scripts/install.mjs
```

**Codex edition.** Needs macOS, Node.js 22.13+ and the Codex CLI signed in. Then restart Codex and choose SnapDAG in a chat. Details in [codex/README.md](codex/README.md).

```bash
git clone https://github.com/gulucaptain/SnapDAG-Skill.git
cd SnapDAG-Skill/codex && node scripts/install.mjs
```

<details>
<summary><b>⌨️ Keyboard shortcuts</b></summary>

<br>

| Key | Action |
|---|---|
| `Enter` / `Shift+Enter` | Send / new line |
| `⌘` + click | Add a node as extra knowledge |
| `←` `→` `↑` `↓` | Parent / first child / previous and next sibling |
| `/` | Search nodes |
| `Delete` | Delete the selected branch |
| `⌘Z` | Undo a delete or move |
| Double-click empty space | Fit the whole map |

</details>

<details>
<summary><b>🛠️ Under the hood</b></summary>

<br>

```
SnapDAG/
├── claude/                       the Claude edition (see claude/README.md)
│   ├── skills/snapdag/           the skill that ships: SKILL.md + app/index.html (built)
│   ├── src/snapdag/              sources of the skill and the app
│   └── server/                   the optional local server (Claude desktop app)
├── codex/                        the Codex edition plugin (see codex/README.md)
├── assets/                       images and the demo video
└── LICENSE
```

The Codex edition builds its panel from `claude/src/snapdag/app/index.html` and swaps only the platform layer: maps go to a local SQLite file and answers come from the Codex App Server.

`app/index.html` is the hosted app. It uses five capabilities from its host: `db` to store maps, `sample` to ask the model (with images), `assets` to keep images, `downloads` to save Markdown, and `mcp` to reach the local server `host:snapdag` (Claude desktop app) or search the web through the viewer's own search connector (Parallel Search, Exa or Tavily). Opened directly in a browser, it runs in local mode: you can browse and download, maps stay in that browser, and asking is off.

Maps live in the host’s document database, one document per node, so parallel answers never overwrite each other:

```
maps/<mapId>                 {title, createdAt, updatedAt, origin}
maps/<mapId>/nodes/<nodeId>  {p, k, t, a, s, r, im, c}
```

| Field | Meaning |
|---|---|
| `p` | Parent node id; `null` for a root |
| `k` | `q` for a question node, `o` for an option node |
| `t` | The question, word for word, or the option name |
| `a` | Markdown body |
| `s` | Short title of a question node |
| `r` | Ids of nodes used as extra knowledge |
| `im` | Claude edition: ids of images attached to the question. Images in answers sit in the body as `/_blob/<id>` and show as images (the Codex edition keeps images as `snapdag-asset://` links inside the Markdown) |
| `c` | Creation time in ms; siblings are ordered by it |

</details>

## 🔒 Privacy: where your maps live

**Claude edition:** your maps are visible only to you. If you share SnapDAG from the Share menu, anyone who can open it can read every map in it. When Claude in the page searches the web, queries go to the search connector you chose; with the local server, answers and searches use your own Claude Code account.

**Codex edition:** maps stay on your computer in `~/.snapdag/`. Only the branch you ask about, and any images in it, are sent to Codex with each question.

## 🗺️ Roadmap

- [x] Many maps, drag to re-parent, edit, undo, stop, parallel answers, search
- [x] Agent skill: load a chat, start from the first question, write answers back
- [x] Codex edition: desktop plugin, maps saved on your computer, answers with web search
- [x] Images in questions, diagrams in answers
- [x] Claude edition local server: your own Claude Code answers, with web search and web images
- [x] Images from the chat come along when a chat is loaded into a map
- [x] Open-source release (MIT)
- [ ] A privacy reminder before sharing
- [ ] Codex edition on Windows and Linux

## 📖 Citation

If SnapDAG helps your research or writing, please cite:

```bibtex
@misc{snapdag2026,
  title        = {SnapDAG: Turning Conversations into Mind Maps You Can Keep Asking},
  author       = {{SnapDAG contributors}},
  year         = {2026},
  howpublished = {\url{https://github.com/gulucaptain/SnapDAG-Skill}}
}
```

## 📄 License

[MIT](LICENSE). Third-party packages used by the Codex edition are listed in [codex/THIRD_PARTY_NOTICES.md](codex/THIRD_PARTY_NOTICES.md).

## 🤝 Contributing

Issues and feature ideas you built with SnapDAG are all welcome. If it helps you, a ⭐ star helps others find it.

<br>

<p align="center">
  <img src="assets/logo.svg" width="36" alt="SnapDAG logo">
  <br>
  <sub>Branch your thinking.</sub>
</p>
