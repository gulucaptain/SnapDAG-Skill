#!/bin/sh
# Starts the SnapDAG backend for Codex. Codex launches plugins with a minimal PATH, so the
# installer records the Node.js it ran with (SNAPDAG_NODE); otherwise look in the usual places.
set -eu
SNAPDAG_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
PATH="$HOME/.local/bin:$HOME/.volta/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export PATH
ok() { [ -n "$1" ] && [ -x "$1" ] && "$1" -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)' 2>/dev/null; }
NODE=""
for candidate in "${SNAPDAG_NODE:-}" "$(command -v node 2>/dev/null || true)" $(ls -d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | sort -r); do
  if ok "$candidate"; then NODE="$candidate"; break; fi
done
if [ -z "$NODE" ]; then
  echo "SnapDAG: Node.js 22.13 or newer was not found. Install it, then run: node scripts/install.mjs" >&2
  exit 1
fi
exec "$NODE" "$SNAPDAG_ROOT/dist/server.mjs"
