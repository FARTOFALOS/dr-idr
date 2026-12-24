"""Local-only, read-only prototype API and static site. Python standard library."""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import re
import threading
import time
from pathlib import Path
from urllib.parse import parse_qs, urlparse
import importlib
import contract   # DR-LAB-SC-1.1: the semantic gate (stdlib; reads contract/build, see lab/contract.py)
import runtime_identity
import serverlog   # persistent journal: lab/.runtime/logs/server-<port>.log (operator 09.12)
START_SOURCE_REVISION=runtime_identity.current()
START_DATA_REVISION=runtime_identity.data_revision()
engine = None

ROOT = Path(__file__).resolve().parent
DATA_KIND = 'SYNTHETIC'
INTEGRATION = False
PASSIVE_LIVE_REFRESH = False


class _Memo:
    """One computation for many identical polls (operator 09.12: 23.5 «перестаёт отвечать»). Every window of every 23.5
    tab, the voice page and the TradingView bridge poll the same routes (/api/hh1 every 2 s per window, /api/d24/day per
    instrument per window); each poll was computed on its own and they queued behind each other on one interpreter, so a
    0.1–0.6 s answer took 2–16 s and the page's 25 s limit left windows empty. Now an answer computed less than TTL
    seconds ago is sent again byte for byte, and a request that comes while the same one is being computed waits for it.
    A refresh (new candles) empties the memo. Only the read-only routes of MEMO_PATHS; the key is the whole address."""
    TTL = 2.0

    def __init__(self):
        self.lock = threading.Lock(); self.items = {}

    def take(self, key):
        """The fresh bytes, or None: then the caller computes and must put() or drop()."""
        for _ in range(3):
            with self.lock:
                it = self.items.get(key)
                if it and it['data'] is not None and time.monotonic() - it['t'] < self.TTL: return it['data']
                if not it or it['data'] is not None:
                    self.items[key] = dict(t=time.monotonic(), data=None, ev=threading.Event()); return None
                ev = it['ev']
            ev.wait(30)
        return None

    def put(self, key, data):
        with self.lock:
            it = self.items.get(key)
            if it and it['data'] is None: it.update(t=time.monotonic(), data=data); it['ev'].set()

    def drop(self, key):
        with self.lock:
            it = self.items.get(key)
            if it and it['data'] is None: del self.items[key]; it['ev'].set()

    def clear(self):
        with self.lock:
            for it in self.items.values(): it['ev'].set()
            self.items.clear()


