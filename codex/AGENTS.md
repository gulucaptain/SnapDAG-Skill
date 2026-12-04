# SnapDAG for Codex: notes for contributors and coding agents

- The panel UI comes from the Claude edition. `app/upstream.html` is a copy of `../claude/skills/snapdag/app/index.html`; refresh it with `npm run sync-ui` whenever the Claude edition changes, then rebuild.
- `scripts/build.mjs` swaps only the platform layer (storage, asking, stopping, reconnecting, image upload). Do not restyle or rewrite the canvas in the build script; change the Claude edition instead.
- `dist/` is generated. Never edit it by hand. After any source change run `npm run build && npm test`, and commit the rebuilt `dist/`.
- Answers come from the official Codex App Server over stdio (`server/codex.mjs`). Keep shell, apps, other plugins and file writes disabled for answering. Do not silently change the user's model or lower reasoning effort.
- User data lives in `~/.snapdag/` (or `SNAPDAG_DATA_DIR`), never inside the plugin folder. Never ship data, logs or personal maps in the repository or the plugin package.
- Context rules must match the panel's estimate: path from the root to the parent, references only by their own content, distant answers compressed with the same budget (`server/store.mjs`).
- `scripts/*-probe.mjs` call the real Codex account and spend quota. Use them only when asked.
