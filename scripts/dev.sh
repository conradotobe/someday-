#!/usr/bin/env bash
# Run the realm tests and a local gnodev + browser preview.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export PATH="$HOME/.gno/bin:$HOME/.local/gno-bin:$PATH"
GNO_SRC="${GNO_SRC:-$HOME/.gno-src}"

if ! command -v gno >/dev/null; then
  echo "Installing Gno v1.8.1..."
  curl -fsSL https://raw.githubusercontent.com/gnolang/gno/master/misc/install.sh | sh
  export PATH="$HOME/.gno/bin:$PATH"
fi

# The release binaries expect the Gno source tree for standard libraries.
if [ ! -d "$GNO_SRC/gnovm/stdlibs" ]; then
  echo "Fetching Gno standard libraries into $GNO_SRC..."
  git clone --depth 1 --branch v1.8.1 https://github.com/gnolang/gno.git "$GNO_SRC"
fi
export GNOROOT="$GNO_SRC"

cleanup() { kill 0 2>/dev/null || true; }
trap cleanup EXIT INT TERM

(cd "$ROOT/realm" && gno test ./... && gno lint ./...)
(cd "$ROOT/realm" && exec gnodev local .) &
python3 "$ROOT/scripts/dev_server.py" &

cat <<EOF

Someday is starting:
  Web app:  http://localhost:8080
  gnoweb:   http://localhost:8888/r/someday/someday
  RPC:      http://localhost:26657

The web preview proxies /rpc to gnodev and uses the local realm path.
Press Ctrl-C to stop both processes.
EOF
wait