MEMO = _Memo()
MEMO_PATHS = {'/api/hh1', '/api/profile', '/api/d24/day', '/api/d24/family', '/api/d24/now', '/api/voice/events', '/api/clusters'}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT/'dist'), **kwargs)

    def end_headers(self):
        # the page must never run a stale copy after an update (the operator only reloads or reopens)
        if not self.path.startswith('/api/'):
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, fmt, *args):
        if len(args)>1 and str(args[1]) not in ('200','304'):
            super().log_message(fmt, *args)

    timeout = 120   # a client that opened a socket and went silent frees its thread after 2 min

    def send_response(self, code, message=None):
        self._status = code
        super().send_response(code, message)

    def _traced(self, method, fn):
        # every request is timed; slow, failed and hung ones land in the journal (lab/serverlog.py)
        path = urlparse(self.path).path
        self._status = None
        serverlog.begin(path)
        try:
            fn()
        except serverlog.DISCONNECT as exc:
            serverlog.error(path, exc)
        finally:
            if getattr(self, '_memo', None): MEMO.drop(self._memo); self._memo = None
            serverlog.end(path, self._status, method)

    def _fail(self, exc):
        # the error is written to the journal; the answer 500 is tried once (the client may be gone already)
        serverlog.error(urlparse(self.path).path, exc)
        if isinstance(exc, serverlog.DISCONNECT): return
        try:
            self.json({'error':'Не удалось выполнить локальный расчёт.'},500)
        except Exception:
            pass

    def json(self, value, status=200):
        data = json.dumps(value, ensure_ascii=False, allow_nan=False).encode('utf-8')
        if status == 200 and getattr(self, '_memo', None):
            MEMO.put(self._memo, data); self._memo = None
        self._send_json(data, status)

    def _send_json(self, data, status=200):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        # every route says which profile of DR-LAB-SC-1.1 its content belongs to (legacy routes: OUTSIDE_SC11)
        self.send_header('X-DR-Lab-Contract', contract.header_for(urlparse(self.path).path))
        self.end_headers()
        self.wfile.write(data)

    def same_origin(self):
        # the usage journal accepts only the page of this very server (spec/DR-LAB-23-5-USAGE-TRACKER.md §3.2)
        host = self.headers.get('Host') or ''
        port = self.server.server_address[1]
        if host not in ('127.0.0.1:%d' % port, 'localhost:%d' % port): return False
        origin = self.headers.get('Origin') or ''
        return origin in ('', 'http://' + host) and (self.headers.get('Sec-Fetch-Site') or 'same-origin') in ('same-origin', 'none')

    def redirect(self, where):
        self.send_response(302)
        self.send_header('Location', where)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        self._traced('GET', self._get)

    def do_POST(self):
        self._traced('POST', self._post)

    def _get(self):
        url = urlparse(self.path)
        params = {k:v[-1] for k,v in parse_qs(url.query).items()}
        self._memo = None
        try:
            if url.path in MEMO_PATHS and not params.get('refresh') and not params.get('force'):
                hit = MEMO.take(self.path)
                if hit is not None: return self._send_json(hit)
                self._memo = self.path
            elif params.get('refresh') or params.get('force') or url.path.endswith('/refresh'):
                MEMO.clear()   # a refresh brings new candles: nothing computed before it is served after it
            if url.path == '/integration-config.js':
                import integration24
                data=('window.DR_INTEGRATION='+json.dumps(integration24.configuration(INTEGRATION),ensure_ascii=False)+';').encode('utf-8')
                self.send_response(200); self.send_header('Content-Type','application/javascript; charset=utf-8')
                self.send_header('Content-Length',str(len(data))); self.end_headers(); self.wfile.write(data); return
            if url.path in ('/api/integration/scene','/api/integration/audit'):
                if not INTEGRATION:
                    return self.json(dict(status='INTEGRATION_DISABLED'),403)
                import integration24
                date=params.get('date') or None
                if date is not None and not re.fullmatch(r'20[0-2]\d-[01]\d-[0-3]\d',date): raise ValueError('date: YYYY-MM-DD')
                packet=integration24.scene(params.get('instrument','NQ'),params.get('session','RDR'),
                    int(params['at']),date,params.get('view','auto'),params.get('scope','weekday'),
                    [k for k in params.get('trials','').split(',') if k])
                if url.path.endswith('/audit'):
                    if packet.get('status')!='OK' or params.get('context')!=packet['context']['id']:
                        return self.json(dict(status='SCENE_CHANGED'))
                    import integration_audit
                    packet=integration_audit.audit(packet,dict(instrument=params.get('instrument','NQ'),session=params.get('session','RDR'),date=date,scope=params.get('scope','weekday'),view=params.get('view','auto')))
                return self.json(packet)
            if url.path == '/api/integration/time-sd':
                if not INTEGRATION:return self.json(dict(status='INTEGRATION_DISABLED'),403)
                if START_SOURCE_REVISION!=runtime_identity.current() or START_DATA_REVISION!=runtime_identity.data_revision():
                    return self.json(dict(status='SOURCE_CHANGED',message='Сборка или история обновилась: откройте DR Lab заново'),409)
                date=params.get('date') or None
                if date is not None and not re.fullmatch(r'20[0-2]\d-[01]\d-[0-3]\d',date):raise ValueError('date: YYYY-MM-DD')
                import time_sd235
                value=time_sd235.response(dict(instrument=params.get('instrument','NQ'),session=params.get('session','RDR'),at=params.get('at','0'),
                    date=date,view=params.get('view','auto'),scope=params.get('scope','weekday'),scale=params.get('scale','1'),region=params.get('region'),link=params.get('link')))
                if START_SOURCE_REVISION!=runtime_identity.current() or START_DATA_REVISION!=runtime_identity.data_revision():
                    return self.json(dict(status='SOURCE_CHANGED',message='Во время расчёта обновились исходники или история'),409)
                return self.json(value)
            if url.path == '/api/integration/pullbacks':
                # DR-LAB-PB-0.1 (lab/pullbacks24.py): the candidate «Откаты перед обновлением экстремума» over the family on
                # screen; its own envelope from the candidate registry, never the accepted map
                if not INTEGRATION: return self.json(dict(status='INTEGRATION_DISABLED'),403)
                if START_SOURCE_REVISION!=runtime_identity.current() or START_DATA_REVISION!=runtime_identity.data_revision():
                    return self.json(dict(status='SOURCE_CHANGED',message='Сборка или история обновилась: откройте DR Lab заново'),409)
                date=params.get('date') or None
                if date is not None and not re.fullmatch(r'20[0-2]\d-[01]\d-[0-3]\d',date): raise ValueError('date: YYYY-MM-DD')
                import pullbacks24
                value=pullbacks24.response(dict(instrument=params.get('instrument','NQ'),session=params.get('session','RDR'),at=params.get('at','0'),
                                                date=date,view=params.get('view','auto'),scope=params.get('scope','weekday'),region=params.get('region')))
                if START_SOURCE_REVISION!=runtime_identity.current() or START_DATA_REVISION!=runtime_identity.data_revision():
                    return self.json(dict(status='SOURCE_CHANGED',message='Во время расчёта обновились исходники или история'),409)
                return self.json(value)
            if url.path == '/api/profile':
                # the author's day profile on the live candles, for the panel «Сводка» of 23.5 (lab/day_profile.py)
                import day_profile
                return self.json(day_profile.for_page())
            if url.path == '/api/hh1':
                # operator 07.12: the 1HH table of «Сводка» (lab/hh1.py) — YM / ES / NQ × 1H 2H 4H 7H D
                import hh1
                return self.json(hh1.for_page())
            if url.path == '/api/volatility':
                # operator 23.12: the state of the button Volatility (lab/volatility.py)
                import volatility
                return self.json(volatility.state(params.get('instrument') if params.get('instrument') in volatility.TICK else 'NQ'))
            if url.path == '/api/clusters':
                # operator 09.12: the bands of TradingView's script «Кластеры DR» for the eye of 23.5 (lab/clusters235.py)
                import clusters235
                return self.json(clusters235.state(params.get('instrument', 'NQ'), bool(params.get('force'))))
            if url.path == '/api/voice/events':
                # operator 03.12: the notifications of the day (lab/dr_voice.py::journal) for the feed of 23.5
                import dr_voice
                d = (q.get('day') or [None])[0] if (q := parse_qs(url.query)) else None
                if d is not None and not re.fullmatch(r'20[0-2]\d-[01]\d-[0-3]\d', d): raise ValueError('day: YYYY-MM-DD')
                return self.json(dr_voice.journal(d))
            if url.path == '/api/health':
                return self.json({'status':'ok','data_kind':DATA_KIND,'version':engine.VERSION,'integration':INTEGRATION,'workspace':str(ROOT.parent),
                                  'source_revision':START_SOURCE_REVISION,'current_source_revision':runtime_identity.current(),
                                  'data_revision':START_DATA_REVISION,'current_data_revision':runtime_identity.data_revision(),
                                  'passive_live_refresh':PASSIVE_LIVE_REFRESH})
            if url.path == '/api/query':
                return self.json(engine.query(params))
            if url.path == '/api/scene':
                value = engine.scene(params.get('id',''))
                return self.json(value or {'error':'Сцена не найдена'}, 200 if value else 404)
            if url.path == '/api/circles90':
                # script 90's 3-6-9 circles read from TradingView (lab/circles90.py, operator 27.11.2026)
                import circles90
                return self.json(circles90.state(params.get('instrument'), params.get('day')))
            if url.path == '/api/riz':
                # operator 18.12: the yellow and white RIZ boxes as his TradingView shows them, read only (lab/riz235.py)
                import riz235
                return self.json(riz235.state(params.get('instrument'), params.get('day'), params.get('prev')))
            if url.path in ('/api/live', '/api/live/refresh'):
                import live
                inst = params.get('instrument', 'NQ'); session = params.get('session', 'RDR')
                if url.path.endswith('/refresh'):
                    try:
                        live.fetch(inst)
                    except Exception as exc:
                        return self.json({'status': 'error', 'message': str(exc)}, 200)
                at = params.get('at')
                return self.json(live.state(inst, session, int(float(at)) if at not in (None, '') else None))
            if url.path in ('/api/day', '/api/day/refresh', '/api/cohort', '/api/family', '/api/family-v1'):
                import live, scene21
                inst = params.get('instrument', 'NQ')
                if url.path == '/api/day/refresh':
                    try:
                        live.fetch(inst)
                    except Exception as exc:
                        return self.json({'status': 'error', 'message': str(exc)}, 200)
                if url.path in ('/api/cohort', '/api/family', '/api/family-v1'):
                    at = params.get('at')
                    if url.path == '/api/cohort':
                        fn = scene21.cohort
                    elif url.path == '/api/family-v1':
                        fn = scene21.family_sem_v1
                    else:
                        fn = scene21.family
                    return self.json(fn(inst, params.get('session', 'RDR'), int(float(at)) if at not in (None, '') else None))
                return self.json(scene21.day_view(inst))
            if url.path == '/api/contract':
                # DR-LAB-SC-1.1: the compiled machine contract (registry, stamps) and its runtime status
                return self.json(contract.public_registry())
            if url.path in ('/api/d24/family', '/api/d24/now') and contract.stale():
                # a stale executable contract publishes no statistic (fail closed); the reasons are in the envelope
                return self.json(contract.stale_response(url.path, params))
            if url.path == '/api/d24/now':
                # DR-LAB-NOW-1.0 (lab/now24.py): the layer «Сейчас» of the family at the slice; never the base map
                import now24
                inst = params.get('instrument', 'NQ')
                date = params.get('date') or None
                if date is not None and not re.fullmatch(r'20[0-2]\d-[01]\d-[0-3]\d', date):
                    raise ValueError('date: YYYY-MM-DD')
                at = params.get('at')
                return self.json(contract.finalize(url.path, now24.live(inst, params.get('session', 'RDR'), int(float(at)) if at not in (None, '') else None,
                                                                        date, params.get('view', 'auto'), bool(params.get('debug')))))
            if url.path in ('/api/d24/day', '/api/d24/family', '/api/d24/dates'):
                # design 24 (lab/scene24.py): the statistical layer of DR-LAB-SEM-1.0; `date` = a trading date of
                # 2006-2025 shown as if it were today (its families use only earlier sessions), empty = the live day
                import scene24
                inst = params.get('instrument', 'NQ')
                date = params.get('date') or None
                if date is not None and not re.fullmatch(r'20[0-2]\d-[01]\d-[0-3]\d', date):
                    raise ValueError('date: YYYY-MM-DD')
                if url.path == '/api/d24/dates':
                    return self.json(contract.finalize(url.path, scene24.dates(inst)))
                if url.path == '/api/d24/day':
                    if not date and params.get('refresh'):
                        import live
                        try:
                            live.fetch(inst)
                        except Exception as exc:
                            return self.json({'status': 'error', 'message': str(exc)}, 200)
                    return self.json(contract.finalize(url.path, contract.attach_day(scene24.day_view(inst, date), dict(instrument=inst, date=date))))
                at = params.get('at')
                return self.json(contract.finalize(url.path, scene24.family(inst, params.get('session', 'RDR'), int(float(at)) if at not in (None, '') else None,
                                                                            date, params.get('view', 'auto'))))
            if url.path == '/api/usage/23-5/export':
                # the usage journal of 23.5 for a period (lab/usage235.py): how the screen was used, never market data
                if not self.same_origin(): return self.json({'error': 'only the page of this server'}, 403)
                import usage235
                return self.json(usage235.export(usage235._parse(params.get('from')), usage235._parse(params.get('to')),
                                                instrument=params.get('instrument') or None, session=params.get('session') or None))
            if url.path == '/api/spec':
                path = ROOT.parent/'docs'/'SEMANTICS.md'
                return self.json({'text':path.read_text(encoding='utf-8') if path.exists() else 'Смысловая спецификация готовится вместе с интерфейсом.'})
            if url.path.startswith('/api/'):
                return self.json({'error':'Неизвестный запрос'},404)
            # the main screen is 23.5 since 2026-10-27 (operator: «23.5 стал основным экраном»): the root opens it; screen 24
            # (the main screen from 2026-10-01 night) stays at /24/, design 22 at /22/ (its built page is /index.html);
            # the fragment of the address is kept by the browser
            if url.path == '/':
                return self.redirect('/23-5/')
            if url.path in ('/22', '/22/'):
                return self.redirect('/index.html')
            return super().do_GET()
        except (ValueError, TypeError) as exc:
            self.json({'error': str(exc)},400)
        except serverlog.DISCONNECT:
            raise
        except Exception as exc:
            self._fail(exc)

    def _post(self):
        # DR-LAB-SC-1.1: the page's own passports recomputed by the reference definitions (tests/ui_check24.js), the
        # candidate continuations, and the one writing route: the usage journal of 23.5 (lab/.runtime only)
        url = urlparse(self.path)
        try:
            if url.path == '/api/usage/23-5/events':
                # the usage journal of 23.5: a packet of finished events, written in one transaction, acknowledged after
                # the commit; a resent event_id is ignored (lab/usage235.py). The chart never waits for this answer.
                if not self.same_origin(): return self.json({'error': 'only the page of this server'}, 403)
                n = int(self.headers.get('Content-Length') or 0)
                import usage235
                if n > usage235.MAX_BODY: raise ValueError('body too large')
                return self.json(usage235.accept(self.rfile.read(n)))
            if url.path == '/api/integration/continuations':
                if not INTEGRATION: return self.json(dict(status='INTEGRATION_DISABLED'),403)
                if START_SOURCE_REVISION!=runtime_identity.current() or START_DATA_REVISION!=runtime_identity.data_revision():
                    return self.json(dict(status='SOURCE_CHANGED',message='Сборка или история обновилась: откройте DR Lab заново'),409)
                n=int(self.headers.get('Content-Length') or 0)
                if n>100_000: raise ValueError('body too large')
                req=json.loads(self.rfile.read(n).decode('utf-8') or '{}')
                import continuations24
                value=continuations24.response(req)
                if START_SOURCE_REVISION!=runtime_identity.current() or START_DATA_REVISION!=runtime_identity.data_revision():
                    return self.json(dict(status='SOURCE_CHANGED',message='Во время расчёта обновились исходники или история'),409)
                return self.json(value)
            if url.path == '/api/volatility':
                # operator 23.12: the button Volatility is switched on with a rectangle, off, or «пусто, жду дальше»
                if not self.same_origin(): return self.json({'error': 'only the page of this server'}, 403)
                n = int(self.headers.get('Content-Length') or 0)
                if n > 2_000: raise ValueError('body too large')
                import volatility
                return self.json(volatility.press(json.loads(self.rfile.read(n).decode('utf-8') or '{}')))
            if url.path == '/api/voice/levels':
                # the levels 70 % / 50 % the page 23.5 shows (tp235.js::tpVoice): the minute voice says when they are
                # reached (lab/dr_voice.py); kept in memory only
                if not self.same_origin(): return self.json({'error': 'only the page of this server'}, 403)
                n = int(self.headers.get('Content-Length') or 0)
                if n > 10_000: raise ValueError('body too large')
                # operator 16.12: only the hidden voice page (lab/voice_page.mjs) hands over the levels; any other tab
                # (an older build) is ignored, so the voice and TradingView follow one page
                if self.headers.get('X-DRLab-Voice') != '1':
                    self.rfile.read(n)
                    return self.json({'ok': False, 'ignored': 'not the hidden voice page'})
                import dr_voice
                return self.json(dr_voice.set_levels(json.loads(self.rfile.read(n).decode('utf-8') or '{}')))
            if url.path != '/api/d24/verify':
                return self.json({'error': 'Неизвестный запрос'}, 404)
            n = int(self.headers.get('Content-Length') or 0)
            if n > 4_000_000: raise ValueError('body too large')
            req = json.loads(self.rfile.read(n).decode('utf-8') or '{}')
            import scene24
            date = req.get('date') or None
            if date is not None and not re.fullmatch(r'20[0-2]\d-[01]\d-[0-3]\d', date):
                raise ValueError('date: YYYY-MM-DD')
            inst, session = req.get('instrument', 'NQ'), req.get('session', 'RDR')
            fam = scene24.family(inst, session, req.get('at'), date, req.get('view', 'auto'))
            if fam.get('status') != 'ok':
                return self.json({'status': fam.get('status'), 'mismatches': [], 'checked': 0})
            day = scene24.day_view(inst, date)
            passports = req.get('passports') or []
            bars, tick = day.get('bars') or [], float(day.get('tick') or 0.25)
            # «Слой от Anthropic» (candidate DR-LAB-ANT-0.1): its estimands exist only in the candidate edition, so its
            # passports are recomputed by the candidate gate (the same reference code, the candidate registry)
            ant = [p for p in passports if str(p.get('estimand') or '').startswith('EST:ANT-')]
            bad = contract.verify_passports(fam, bars, tick, [p for p in passports if p not in ant])
            if ant and INTEGRATION:
                import integration24
                bad += integration24.review_gate().verify_passports(fam, bars, tick, ant)
            elif ant:
                bad += [dict(id=p.get('id'), estimand=p.get('estimand'), error='a candidate number: this server runs without --integration') for p in ant]
            return self.json({'status': 'ok', 'snapshot_id': fam['snapshot_id'], 'checked': len(passports), 'mismatches': bad})
        except (ValueError, TypeError) as exc:
            self.json({'error': str(exc)}, 400)
        except serverlog.DISCONNECT:
            raise
        except Exception as exc:
            self._fail(exc)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8767)
    parser.add_argument('--data', choices=['market', 'demo'], default='market')
    parser.add_argument('--integration',action='store_true')
    parser.add_argument('--passive-live-refresh', action='store_true')
    parser.add_argument('--usage-db', help='another file for the usage journal of 23.5 (a test stand; default lab/.runtime/usage-23-5.sqlite3)')
    args = parser.parse_args()
    if args.passive_live_refresh and args.data != 'market':
        parser.error('--passive-live-refresh requires market data')
    if args.integration and args.data != 'market':
        parser.error('--integration requires --data market; synthetic and market scenes stay separate')
    INTEGRATION = args.integration
    if args.usage_db:
        import usage235
        usage235.DB_PATH = Path(args.usage_db).resolve()
    PASSIVE_LIVE_REFRESH = args.passive_live_refresh
    engine = importlib.import_module('engine' if args.data == 'demo' else 'engine_market')
    DATA_KIND = 'SYNTHETIC' if args.data == 'demo' else 'MARKET'
    serverlog.setup(args.port, ROOT/'.runtime')
    serverlog.LOG.info('start pid %d port %d integration=%s passive=%s source %s data %s', __import__('os').getpid(), args.port, INTEGRATION, PASSIVE_LIVE_REFRESH, START_SOURCE_REVISION[:12], START_DATA_REVISION[:12])
    engine.initialize()
    server = ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
    if PASSIVE_LIVE_REFRESH:
        import live
        live.start_minute_refresh()
    if DATA_KIND == 'MARKET':
        import circles90
        circles90.start()   # voice + data of script 90's circles from TradingView (operator 27.11.2026)
    print(f'DR Lab ready: http://127.0.0.1:{args.port} · {DATA_KIND}',flush=True)
    serverlog.LOG.info('ready on %d', args.port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        serverlog.LOG.info('stop')
        if PASSIVE_LIVE_REFRESH: live.stop_minute_refresh()
        server.server_close()
