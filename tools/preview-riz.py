"""Preview of the yellow and white RIZ on 23.5 (operator 18.12.2026) next to the running screen, without touching it.

Started by tools/preview-riz.cmd from a folder that holds the PR's built page (index.html, d24.js) and its server part
(riz235.py, tv_riz.mjs). Listens on 127.0.0.1:8736:
- /23-5/ and /23-5/d24.js — the PR's page;
- /api/riz — the PR's reader (reads TradingView, changes nothing);
- every other GET — passed to the running 23.5 server on 8735 (candles, family, voice journal, …);
- every POST but one — answered «204» here and NOT passed on: the preview never writes (no voice levels, no bridge to
  TradingView, no usage journal). The one passed on is /api/d24/verify, the check of the page's numbers: the server only
  recomputes them, and without its answer the page shows a red plate as soon as the day has a family (23.12.2026). A press
  of Volatility is not passed on either: the page is told that this is the preview (its state is the working screen's).
Every 30 s it prints what it sees (riz235.listing: the panes read, each strong zone with its digits, the charts it is on
and the time of its first candle in Kyiv time), so the operator can compare with TradingView. Close the window to stop it.
"""
import json
import sys
import urllib.error
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import riz235  # noqa: E402  (the copy from the PR, next to this file)

PORT, MAIN = 8736, 'http://127.0.0.1:8735'
OWN = {'/23-5/': 'index.html', '/23-5/index.html': 'index.html', '/23-5/d24.js': 'd24.js'}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, body=b'', ctype='application/json; charset=utf-8'):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split('?')[0]
        if path in ('/', '/23-5'):
            self.send_response(302); self.send_header('Location', '/23-5/'); self.send_header('Content-Length', '0'); self.end_headers(); return
        if path in OWN:
            f = HERE / OWN[path]
            return self.send(200, f.read_bytes(), 'text/html; charset=utf-8' if f.suffix == '.html' else 'text/javascript; charset=utf-8')
        if path == '/api/riz':
            from urllib.parse import parse_qs, urlparse
            q = {k: v[-1] for k, v in parse_qs(urlparse(self.path).query).items()}
            return self.send(200, json.dumps(riz235.state(q.get('instrument'), q.get('day'), q.get('prev')), ensure_ascii=False).encode('utf-8'))
        self.relay()

    def relay(self, body=None):
        try:
            req = urllib.request.Request(MAIN + self.path, data=body, headers={'Host': '127.0.0.1:8735', 'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=120) as r:
                return self.send(r.status, r.read(), r.headers.get('Content-Type', 'application/octet-stream'))
        except urllib.error.HTTPError as e:
            return self.send(e.code, e.read(), e.headers.get('Content-Type', 'text/plain'))
        except Exception as e:
            return self.send(502, ('Сервер 23.5 (8735) не ответил: %s' % e).encode('utf-8'), 'text/plain; charset=utf-8')

    def do_POST(self):
        n = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(n) if n else b''
        path = self.path.split('?')[0]
        if path == '/api/d24/verify':
            return self.relay(body)
        if path == '/api/volatility':
            try:
                with urllib.request.urlopen(MAIN + path, timeout=10) as r:
                    now = json.loads(r.read())
                return self.send(200, json.dumps(dict(now, refused='Это предпросмотр: кнопка работает на рабочем экране 23.5.'), ensure_ascii=False).encode('utf-8'))
            except Exception:
                pass
        self.send(204)


class Server(ThreadingHTTPServer):
    allow_reuse_address = False      # on Windows a second preview would share the port, and either could answer


def report():
    while True:
        riz235.state('NQ')      # asks TradingView again when the last read is old
        time.sleep(3)
        print(time.strftime('%H:%M:%S'), 'TradingView:', 'прочитан' if riz235._state.get('ok') else 'не прочитан · ' + str(riz235._state.get('error')))
        with riz235._lock:
            panes = list(riz235._state.get('panes') or [])
        for line in riz235.listing(panes):    # per instrument: what was read, each strong RIZ with its timeframes and time
            print('  ' + line)
        sys.stdout.flush()
        time.sleep(27)


if __name__ == '__main__':
    try:
        server = Server(('127.0.0.1', PORT), H)
    except OSError:
        print('Предпросмотр уже работает: http://127.0.0.1:%d/23-5/ . Для свежей сборки закройте прежний и запустите этот файл ещё раз.' % PORT, flush=True)
        time.sleep(20)
        sys.exit(1)
    threading.Thread(target=report, daemon=True).start()
    print('Предпросмотр RIZ: http://127.0.0.1:%d/23-5/  (рабочий экран остаётся на :8735/23-5/). Закрыть окно — остановить.' % PORT)
    server.serve_forever()
