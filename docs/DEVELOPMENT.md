# Development

This is the manual version of `scripts/dev.sh`, useful when you want the node in one terminal and the web server in another.

## 1. Install the toolchain

```bash
curl -fsSL https://raw.githubusercontent.com/gnolang/gno/master/misc/install.sh | sh
export PATH="$HOME/.gno/bin:$PATH"
gno version   # v1.8.1
```

The release binaries expect the Gno source tree for standard libraries:

```bash
git clone --depth 1 --branch v1.8.1 https://github.com/gnolang/gno.git ~/.gno-src
export GNOROOT="$HOME/.gno-src"
```

## 2. Test the realm

```bash
cd realm
gno fmt -w ./*.gno
gno lint ./...
gno test -v ./...
```

## 3. Start a local chain

```bash
cd realm
gnodev local .
```

`gnodev` loads the realm at `gno.land/r/someday/someday`, creates a funded local key, and serves gnoweb at http://localhost:8888.

## 4. Start the web app

In another terminal:

```bash
python3 scripts/dev_server.py
```

Open http://localhost:8080. The Python server only serves `web/` and proxies `POST /rpc` to `gnodev`; it does not hold keys or sign anything.

## 5. Seed data

Use the local key name printed by `gnodev`:

```bash
./scripts/seed.sh <key-name> gno.land/r/someday/someday
```

For a fast recording, use the “5 min · demo” unlock option and keep one capsule with a gift and one without.

## Useful commands

```bash
# Query local state
gnokey query vm/qeval --data 'gno.land/r/someday/someday.StatsJSON()'

# Call Seal directly
gnokey maketx call \
  -pkgpath gno.land/r/someday/someday \
  -func Seal \
  -args g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5 \
  -args "$(( $(date +%s) + 600 ))" \
  -args "A note" \
  -args "Hello, later." \
  -args false \
  -send 100000ugnot \
  -gas-fee 1000000ugnot \
  -gas-wanted 20000000 \
  -chainid dev \
  -remote 127.0.0.1:26657 \
  <key-name>
```