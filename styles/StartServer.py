#!/usr/bin/env python3
import atexit
import mimetypes
import os
import platform
import select
import shutil
import signal
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

ROOT = os.path.realpath(os.path.dirname(os.path.abspath(__file__)))
PROFILES = os.path.join(ROOT, "profiles")
PAGES = {"game": "index.html", "lookup": "lookup.html"}
HAS_LOOKUP = os.path.isfile(os.path.join(ROOT, "lookup.html"))
IS_MAC = platform.system() == "Darwin"
DEVNULL = subprocess.DEVNULL

MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".wasm": "application/wasm",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
}

# Appended script: notifies server immediately on open/close and auto-closes browser window if server shuts down
INJECT = (
    "<script>(function(){var p='@@',byeSent=false;"
    "function s(u){try{navigator.sendBeacon('/__'+u+'?p='+p)}catch(e){}}"
    "function sendBye(){if(byeSent)return;byeSent=true;s('bye');}"
    "s('hello');"
    "window.addEventListener('beforeunload',sendBye);"
    "window.addEventListener('pagehide',sendBye);"
    "setInterval(function(){fetch('/__status?p='+p,{cache:'no-store'})"
    ".then(function(r){if(!r.ok)window.close();return r.text();})"
    ".then(function(t){if(t==='close')window.close();})"
    ".catch(function(){window.close();});},400);"
    "})();</script>"
)

lock = threading.Lock()
st = {
    n: {"open": False, "loaded": False, "started": 0.0, "bye": None, "last_seen": 0.0, "proc": None}
    for n in PAGES
}
running = True
PREFIX = ""


def say(msg=""):
    try:
        print(msg, flush=True)
    except Exception:
        pass


# ---------------- HTTP server ----------------
class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _send(self, code, body=b"", ctype=None):
        self.send_response(code)
        if ctype:
            self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if body and self.command != "HEAD":
            self.wfile.write(body)

    def handle_any(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n:
                self.rfile.read(n)
            parsed = urlparse(self.path)
            rel = unquote(parsed.path).lstrip("/") or "index.html"

            if rel in ("__hello", "__bye", "__status"):
                name = parse_qs(parsed.query).get("p", [""])[0]
                now = time.time()
                if name in st:
                    with lock:
                        if rel == "__hello":
                            st[name]["open"] = True
                            st[name]["loaded"] = True
                            st[name]["bye"] = None
                            st[name]["last_seen"] = now
                        elif rel == "__bye":
                            st[name]["bye"] = now
                        elif rel == "__status":
                            st[name]["loaded"] = True
                            st[name]["last_seen"] = now
                if rel == "__status":
                    msg = b"ok" if running else b"close"
                    return self._send(200, msg, "text/plain; charset=utf-8")
                return self._send(204)

            full = os.path.realpath(os.path.join(ROOT, rel))
            inside = full.startswith(ROOT + os.sep)
            hidden = rel.startswith("profiles") or rel.startswith(".")
            if not inside or hidden or not os.path.isfile(full):
                return self._send(404)

            ext = os.path.splitext(full)[1].lower()
            ctype = MIME.get(ext) or mimetypes.guess_type(full)[0] or "application/octet-stream"
            with open(full, "rb") as f:
                body = f.read()
            page = {"index.html": "game", "lookup.html": "lookup"}.get(rel.lower())
            if page:
                body += INJECT.replace("@@", page).encode("ascii")
            self._send(200, body, ctype)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        except Exception:
            try:
                self._send(500)
            except Exception:
                pass

    do_GET = do_POST = do_HEAD = handle_any


# ---------------- Browser helpers ----------------
def find_browser():
    if IS_MAC:
        chromium = []
        for base in ("/Applications", os.path.expanduser("~/Applications")):
            chromium += [
                base + "/Google Chrome.app/Contents/MacOS/Google Chrome",
                base + "/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
                base + "/Brave Browser.app/Contents/MacOS/Brave Browser",
                base + "/Chromium.app/Contents/MacOS/Chromium",
            ]
        for p in chromium:
            if os.path.isfile(p):
                return ("chromium", p)
        for base in ("/Applications", os.path.expanduser("~/Applications")):
            p = base + "/Firefox.app/Contents/MacOS/firefox"
            if os.path.isfile(p):
                return ("firefox", p)
        return None
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser",
                 "microsoft-edge", "microsoft-edge-stable", "brave-browser"):
        p = shutil.which(name)
        if p:
            return ("chromium", p)
    p = shutil.which("firefox")
    if p:
        return ("firefox", p)
    return None


