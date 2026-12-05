# SnapDAG for Codex

[简体中文](README.zh-CN.md)

SnapDAG turns a conversation into a mind map you can keep asking. This folder is the Codex edition: a Codex desktop plugin that opens the map in a side panel. Questions you ask in the map are answered by the Codex account you are already signed in to, streamed into the node, and saved automatically.

The map itself is the same as the Claude edition in [`../claude`](../claude): same canvas, branches, options and context rules.

> Status: first public preview (0.2.0). Tested on macOS with the Codex desktop app.

## 🧰 Requirements

- macOS with the Codex desktop app
- The Codex CLI, signed in (`codex login`)
- Node.js 22.13 or newer

## 📦 Install, update, uninstall

```sh
git clone https://github.com/gulucaptain/SnapDAG-Skill.git
cd SnapDAG-Skill/codex
node scripts/install.mjs
```

Then restart the Codex app. In any chat, say **“Open SnapDAG”** to open the map beside the chat, or **“Organize this conversation with SnapDAG”** to turn the chat you are in into a map. You can also choose SnapDAG from the plugin entry.

`dist/` is prebuilt, so no `npm install` is needed. The installer registers a local plugin source called `snapdag-local`, installs the `snapdag-codex` plugin, and creates your data folder.

**Update:** `git pull`, run `node scripts/install.mjs` again, restart Codex. Your maps are not touched.

**Uninstall:** remove SnapDAG in Codex's plugin settings, then run `codex plugin marketplace remove snapdag-local`. Your maps stay in `~/.snapdag/` until you delete that folder.

## 🚀 Using it

- **Ask along a branch.** Select a node and ask. The answer only sees the path from the root to that node.
- **Borrow from other branches.** ⌘/Ctrl-click other nodes to add them as extra context. Only their own content is sent, not their whole branch.
- **Options become nodes.** When an answer has 2–6 parallel options, each becomes its own node you can follow up on.
- **Stop, regenerate, edit.** Stop keeps what was written so far. Regenerate replaces the old option nodes, except ones you have already followed up on.
- **Images.** Paste or drop a screenshot, or choose **图片** (Image) from the **+** at the left of the question box, to attach PNG, JPEG, GIF or WebP (up to 8 MB each); they wait in a tray under the box until you send. Images in the question, along the path and in references are sent to Codex, up to 8 per question; the nearest ones go first. Click any image to see it large. When a chat is loaded into a map, its images are kept with the matching nodes too.
- **Links and web images.** Links in answers open in your browser. Web images in answers are downloaded by the plugin (public HTTPS addresses only, up to 8 MB) and kept with your attachments.
- **Diagrams.** Answers can include Mermaid or SVG diagrams, drawn right in the panel.
- **Model and depth.** Pick a model under **自定义 → 回答模型**. 快速 / 标准 / 深入 map to low / your Codex default / high reasoning effort. The status bar shows the model and effort actually used.
- **Bring a branch to the chat.** Choose **带到对话** (Bring to chat) from the **+** menu to send the branch and your question into the Codex chat, where Codex can also read files and run code. Say “write it back” and the answer lands under that node.
- **Download** any map as Markdown (saved to your Downloads folder if Codex cannot download from the panel).
- **Drafts** you have not sent yet are kept per map.

Long branches are compressed the same way the panel says: once the path passes about 24,000 characters, earlier answers are cut to their first 500 characters and the two nearest steps stay complete.

## 🤖 How answers are made

The plugin starts the official Codex App Server as a background process for the panel. Each question runs in its own short-lived thread with:

- a read-only sandbox, with shell, apps, other plugins and file writes turned off;
- web search allowed, for questions that need current sources;
- only the selected branch and references as context, never your main chat history.

Answers count toward your Codex usage.

## 🔒 Your data stays on your computer

Maps are stored on your computer in `~/.snapdag/`:

- `snapdag.sqlite` holds all maps;
- `assets/` holds attached images and downloaded web images.

Set `SNAPDAG_DATA_DIR` before running the installer to use another folder. To back up, quit Codex and copy the whole folder. Deleting a node does not delete its image files yet.

## ⚠️ Known limitations

- Only tested on macOS. The launcher is a shell script, so Windows is not supported yet.
- At most three answers run at the same time in one Codex window. An answer with no progress for 10 minutes is stopped and keeps what it wrote.
- If the panel shows "thread not found", close the map and open it again from the chat.

## 🩺 Troubleshooting

- **SnapDAG does not appear in Codex.** Restart the Codex app after installing. Run `codex plugin marketplace list` to check that `snapdag-local` points at this folder.
- **"回答服务未连接" / answers never start.** Run `codex login` in a terminal, update the Codex CLI, then click **刷新连接**. Errors from the answering process are written to `~/.snapdag/codex.log`.
- **Node.js was not found.** Install Node.js 22.13 or newer and run `node scripts/install.mjs` again; the installer records which Node.js to use.
- **Moved or renamed this folder.** Run `node scripts/install.mjs` again from the new location.

## 🛠️ Development

```sh
npm ci
npm run sync-ui   # copy ../claude/src/snapdag/app/index.html into app/upstream.html
npm run build     # regenerate dist/
npm test
```

`scripts/build.mjs` keeps the Claude edition's UI and replaces only the platform layer (storage, asking, stopping, reconnecting, image upload). `npm run probe:answer`, `probe:image` and `probe:reconnect` run real questions through your Codex account in a temporary folder; they spend quota.

Project layout:

| Path | What it is |
|---|---|
| `app/upstream.html` | UI copied from the Claude edition |
| `app/bridge.mjs`, `app/images.mjs`, `app/connection.mjs` | panel side: plugin connection, storage adapter, image upload |
| `server/` | plugin backend: SQLite store, Codex App Server client, answer jobs, images |
| `shared/images.mjs` | Markdown image and link rendering used by both sides |
| `skills/snapdag-codex/SKILL.md` | the skill Codex uses to open maps and load chats into them |
| `dist/` | prebuilt panel and server |
| `scripts/install.mjs` | installer |

## 📄 License

MIT, see [LICENSE](../LICENSE). Third-party packages are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
