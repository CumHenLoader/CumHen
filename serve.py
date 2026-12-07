#!/usr/bin/env python3
"""CumHen web host.

Serves the static chain and captures console logs.

  GET  /                -> static files
  GET  /config          -> GoldHEN feature config (JSON)
  POST /config          -> stores feature config
  POST /log             -> writes body to logs/console-<ts>.txt
  GET  /health          -> {"ok":true}
"""

import http.server
import json
import os
import re
import socketserver
import time
import urllib.parse

ROOT = os.path.dirname(os.path.abspath(__file__))
LOG_DIR = os.path.join(ROOT, "logs")
CONFIG_PATH = os.path.join(ROOT, "config.json")
PORT = int(os.environ.get("CUMHEN_PORT", "8000"))

DEFAULT_CONFIG = {
    "ftp": True,
    "binloader": True,
    "klog": True,
    "plugins": True,
    "patches": True,
    "fps": False,
    "debug": False,
    "rest": True,
    "remote": True,
    "updateblock": False,
}


def read_config():
    try:
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            merged = dict(DEFAULT_CONFIG)
            merged.update({k: bool(v) for k, v in data.items() if k in DEFAULT_CONFIG})
            return merged
    except Exception:
        pass
    return dict(DEFAULT_CONFIG)


def write_config(data):
    merged = dict(DEFAULT_CONFIG)
    merged.update({k: bool(v) for k, v in data.items() if k in DEFAULT_CONFIG})
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(merged, f, indent=1, sort_keys=True)
    return merged


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        # The PS4 browser caches aggressively and has no cache-clearing UI.
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        message = fmt % args
        # keep the console readable: drop the /health spam
        if "/health" in message or "/v1/models" in message:
            return
        try:
            os.makedirs(LOG_DIR, exist_ok=True)
            path = os.path.join(LOG_DIR, "access-%s.txt" % time.strftime("%Y%m%d"))
            ua = self.headers.get("User-Agent", "-") if self.headers else "-"
            with open(path, "a", encoding="utf-8") as f:
                f.write("%s %s ua=%s\n" % (time.strftime("%H:%M:%S"), message, ua))
        except Exception:
            pass
        super().log_message(fmt, *args)

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def _json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        # The PS4 browser happily reuses a cached module across boots, which
        # means a fixed ?v= string can serve yesterday's probe. Never let the
        # console cache anything from this host.
        try:
            if b"Cache-Control" not in b"".join(self._headers_buffer):
                self.send_header("Cache-Control", "no-store")
        except Exception:
            pass
        super().end_headers()

    def do_GET(self):
        if self.path.startswith("/health"):
            self._json({"ok": True})
            return
        path = self.path.split("?", 1)[0]
        if path == "/":
            self.send_response(302)
            self.send_header("Location", "/cumhen/")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        if path == "/v1/models":
            # The local opencode CLI probes this every 30 s; answer it instead
            # of filling the access log with 404s.
            self._json({"object": "list", "data": []})
            return
        if path == "/favicon.ico":
            self.send_response(302)
            self.send_header("Location", "/cumhen/logo.webp")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        if path in ("/cumhen/recon", "/cumhen/recon/"):
            # Older chain builds used history.replaceState(..., "../recon/");
            # a navigation here is harmless and must not surface as a 404.
            self.send_response(204)
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        if path.startswith("/cumhen/lapse/auto="):
            # A missing '?' (typed or truncated URL) used to 404 the whole run.
            self.send_response(302)
            self.send_header("Location", "/cumhen/lapse/?auto=" + path.split("auto=", 1)[1])
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        if path.startswith("/api/finder/blob"):
            # The glycerin lane posts probe transcripts here. We already get
            # the screen log, so accept and ignore -- a 404 here shows up as
            # a confusing network error mid-probe.
            self.send_response(204)
            self.send_header("Cache-Control", "no-store")
            self._cors()
            self.end_headers()
            return
        if path == "/config":
            self._json(read_config())
            return
        if path == "/config.ini":
            cfg = read_config()
            lines = ["[GoldHEN]"]
            for k, v in sorted(cfg.items()):
                lines.append("%s=%d" % (k, 1 if v else 0))
            body = ("\n".join(lines) + "\n").encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self._cors()
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def do_POST(self):
        try:
            n = int(self.headers.get("Content-Length", "0"))
            data = self.rfile.read(n) if n else b""
            if self.path.split("?", 1)[0] == "/config":
                cfg = write_config(json.loads(data.decode("utf-8") or "{}"))
                self._json(cfg)
                return
            if self.path.split("?", 1)[0] == "/api/seed":
                # Glycerin's early markers (FW/PROOF/KV14/...) are posted
                # synchronously before the kernel stage, so they survive a
                # renderer crash. Append them; the screen log is the main copy.
                os.makedirs(LOG_DIR, exist_ok=True)
                path = os.path.join(
                    LOG_DIR, "seed-%s.txt" % time.strftime("%Y%m%d"))
                with open(path, "ab") as f:
                    f.write(time.strftime("%H:%M:%S ").encode() + data + b"\n")
                self._json({"saved": os.path.basename(path)})
                return
            if self.path.split("?", 1)[0].startswith("/api/finder/blob"):
                self.send_response(204)
                self.send_header("Cache-Control", "no-store")
                self._cors()
                self.end_headers()
                return
            if not self.path.startswith("/log"):
                self.send_error(404)
                return
            os.makedirs(LOG_DIR, exist_ok=True)
            query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            session = (query.get("session") or [""])[0]
            if session:
                # One stable file per page load; each POST is the latest full
                # transcript, so a dead renderer still leaves the last state.
                safe = re.sub(r"[^A-Za-z0-9_.-]", "_", session)[:80]
                path = os.path.join(LOG_DIR, "session-%s.txt" % safe)
            else:
                ts = time.strftime("%Y%m%d-%H%M%S")
                path = os.path.join(LOG_DIR, "console-%s.txt" % ts)
            with open(path, "wb") as f:
                f.write(data)
            self._json({"saved": os.path.basename(path)})
        except Exception as e:
            self.send_error(500, str(e))


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    os.makedirs(LOG_DIR, exist_ok=True)
    with Server(("0.0.0.0", PORT), Handler) as httpd:
        print()
        print("  CumHen host")
        print("  -----------")
        print("  Local : http://localhost:%d/" % PORT)
        print("  PS4   : http://<this-pc-ip>:%d/cumhen/" % PORT)
        print("  Logs  : %s" % LOG_DIR)
        print()
        httpd.serve_forever()
