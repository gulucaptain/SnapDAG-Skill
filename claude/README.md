# SnapDAG · Claude edition

[中文](README.zh-CN.md)

This is SnapDAG for Claude: a skill (`skills/snapdag/`) that opens your own SnapDAG page in Claude on the web and in the desktop app. An **optional** local server goes with it: in the Claude desktop app, questions asked in the page are answered by **your own Claude Code**, with Claude's built-in web search and page reading. No third-party search service and no free-tier search limits.

Without the local server the page works as usual and answers come from Claude in the page. Once it is installed, the desktop app switches to local Claude by itself.

## How it works

```
SnapDAG page (an artifact in Claude)
  ├─ Claude desktop app with the local server: the local MCP server host:snapdag
  │     └─ your Claude Code (claude -p, WebSearch and WebFetch only)
  └─ web / phone / someone opening a shared page / server not running:
        └─ Claude in the page (sample), online through your search connector
```

| | Local Claude (desktop) | Claude in the page (elsewhere) |
|---|---|---|
| Web access | Claude's own search + reading pages | A search connector (Parallel Search / Exa / Tavily) |
| Web images in answers | Downloaded, shown, and kept as the page's own images | Shown as a box that opens the original (the page cannot load remote images itself) |
| Usage | Your Claude Code account (subscription or your own API key) | Your Claude account + the search service's quota |
| Needs | The local server | Nothing (a search connector for web access) |

The page picks by itself; there is no switch. The question bar has only **+** (add images; pasting or dropping a screenshot works too), the depth selector and 提问 (Ask). **自定义** (Customize), top right, shows where answers come from and has one web switch for both paths, remembered between visits.

For reading files or running code, ask in the chat and have Claude write the answer back to the map.

## Install

### 1. The skill

Install `skills/snapdag/` as a skill, then say "open SnapDAG" in a chat.

```bash
cp -r skills/snapdag ~/.claude/skills/      # Claude Code, or the Code tab of the desktop app
```

For chats on claude.ai or in the desktop app, zip the `skills/snapdag` folder and upload it in your skill settings, if your organization allows adding skills.

### 2. The local server (optional, desktop app only)

You need macOS or Linux (on Windows, the official `claude.exe`), Node.js 20+, and [Claude Code](https://code.claude.com) installed and signed in **by you** (run `claude` once in a terminal, or set your own `ANTHROPIC_API_KEY`).

```bash
cd SnapDAG/claude
node scripts/install.mjs
```

Then **quit** the Claude desktop app completely (⌘Q on macOS) and open it again. Open your SnapDAG page and click 刷新连接 (Reconnect). The first time, Claude asks whether the page may use the local server snapdag: allow it.

The script finds your Claude Code (or use `--claude /path/to/claude`), copies `dist/server.mjs` to `~/.snapdag-claude/` (outside folders macOS guards), and adds `snapdag` to `claude_desktop_config.json`, after backing it up. It changes nothing if that file is not valid JSON. `--dry-run` shows the change; `--uninstall` removes it. After updating SnapDAG, run the script again and say "update SnapDAG" in a chat, so Claude republishes your page with the new version (your maps are kept).

The capabilities the page declares (the skill declares them for you):

```json
{"db": {}, "sample": {"images": true}, "assets": {}, "downloads": {},
 "mcp": {"servers": [
   {"server": "host:snapdag", "tools": ["status", "start_answer", "get_answer", "cancel_answer", "fetch_image"]},
   {"server": "Parallel Search", "tools": ["web_search"]},
   {"server": "Exa", "tools": ["web_search_exa"]},
   {"server": "Tavily", "tools": ["tavily_search"]}]}}
```

## Images

- **Images attached in the page**: pick them from **+**, or paste or drop them into the question box. They are stored as the page's own images, shown under the question, and sent along with follow-ups.
- **Loading a conversation into a map, or writing an answer back**: the skill goes through the conversation turn by turn, uploads its images (yours, and the ones Claude made or showed) to your page, and attaches them: yours under the question, Claude's in place in the answer. An image whose file cannot be found gets a one-line note in its node, and the reply lists what is missing.
- **Web images in answers**: the page can only show its own images. With local Claude, the local server downloads them (public HTTPS only, PNG/JPEG/WebP/GIF, up to 700 KB each); the page shows them and keeps them as its own images, so they also show on the web and on phones. Without the local server they show as a box that opens the original.

## Settings (optional)

Set these before running the install script; they are written into the config:

| Variable | Effect | Default |
|---|---|---|
| `SNAPDAG_MODEL` | Model for answers (e.g. `opus`, `sonnet`) | Your Claude Code default |
| `SNAPDAG_SAFE_MODE` | `0` loads your CLAUDE.md, hooks and plugins | On (isolated) |
| `SNAPDAG_MAX_JOBS` | Answers at once | 3 |

The page's 快速 / 标准 / 深入 (quick / standard / deep) map to Claude Code effort low / medium / high.

## Security and privacy

- Local Claude gets `WebSearch` and `WebFetch` only: no file access, no commands, none of your MCP servers, CLAUDE.md, hooks or plugins (`--safe-mode`). It runs in an empty `~/.snapdag-claude/work`.
- Web images are fetched from public HTTPS addresses only: local, private-network and reserved addresses are refused, and every redirect is checked.
- Web pages can carry instructions aimed at AI. Local Claude reads pages, so in principle it could be led to visit another address with the current branch in it. It cannot reach your files; for branches about unpublished work, turn off 回答时联网 (web access) under 自定义 first.
- Usage counts against your own Claude Code account. SnapDAG never signs in for you or stores credentials.
- An answer nobody collects stops 5 minutes after the page closes; one answer runs for at most 15 minutes.
- Only the page's owner can use the local server, in the desktop app; people you share the page with get Claude in the page.

## Troubleshooting

| Symptom | Fix |
|---|---|
| 自定义 says answers come from Claude (页面内, in the page) | Open the page in the desktop app; run the install script and fully restart Claude; click 刷新连接 |
| 本机服务没有运行 (local server not running) | As above; or check the snapdag log in the desktop app's developer settings |
| 还没有登录 (not signed in) | Run `claude` in a terminal to sign in, or set your own `ANTHROPIC_API_KEY` and run the script again |
| 找不到 Claude Code (Claude Code not found) | Install Claude Code and run the script again, or pass `--claude` |
| A web image shows as a box | Claude in the page is answering, or the address is not a public image; with an older page, say "update SnapDAG" |
| A loaded map is missing images | Send the originals in the chat, say which node each belongs to, and ask Claude to add them |
| Checking from a chat | Ask Claude to call snapdag's `status` tool |

## Development

```bash
npm install
npm run build   # builds skills/snapdag from src/snapdag and bundles dist/server.mjs
npm test        # local server, jobs, MCP protocol, build checks
python3 test/e2e/page_e2e.py   # optional: page scenarios with a simulated Claude, in Playwright
```

| Path | What |
|---|---|
| `src/snapdag/app/index.html`, `src/snapdag/SKILL.md` | Sources of the page and skill: change them here only |
| `scripts/page.mjs`, `scripts/skill.mjs` | Add the local server, the **+** menu and web images at build time; the build fails loudly if an anchor no longer matches |
| `skills/snapdag/` | Build output and the skill that ships; never edit by hand |
| `server/` → `dist/server.mjs` | The local server |

The Codex edition builds its panel from `src/snapdag/app/index.html` too (see [`../codex`](../codex)). After changing the page, run `npm run sync-ui && npm run build && npm test` in `../codex`.
