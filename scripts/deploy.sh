#!/usr/bin/env bash
# Deploy the realm under an address namespace on Onyx.
#
# Usage:
#   ./scripts/deploy.sh <gnokey-key-name>
#
# Optional environment:
#   CHAIN_ID=onyx-1
#   REMOTE=https://rpc.onyx.testnets.gno.land:443
#   GNO_HOME=$HOME/.config/gno
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export PATH="$HOME/.gno/bin:$HOME/.local/gno-bin:$PATH"
GNO_HOME="${GNO_HOME:-$HOME/.config/gno}"
GNOROOT="${GNOROOT:-$HOME/.gno-src}"
CHAIN_ID="${CHAIN_ID:-onyx-1}"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <gnokey-key-name>"
  echo "Example: $0 someday-demo"
  exit 1
fi
KEY_NAME="$1"

command -v gnokey >/dev/null || { echo "gnokey is not installed. See README.md."; exit 1; }
if [ ! -d "$GNOROOT/gnovm/stdlibs" ]; then
  echo "Fetching Gno standard libraries into $GNOROOT..."
  git clone --depth 1 --branch v1.8.1 https://github.com/gnolang/gno.git "$GNOROOT"
fi
export GNOROOT

ADDRESS="$(gnokey list -home "$GNO_HOME" | awk -v key="$KEY_NAME" '$2 == key { for (i = 1; i <= NF; i++) if ($i == "addr:") print $(i + 1) }')"
if [ -z "$ADDRESS" ]; then
  echo "Could not find key '$KEY_NAME' in $GNO_HOME."
  echo "Create it with: gnokey add $KEY_NAME"
  exit 1
fi

PKG_PATH="gno.land/r/$ADDRESS/someday"
echo "Deploying Someday"
echo "  key:      $KEY_NAME"
echo "  address:  $ADDRESS"
echo "  package:  $PKG_PATH"
echo "  network:  $CHAIN_ID ($REMOTE)"
echo
read -r -p "Continue? [y/N] " answer
[ "$answer" = "y" ] || [ "$answer" = "Y" ] || exit 0

# The address namespace belongs to this key. Patch the module path, the
# gnoweb link prefix, and the web app config before uploading.
python3 - "$ROOT" "$PKG_PATH" <<'PY'
from pathlib import Path
import re
import sys

root = Path(sys.argv[1])
pkg = sys.argv[2]
(root / "realm" / "gnomod.toml").write_text(f'module = "{pkg}"\ngno = "0.9"\n')

realm = root / "realm" / "someday.gno"
text = realm.read_text()
text, count = re.subn(r'realmPath = "gno\.land/r/[^"]+"', f'realmPath = "{pkg}"', text)
if count != 1:
    raise SystemExit("could not patch realmPath in realm/someday.gno")
realm.write_text(text)

config = root / "web" / "config.js"
text = config.read_text()
text, count = re.subn(r'realmPath: "gno\.land/r/[^"]+"', f'realmPath: "{pkg}"', text)
if count != 1:
    raise SystemExit("could not patch realmPath in web/config.js")
config.write_text(text)
PY

(cd "$ROOT/realm" && gno fmt -w someday.gno >/dev/null && gno lint ./... && gno test ./...)

DEPLOY_CMD=(
  gnokey maketx addpkg
  -pkgpath "$PKG_PATH"
  -pkgdir "$ROOT/realm"
  -gas-fee 100000ugnot
  -gas-wanted 100000000
  -max-deposit 10000000ugnot
  -chainid "$CHAIN_ID"
  -remote "$REMOTE"
  -broadcast=true
  -insecure-password-stdin
  "$KEY_NAME"
)
if [ -n "${GNOPASSWORD:-}" ]; then
  printf '%s\n' "$GNOPASSWORD" | "${DEPLOY_CMD[@]}"
else
  "${DEPLOY_CMD[@]}"
fi

echo
echo "The addpkg transaction is confirmed. Onyx stores new packages as inert"
echo "until the chain approver enables them."
echo "Waiting for the package to become live (this usually takes seconds)..."

LIVE=false
for _ in $(seq 1 60); do
  META="$(gnokey query vm/qpkgmeta_json -data "$PKG_PATH" -remote "$REMOTE" 2>/dev/null || true)"
  if printf '%s' "$META" | grep -q '"status":"live"'; then
    LIVE=true
    break
  fi
  sleep 5
done

if [ "$LIVE" = true ]; then
  echo "Package is live."
else
  echo "Still waiting on the chain approver. Check:"
  echo "  https://gpas.onyx.testnets.gno.land/?path=$PKG_PATH"
  echo "Seed after it reports live."
fi

echo
echo "Browse it at:"
echo "  https://onyx.testnets.gno.land/r/$ADDRESS/someday"
echo
echo "The realm path and web config now point at this deployment."