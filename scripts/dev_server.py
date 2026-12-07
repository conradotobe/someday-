#!/usr/bin/env python3
"""Tiny local preview server.

Serves web/ and forwards POST /rpc to a local gnodev node on :26657. The
browser only talks to this origin, so the preview works without CORS setup and
without ever pointing browser code at localhost.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import URLError

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
RPC = "http://127.0.0.1:26657"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def do_POST(self):
        if self.path != "/rpc":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
        request = Request(RPC, data=body, headers={"Content-Type": "application/json"})
        try:
            with urlopen(request, timeout=10) as response:
                data = response.read()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except URLError:
            self.send_error(502, "local gnodev is not running on :26657")

    def do_GET(self):
        if self.path == "/config.js":
            source = (WEB / "config.js").read_text()
            if "YOUR_G1_ADDRESS" in source:
                source = source.replace(
                    'realmPath: "gno.land/r/YOUR_G1_ADDRESS/someday"',
                    'realmPath: "gno.land/r/someday/someday"',
                )
            source = source.replace('rpcUrl: "https://rpc.onyx.testnets.gno.land:443"', 'rpcUrl: "/rpc"')
            data = source.encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

    def log_message(self, fmt, *args):
        print(f"{self.address_string()} - {fmt % args}")


if __name__ == "__main__":
    print("Someday preview: http://localhost:8080")
    print("Proxying /rpc to gnodev on :26657")
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()