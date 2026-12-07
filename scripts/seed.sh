#!/usr/bin/env bash
# Seed a couple of capsules for the demo video.
#
# Usage:
#   ./scripts/seed.sh <gnokey-key-name> <realm-path>
#
# Example:
#   ./scripts/seed.sh someday-demo gno.land/r/g1.../someday
set -euo pipefail

export PATH="$HOME/.gno/bin:$HOME/.local/gno-bin:$PATH"
GNO_HOME="${GNO_HOME:-$HOME/.config/gno}"
CHAIN_ID="${CHAIN_ID:-onyx-1}"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"

[ "$#" -eq 2 ] || { echo "Usage: $0 <gnokey-key-name> <realm-path>"; exit 1; }
KEY_NAME="$1"
PKG_PATH="$2"
ADDRESS="$(gnokey list -home "$GNO_HOME" | awk -v key="$KEY_NAME" '$2 == key { for (i = 1; i <= NF; i++) if ($i == "addr:") print $(i + 1) }')"
[ -n "$ADDRESS" ] || { echo "Key not found: $KEY_NAME"; exit 1; }

NOW="$(date +%s)"

seal() {
  local recipient="$1" unlock="$2" title="$3" letter="$4" encrypted="$5" gift="$6"
  local send_args=()
  if [ "$gift" != "0" ]; then
    send_args=(-send "${gift}ugnot")
  fi
  local cmd=(
    gnokey maketx call
    -pkgpath "$PKG_PATH"
    -func Seal
    -args "$recipient"
    -args "$unlock"
    -args "$title"
    -args "$letter"
    -args "$encrypted"
    "${send_args[@]}"
    -gas-fee 100000ugnot
    -gas-wanted 20000000
    -chainid "$CHAIN_ID"
    -remote "$REMOTE"
    -broadcast=true
    -insecure-password-stdin
    "$KEY_NAME"
  )
  if [ -n "${GNOPASSWORD:-}" ]; then
    printf '%s\n' "$GNOPASSWORD" | "${cmd[@]}"
  else
    "${cmd[@]}"
  fi
}

echo "Sealing demo capsule 1: opens in about 6 minutes"
seal "$ADDRESS" "$((NOW + 360))" \
  "A note for the next block" \
  "The best time to write to the future is before you need to. This one is for the person who kept building." \
  false 400000

echo
echo "Sealing demo capsule 2: opens tomorrow"
seal "$ADDRESS" "$((NOW + 86460))" \
  "The long way round" \
  "Some doors only open from the other side. See you on the other side of this one." \
  false 0

echo
echo "Sealing demo capsule 3: a gift to yourself in about 6 minutes"
seal "$ADDRESS" "$((NOW + 360))" \
  "A little something for later" \
  "A small gift, with interest paid in patience." \
  false 1000000

echo
echo "Done. Open the web app and connect the same wallet to see them."