def open_page(name):
    url = PREFIX + PAGES[name]
    s = st[name]
    now = time.time()
    with lock:
        s["open"] = True
        s["loaded"] = False
        s["started"] = now
        s["last_seen"] = now
        s["bye"] = None
    b = find_browser()
    try:
        if b:
            kind, exe = b
            # Separate profile per window inside install folder so each can close independently
            prof = os.path.join(PROFILES, name)
            os.makedirs(prof, exist_ok=True)
            if kind == "chromium":
                args = [exe, "--user-data-dir=" + prof, "--app=" + url, "--no-first-run",
                        "--no-default-browser-check", "--disable-session-crashed-bubble",
                        "--hide-crash-restore-bubble"]
            else:
                args = [exe, "--no-remote", "--profile", prof, "--new-window", url]
            s["proc"] = subprocess.Popen(args, stdout=DEVNULL, stderr=DEVNULL, stdin=DEVNULL,
                                         start_new_session=True)
        else:
            opener = ["open", url] if IS_MAC else ["xdg-open", url]
            subprocess.Popen(opener, stdout=DEVNULL, stderr=DEVNULL, stdin=DEVNULL,
                             start_new_session=True)
            s["proc"] = None
    except Exception as e:
        say("Could not open a browser automatically (%s). Open this address manually:\n  %s" % (e, url))
        s["proc"] = None


def close_browser(name):
    p = st[name]["proc"]
    if p and p.poll() is None:
        try:
            os.killpg(p.pid, signal.SIGTERM)
        except Exception:
            try:
                p.terminate()
            except Exception:
                pass
    st[name]["proc"] = None


def on_closed(name):
    global running
    with lock:
        st[name]["open"] = False
        st[name]["loaded"] = False
        st[name]["bye"] = None
    close_browser(name)
    if name == "game":
        say("\nGame window closed - shutting down...")
        running = False
    else:
        say("\nLookup closed. Press L to open it again.")


def request_stop(*_):
    global running
    running = False


def main():
    global running, PREFIX

    # Try deterministic ports first (keeps browser localStorage stable), else random
    httpd = None
    for port in (8642, 8643, 8644, 18642, 0):
        try:
            ThreadingHTTPServer.daemon_threads = True
            httpd = ThreadingHTTPServer(("127.0.0.1", port), Handler)
            break
        except OSError:
            continue
    if httpd is None:
        say("Could not start the local server.")
        sys.exit(1)
    PREFIX = "http://127.0.0.1:%d/" % httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, request_stop)

    # Keyboard (cbreak mode on the controlling terminal)
    tty_f = None
    old_attrs = None
    try:
        import termios
        import tty as ttymod
        tty_f = open("/dev/tty", "rb", buffering=0)
        old_attrs = termios.tcgetattr(tty_f.fileno())
        ttymod.setcbreak(tty_f.fileno())
    except Exception:
        tty_f = None

    def restore_tty():
        if tty_f is not None and old_attrs is not None:
            try:
                import termios
                termios.tcsetattr(tty_f.fileno(), termios.TCSADRAIN, old_attrs)
            except Exception:
                pass

    atexit.register(restore_tty)

    say("==================================================")
    say("  Anesthesia Simulator Revived Local Server")
    say("  Running at: " + PREFIX)
    say("--------------------------------------------------")
    if HAS_LOOKUP:
        say("  [L] Reopen Lookup")
    say("  [Q] Quit (closes everything)")
    say("  Closing the game window also closes this window.")
    say("==================================================")

    open_page("game")
    if HAS_LOOKUP:
        open_page("lookup")

    try:
        while running:
            # Keyboard
            if tty_f is not None:
                r, _, _ = select.select([tty_f], [], [], 0.1)
                if r:
                    ch = os.read(tty_f.fileno(), 1).decode(errors="ignore").lower()
                    if ch == "l":
                        if not HAS_LOOKUP:
                            say("Lookup is not installed.")
                        elif st["lookup"]["open"]:
                            say("Lookup is already open.")
                        else:
                            say("Opening Lookup...")
                            open_page("lookup")
                    elif ch == "q":
                        running = False
            else:
                time.sleep(0.1)

            # Fast closed-window detection
            now = time.time()
            for name in ("game", "lookup"):
                s = st[name]
                if not s["open"]:
                    continue
                closed = False
                # Page reported beforeunload/pagehide and did not reload within 0.6s
                if s["bye"] and (now - s["bye"] > 0.6):
                    closed = True
                # Backup: page had loaded, and 400ms heartbeat went silent for > 1.3s
                elif s["loaded"] and (now - s["last_seen"] > 1.3):
                    closed = True
                # Fallback if browser closed before initial load finished
                elif (not s["loaded"]) and s["proc"] is not None and s["proc"].poll() is not None and (now - s["started"] > 5.0):
                    closed = True
                if closed:
                    on_closed(name)
                if not running:
                    break
    finally:
        running = False
        time.sleep(0.5)  # Give /__status poll a moment to close browser windows cleanly
        close_browser("game")
        close_browser("lookup")
        try:
            httpd.shutdown()
        except Exception:
            pass
        restore_tty()


if __name__ == "__main__":
    main()
