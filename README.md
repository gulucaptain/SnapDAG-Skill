<div align="center">

# <img src="assets/logo.svg" height="44" align="top" alt="logo"> SnapDAG

### Turn conversations into mind maps you can keep asking

Follow up on any node with only that branch as context　|　Works with any agent that loads skills

<p>
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="https://img.shields.io/badge/Demo-YouTube-e0393e?style=flat-square&labelColor=2D3348&logo=youtube&logoColor=white" alt="Demo on YouTube"></a>
  <a href="https://github.com/gulucaptain/SnapDAG-Skill/blob/main/README.zh-CN.md"><img src="https://img.shields.io/badge/README-%E4%B8%AD%E6%96%87-2563eb?style=flat-square&labelColor=2D3348&logo=readme&logoColor=white" alt="中文 README"></a>
  <a href="https://github.com/gulucaptain/SnapDAG-Skill/stargazers"><img src="https://img.shields.io/github/stars/gulucaptain/SnapDAG-Skill?style=flat-square&logo=github&label=Stars&color=F0A500&labelColor=2D3348" alt="GitHub stars"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Agent_Skill-SKILL.md-1b2430?style=flat-square&labelColor=2D3348&logo=markdown&logoColor=white" alt="Agent skill"></a>
  <img src="https://img.shields.io/badge/Version-v1.0-5d6672?style=flat-square&labelColor=2D3348" alt="Version 1.0">
</p>

</div>

<p align="center">
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="assets/banner.png" width="92%" alt="SnapDAG — Turn conversations into mind maps you can keep asking."></a>
</p>

<p align="center">👆 Click to watch the 70-second demo: asking along a branch, ⌘-click knowledge, and loading a chat into a map</p>

<br>

## How it works

In one long chat, every branch of a question ends up in the same context. Ask about option B, and the model is still carrying the details of option A.

SnapDAG turns each question and answer into a node. When you follow up under a node, only the path from the root to that node goes to the model. Something useful in another branch? ⌘-click it, and that one node comes along as extra knowledge.

<p align="center">
  <img src="assets/how-it-works.svg" width="78%" alt="Asking under “B’s risks”: the main path is sent in full, the ⌘-clicked node brings only its own content, other branches are left out.">
</p>

## Demo

<p align="center">
  <a href="https://youtu.be/fzAnT_PCsu0"><img src="assets/demo-preview.gif" width="88%" alt="Click a node and ask; the answer grows along that path. ⌘-click another node to bring it in as extra knowledge."></a>
</p>

## Get started

<p align="center">
  <img src="assets/start.png" width="100%" alt="Two ways to start: ask your first question in SnapDAG, or load a chat you already had.">
</p>

**Start in the app.** Open SnapDAG and type a question. When an answer lists parallel options, each one becomes its own node. Click any node to keep asking.

**Start from a chat.** With the skill installed, tell your agent *“Load this conversation into SnapDAG”*. It splits the chat into topics, lets you pick which ones to keep, shows an outline, and builds the map once you confirm. Your questions are kept word for word.

**Need the web?** Questions asked inside SnapDAG can’t browse the web. Click **Copy to chat**, ask your agent with web search and files, then say *“write it back”* — the answer lands under the node you started from.

## Features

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

## Install

SnapDAG ships as a standard `SKILL.md` skill, so it works with any agent that loads skills. Copy the folder into your agent’s skills directory:

```bash
cp -r skills/snapdag <your-agent-skills-dir>/
```

For a chat app that installs skills from a file, zip the `skills/snapdag` folder and upload it.

**Agents without an artifact runtime** (Codex, command-line agents) use the local mode automatically. Maps are saved as JSON in `snapdag/maps/` under your working folder, and the skill builds `snapdag/SnapDAG.html`, a page you open in any browser. There, **Copy to chat** hands a branch to your agent, which answers and writes the new node back; refresh the page to see it.

<details>
<summary><b>Keyboard shortcuts</b></summary>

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
<summary><b>How it is built</b></summary>

<br>

```
SnapDAG/
├── app/index.html           the app, a single HTML file
├── skills/snapdag/SKILL.md  the agent skill
└── assets/                  images and the demo video
```

`app/index.html` is the hosted app. It uses three capabilities from its host: `db` to store maps, `sample` to ask the model, and `downloads` to save Markdown. Without that host it runs in local mode: maps come from JSON files embedded by `skills/snapdag/scripts/build_viewer.py`, edits stay in the browser until you use **Export JSON**, and questions go to your agent through **Copy to chat**.

Maps live in the host’s document database, one document per node, so parallel answers never overwrite each other:

```
maps/<mapId>                 {title, createdAt, updatedAt, origin}
maps/<mapId>/nodes/<nodeId>  {p, k, t, a, s, r, c}
```

| Field | Meaning |
|---|---|
| `p` | Parent node id; `null` for a root |
| `k` | `q` for a question node, `o` for an option node |
| `t` | The question, word for word, or the option name |
| `a` | Markdown body |
| `s` | Short title of a question node |
| `r` | Ids of nodes used as extra knowledge |
| `c` | Creation time in ms; siblings are ordered by it |

</details>

## Privacy

Your maps are visible only to you. If you share SnapDAG from the Share menu, anyone who can open it can read every map in it.

## Roadmap

- [x] Many maps, drag to re-parent, edit, undo, stop, parallel answers, search
- [x] Agent skill: load a chat, start from the first question, write answers back
- [ ] Local version that runs on files, with any command-line agent as the backend
- [ ] A privacy reminder before sharing
- [ ] Open-source release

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

## 🤝 Contributing

Issues, feature ideas, and maps you built with SnapDAG are all welcome. If it helps you, a ⭐ star helps others find it.

<br>

<p align="center">
  <img src="assets/logo.svg" width="36" alt="SnapDAG logo">
  <br>
  <sub>Branch your thinking.</sub>
</p>
