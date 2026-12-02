"""Local M1 archive and request queue for NinjaTrader Desktop."""
from __future__ import annotations

import argparse
import calendar
from contextlib import contextmanager
import csv
import datetime as dt
import html
import msvcrt
import os
from pathlib import Path
import re
import sqlite3
import struct
import time
import traceback
import uuid
import xml.etree.ElementTree as ET
from zoneinfo import ZoneInfo

from trades import FAMILY, JOURNAL, NT_DB, collect as collect_trades

ROOT = Path(__file__).resolve().parent
ARCHIVE = ROOT / '.runtime' / 'nt-market'
SYMBOLS = ('NQ', 'ES', 'YM', 'MNQ', 'MES', 'MYM')
KINDS = {'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago',
         'UTC': 'UTC', 'FLE Standard Time': 'Europe/Kyiv'}
MINUTE = dt.timedelta(minutes=1)
UTC = dt.timezone.utc
NY = ZoneInfo('America/New_York')
EPOCH = dt.datetime(1, 1, 1)
MONTHS = ('JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC')
WEEK = ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')
SCHEMA = """
create table if not exists bars(
 contract text not null, close_utc integer not null, o real, h real, l real, c real,
 source text not null, primary key(contract,close_utc)) without rowid;
create index if not exists bars_by_close on bars(close_utc);
create table if not exists cache_files(
 file text primary key, stamp text not null, zone text not null);
create table if not exists jobs(
 id text primary key, contract text, from_day text, to_day text, mode text,
 submitted integer, status text, returned integer, first_utc integer, last_utc integer, detail text);
create table if not exists source_errors(file text primary key, detail text);
create table if not exists meta(key text primary key, value text not null);
create table if not exists bar_revisions(
 id integer primary key, contract text not null, close_utc integer not null,
 o real, h real, l real, c real, source text not null, replaced_utc integer not null);
create trigger if not exists archive_previous_prices before update on bars
when old.o != new.o or old.h != new.h or old.l != new.l or old.c != new.c
begin
 insert into bar_revisions(contract,close_utc,o,h,l,c,source,replaced_utc)
 values(old.contract,old.close_utc,old.o,old.h,old.l,old.c,old.source,unixepoch());
end;
"""


def atomic(path, contents):
    tmp = path.with_name(f'.{path.name}.{uuid.uuid4().hex}.tmp')
    tmp.write_text(contents, encoding='utf-8', newline='')
    os.replace(tmp, path)


def decode(data, zone):
    """Read local NT8 minute cache. Validate flags and prices before any write."""
    version, tick, first, origin = struct.unpack_from('<iddq', data)
    if version != 1 or tick not in (0.25, 1):
        raise ValueError('unsupported minute cache header')
    at = EPOCH + dt.timedelta(microseconds=origin // 10)
    price = round(first / tick)
    cursor = 28
    sizes = (0, 1, 2, 4)
    while cursor < len(data):
        def take(size):
            nonlocal cursor
            end = cursor + size
            if end > len(data):
                raise ValueError('incomplete minute record')
            value = int.from_bytes(data[cursor:end], 'big')
            cursor = end
            return value

        flags, offsets = take(1), take(1)
        time_code, open_code, payload = flags & 3, (flags >> 2) & 3, flags >> 5
        if not payload or offsets & 12:
            raise ValueError('unknown minute record')
        elapsed = take(sizes[time_code]) if time_code else 1
        at += elapsed * MINUTE
        width = sizes[open_code]
        if width:
            price += take(width) - (1 << (8 * width - 1))
        high = price + take(sizes[(offsets >> 4) & 3])
        low = price - take(sizes[offsets >> 6])
        close = low + take(sizes[offsets & 3])
        take((0, 1, 1, 1, 1, 2, 4, 8)[payload])
        if at.second or at.microsecond or not low <= min(price, close) <= max(price, close) <= high:
            raise ValueError('invalid minute time or OHLC')
        yield int(at.replace(tzinfo=zone, fold=1).timestamp()), *(p * tick for p in (price, high, low, close))


def insert(db, contract, rows, source):
    db.executemany("""insert into bars values(?,?,?,?,?,?,?)
        on conflict(contract,close_utc) do update set
         o=excluded.o,h=excluded.h,l=excluded.l,c=excluded.c,source=excluded.source
        where excluded.source='provider' or bars.source='cache'""",
                   ((contract, *row, source) for row in rows))


def folder_contract(folder):
    match = re.fullmatch(r'(NQ|ES|YM|MNQ|MES|MYM) (0[1-9]|1[0-2])-(\d{2})', folder)
    return f'{match[1]} {MONTHS[int(match[2])-1]}{match[3]}' if match else None


def import_cache(db, nt):
    windows_zone = ET.parse(nt / 'Config.xml').findtext('.//TimeZoneInfoSerializable')
    zone = ZoneInfo(KINDS[windows_zone])
    files = db.execute('select file,stamp,zone from cache_files').fetchall()
    known = {f: (s, z) for f, s, z in files}
    for path in sorted((nt / 'db/minute').glob('*/20*.Last.ncd')):
        contract = folder_contract(path.parent.name)
        if not contract or path.name[:8] < '20260101':
            continue
        key = f'{path.parent.name}/{path.name}'
        try:
            stat = path.stat()
            stamp = f'{stat.st_mtime_ns}:{stat.st_size}'
            if stat.st_size <= 28 or known.get(key) == (stamp, zone.key):
                continue
            if key in known and known[key][1] != zone.key:
                raise ValueError('terminal zone changed; date requires time-zone review')
            data = path.read_bytes()
            rows = list(decode(data, zone))
            if path.stat().st_mtime_ns != stat.st_mtime_ns or len(data) != stat.st_size:
                continue
            # Recent files may also contain the still-forming minute.
            now = int(dt.datetime.now(UTC).timestamp())
            insert(db, contract, (r for r in rows if r[0] < now), 'cache')
            db.execute('insert or replace into cache_files values(?,?,?)', (key, stamp, zone.key))
            db.execute('delete from source_errors where file=?', (key,))
        except (OSError, ValueError, struct.error, OverflowError) as error:
            db.execute('insert or replace into source_errors values(?,?)', (key, str(error)))


def contract_windows(first, last):
    """Archive both nearby expiries around the quarterly transition."""
    expiries = []
    for year in range(first.year - 1, last.year + 2):
        for month in (3, 6, 9, 12):
            friday = [w[calendar.FRIDAY] for w in calendar.Calendar().monthdayscalendar(year, month)
                      if w[calendar.FRIDAY]][2]
            expiries.append(dt.date(year, month, friday))
    for previous, expiry in zip(expiries, expiries[1:]):
        lo, hi = max(first, previous - dt.timedelta(days=10)), min(last, expiry)
        if lo <= hi:
            suffix = MONTHS[expiry.month - 1] + f'{expiry.year % 100:02d}'
            yield from ((f'{root} {suffix}', lo, hi) for root in SYMBOLS)


def enqueue(db, base, now, contract, first, last, mode):
    interval = (14 * 86400 if mode.startswith('probe') or mode in ('backfill','missed')
                else 23 * 3600 if mode == 'daily-recheck' else 30 * 60)
    threshold = now - interval
    if db.execute("""select 1 from jobs where contract=? and from_day=? and to_day=? and mode=?
        and (status='queued' or (submitted>=? and status not in ('error','expired')))""",
                  (contract, str(first), str(last), mode, threshold)).fetchone():
        return
    if db.execute("""select 1 from jobs where contract=? and from_day=? and to_day=? and mode=?
        and submitted>=? and status in ('error','expired')""", (contract, str(first), str(last), mode, now-3600)).fetchone():
        return
    job = uuid.uuid4().hex
    db.execute('insert into jobs values(?,?,?,?,?,?,?,null,null,null,null)',
               (job, contract, str(first), str(last), mode, now, 'queued'))
    db.commit()
    atomic(base / 'requests' / f'{now:011d}-{job}.req', f'{job}\t{contract}\t{first}\t{last}\n')


def import_responses(db, base):
    for path in sorted((base / 'responses').glob('*.tsv'), key=lambda p: p.stat().st_mtime_ns):
        job = path.stem
        record = db.execute('select contract,status,from_day,to_day from jobs where id=?', (job,)).fetchone()
        if not record or record[1] in ('ok', 'error'):
            continue
        try:
            lines = path.read_text(encoding='utf-8-sig').splitlines()
            state, detail = lines[0].split('\t', 1)
            if state not in ('ok', 'error'):
                raise ValueError('invalid provider status')
            first = dt.datetime.combine(dt.date.fromisoformat(record[2])-dt.timedelta(days=1),dt.time(),NY).timestamp()
            last = dt.datetime.combine(dt.date.fromisoformat(record[3])+dt.timedelta(days=1),dt.time(),NY).timestamp()
            closes = {}
            for line in lines[1:]:
                raw_t, *raw_prices = line.split('\t')
                t, prices = int(raw_t), tuple(float(x) for x in raw_prices)
                if t%60 or len(prices) != 4 or not prices[2] <= min(prices[0], prices[3]) <= max(prices[0], prices[3]) <= prices[1]:
                    raise ValueError('invalid provider OHLC')
                if first <= t <= last:
                    if t in closes and closes[t] != prices:
                        raise ValueError('conflicting duplicate provider minute')
                    closes[t] = prices
            if state == 'ok':
                insert(db, record[0], ((t,*row) for t,row in closes.items()), 'provider')
            db.execute('update jobs set status=?, detail=?, returned=?, first_utc=?,last_utc=? where id=?',
                       (state, detail, len(closes), min(closes, default=None), max(closes, default=None), job))
        except (OSError, ValueError, IndexError) as error:
            db.execute('update jobs set status=?,detail=? where id=?', ('error', str(error), job))


def stamp(t):
    return dt.datetime.fromtimestamp(t, NY).isoformat(timespec='minutes') if t is not None else '—'


def write_context(db, base):
    if not JOURNAL.exists():
        return 0
    after = dt.datetime.now(NY) - dt.timedelta(days=2)
    with sqlite3.connect(JOURNAL.as_uri() + '?mode=ro', uri=True) as journal:
        fills = journal.execute("""select a.kind,e.instrument,e.time_utc,e.side,e.quantity,e.price,e.execution_id,e.order_id
            from nt_executions e join nt_accounts a on a.name=e.account
            where a.kind in ('prop','sim') and e.t>=? order by e.t,e.nt_id""", (after.timestamp(),)).fetchall()
        context = {(family, t+300): (datetime_utc(t+300), o, h, l, c, feed)
                   for family, t, o, h, l, c, feed in journal.execute(
                       'select family,t,o,h,l,c,feed from bars where t>=?', (after.timestamp()-300,))}
    from_minutes = minute_context(db, int(after.timestamp())-600)
    target = base / 'executions-context.csv'
    temp = base / 'executions-context.tmp'
    with temp.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.writer(stream)
        market_columns = tuple(f'{symbol.lower()}_{field}' for symbol in ('NQ','ES','YM')
                               for field in ('m5_close_utc','open','high','low','close','feed'))
        writer.writerow(('account_kind','contract','execution_utc','side','quantity','price','execution_id','order_id',
                         'minute_close_utc','open','high','low','close','source','coverage',
                         'context_family',*market_columns))
        for kind, raw_contract, time, side, qty, price, eid, oid in fills:
            contract = folder_contract(raw_contract) or raw_contract
            fill_time = int(dt.datetime.fromisoformat(time).timestamp())
            close = (fill_time // 60 + 1) * 60
            bar = db.execute('select o,h,l,c,source from bars where contract=? and close_utc=?', (contract,close)).fetchone()
            status = 'missing_minute' if not bar else 'matched' if bar[2] <= price <= bar[1] else 'outside_range'
            family = FAMILY.get(contract.split(' ')[0], '')
            # A candle closing exactly at the execution is excluded unless a published snapshot proves availability.
            cutoff = (fill_time-1) // 300 * 300
            markets = tuple(value for symbol in ('NQ','ES','YM')
                            for value in (context.get((symbol,cutoff)) or from_minutes.get((symbol,cutoff), ('',)*6)))
            writer.writerow((kind,contract,time,side,qty,price,eid,oid,datetime_utc(close),
                             *(bar or ('',)*5),status,family,*markets))
    os.replace(temp, target)
    return len(fills)


def minute_context(db, after):
    groups = {}
    for contract, t, o, h, l, c in db.execute("""select contract,close_utc,o,h,l,c from bars
        where close_utc>=? and (contract like 'NQ %' or contract like 'ES %' or contract like 'YM %')
        order by contract,close_utc""", (after,)):
        close = (t+299)//300*300
        groups.setdefault((contract,close), []).append((t,o,h,l,c))
    result = {}
    ambiguous = set()
    for (contract,close), rows in groups.items():
        if [r[0] for r in rows] != list(range(close-240,close+1,60)):
            continue
        key = (contract.split(' ')[0],close)
        if key in result:
            ambiguous.add(key)
        else:
            result[key] = (datetime_utc(close), rows[0][1], max(r[2] for r in rows),
                           min(r[3] for r in rows), rows[-1][4], f'NinjaTrader M1 · {contract}')
    for key in ambiguous:
        del result[key]
    return result


def datetime_utc(t):
    return dt.datetime.fromtimestamp(t, UTC).isoformat()


def write_day(db, base, day):
    start = dt.datetime.combine(day-dt.timedelta(days=1), dt.time(17), NY)
    end = dt.datetime.combine(day, dt.time(17), NY)
    name = f'{day}-candles.csv'
    target, temp = base/name, base/f'{name}.tmp'
    counts = {}
    with temp.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(('contract','minute_close_utc','minute_close_new_york','open','high','low','close','source'))
        for contract, t, o, h, l, c, source in db.execute("""select * from bars where close_utc>? and close_utc<=?
             order by contract,close_utc""", (start.timestamp(), end.timestamp())):
            counts[contract] = counts.get(contract,0)+1
            writer.writerow((contract,datetime_utc(t),stamp(t),o,h,l,c,source))
    os.replace(temp,target)
    return name, counts


def enqueue_range(db, base, now, first_day, last_day, mode):
    for contract, first, end in contract_windows(first_day,last_day):
        while first <= end:
            boundary = min(end, first+dt.timedelta(days=29))
            enqueue(db,base,now,contract,first,boundary,mode)
            first = boundary+dt.timedelta(days=1)


def expected_minutes(template, day, now):
    """Scheduled ETH closes to date, including exchange holidays in the local template."""
    zone = ZoneInfo(KINDS[template.findtext('TimeZone')])
    holidays = template.findall('./HolidaysSerializable/*')
    if any((holiday.text or '')[:10] == str(day) for holiday in holidays):
        return set()
    partials = [row for row in template.findall('./PartialHolidaysSerializable/*')
                if (row.findtext('Date') or '')[:10] == str(day)]
    if any(len(row.findall('./Sessions/*')) for row in partials):
        return None

    def bound(row, part):
        offset = (day.weekday()-WEEK.index(row.findtext(part+'Day'))) % 7
        time = int(row.findtext(part+'Time'))
        return dt.datetime.combine(day-dt.timedelta(days=offset),dt.time(time//100,time%100),zone)

    expected = set()
    for session in template.findall('./Sessions/Session'):
        if session.findtext('TradingDay') != WEEK[day.weekday()]:
            continue
        start,end = bound(session,'Begin'),bound(session,'End')
        for partial in partials:
            constraint = partial.find('Constraint')
            if partial.findtext('IsEarlyEnd') == 'true':
                end = min(end,bound(constraint,'End'))
            if partial.findtext('IsLateBegin') == 'true':
                start = max(start,bound(constraint,'Begin'))
        expected.update(range(int(start.timestamp())+60,min(now,int(end.timestamp()))+1,60))
    return expected


def report(db, nt, base, joined):
    coverage = db.execute("""select contract,count(*),sum(source='provider'),min(close_utc),max(close_utc)
        from bars group by contract order by contract""").fetchall()
    jobs = db.execute("""select contract,mode,from_day,to_day,status,returned,first_utc,last_utc,detail
        from jobs where mode like 'probe%' or mode in ('backfill','missed')
        order by mode,contract,from_day,submitted desc""").fetchall()
    errors = db.execute('select file,detail from source_errors order by file').fetchall()
    pending = db.execute("select count(*) from jobs where status='queued'").fetchone()[0]
    now = dt.datetime.now(NY)
    day = now.date()
    if now.hour >= 18 and now.weekday() in (0,1,2,3,6):
        day += dt.timedelta(days=1)
    try:
        template_path = nt/'templates/TradingHours/CME US Index Futures ETH.xml'
        template = ET.parse(template_path).getroot().find('TradingHours')
    except (ET.ParseError, OSError):
        template = None
    downloads = []
    days = []
    for offset in range(5):
        archive_day = day - dt.timedelta(days=offset)
        name, counts = write_day(db,base,archive_day)
        try:
            expected = expected_minutes(template,archive_day,int(now.timestamp())) if template is not None else None
        except (KeyError, TypeError, ValueError, AttributeError):
            expected = None
        if counts:
            downloads.append(f'<li><a href="{name}">{archive_day}</a> · ' + html.escape(
                ', '.join(f'{contract}: {count}' for contract,count in counts.items())) + '</li>')
        if expected is None:
            days.append((archive_day,'—','—','—','расписание не сверено'))
        elif expected:
            for contract,_,_ in contract_windows(archive_day,archive_day):
                actual = {t for t, in db.execute("""select close_utc from bars
                    where contract=? and close_utc between ? and ?""", (contract,min(expected),max(expected)))}
                days.append((archive_day,contract,len(expected),len(expected&actual),len(expected-actual)))
    def table(headers, rows):
        return '<table><tr>' + ''.join('<th>'+html.escape(s)+'</th>' for s in headers) + '</tr>' + ''.join(
            '<tr>'+''.join('<td>'+html.escape(str(x if x is not None else '—'))+'</td>' for x in row)+'</tr>' for row in rows) + '</table>'
    body = ('<!doctype html><meta charset=utf-8><title>Архив минуток NinjaTrader</title>'
            '<style>body{font:15px system-ui;margin:2rem;background:#f7f7f5;color:#171717}table{border-collapse:collapse;background:white}th,td{text-align:left;border:1px solid #ddd;padding:.4rem .6rem}a{color:#004d89}</style>'
            '<h1>Архив минуток NinjaTrader</h1>'
            f'<p>Обновлено {stamp(int(dt.datetime.now(UTC).timestamp()))} по Нью-Йорку. Запросов в очереди: {pending}.</p>'
            f'<p><a href="executions-context.csv">Исполнения со свечами</a> ({joined} строк) · <a href="../trades/report.html">Журнал сделок</a></p>'
            '<h2>Последние выгрузки M1</h2><ul>' + ''.join(downloads) + '</ul>'
            '<h2>Покрытие календаря ETH</h2>' +
            '<p>Минута без свечи может означать отсутствие сделок. Таблица только показывает расхождение с расписанием.</p>' +
            table(('День ET','Контракт','Минуты по расписанию','Свечи в архиве','Минуты без свечи'),days) +
            '<h2>Что сохранено</h2>' + table(('Контракт','Минуты','Через запрос','Первая свеча ET','Последняя свеча ET'),
                ((c,n,k,stamp(a),stamp(b)) for c,n,k,a,b in coverage)) +
            '<p>Первая и последняя свеча показывают границы записей. Покрытие между ними может иметь пропуски. '
            'M5 берётся из кэша 23.5 или собирается из пяти минуток одного контракта NinjaTrader. '
            'Время первого показа в интерфейсе пока не записывается.</p>'
            '<h2>Проверки глубины</h2>' + table(('Контракт','Тест','С','По','Статус','Свечи','Первая ET','Последняя ET','Ответ'),
                ((c,m,a,b,s,n,stamp(x),stamp(y),d) for c,m,a,b,s,n,x,y,d in jobs)))
    if errors:
        body += '<h2>Ошибки локального кэша</h2>'+table(('Файл','Ошибка'),errors)
    atomic(base / 'report.html', body)


def retire_responses(db, base, now):
    for path in (base / 'responses').glob('*.tsv'):
        try:
            receipt = db.execute('select status from jobs where id=?', (path.stem,)).fetchone()
            if receipt and receipt[0] in ('ok','error') and now-path.stat().st_mtime > 86400:
                path.unlink()
        except FileNotFoundError:
            continue


def ingest(db, nt, base):
    import_cache(db, nt)
    import_responses(db, base)
    db.commit()
    instant = dt.datetime.now(UTC)
    now = int(instant.timestamp())
    retire_responses(db,base,now)
    # A queued or in-flight file is picked up when NinjaTrader reconnects.
    requests = base / 'requests'
    for path in requests.glob('*.work'):
        if now - path.stat().st_mtime > 900:
            try:
                path.rename(path.with_suffix('.req'))
            except FileNotFoundError:
                pass
    existing = {p.stem.split('-',1)[-1] for p in requests.iterdir() if p.suffix in ('.req','.work')}
    for job, submitted in db.execute("select id,submitted from jobs where status='queued'").fetchall():
        if now-submitted > 1800 and job not in existing:
            db.execute("update jobs set status='expired',detail='no response' where id=?", (job,))
    db.commit()


def publish(db, nt, base):
    report(db,nt,base,write_context(db,base))


def collect(db, nt, base, probe, depth=(), backfill=None):
    ingest(db,nt,base)
    instant = dt.datetime.now(UTC)
    now = int(instant.timestamp())
    last = instant.astimezone(NY).date()
    for days in probe:
        for contract, first, end in contract_windows(last-dt.timedelta(days=days-1),last):
            enqueue(db,base,now,contract,first,end,f'probe-{days:02d}')
    for days in depth:
        anchor = last - dt.timedelta(days=days)
        for contract, first, end in contract_windows(anchor-dt.timedelta(days=3),anchor+dt.timedelta(days=3)):
            enqueue(db,base,now,contract,first,end,f'probe-depth-{days:03d}')
    if backfill:
        enqueue_range(db,base,now,backfill,last,'backfill')
    publish(db,nt,base)


def launch_window(db, day):
    row = db.execute("select value from meta where key='last_shortcut_day'").fetchone()
    if row and dt.date.fromisoformat(row[0]) >= day:
        return None
    previous = row or db.execute("select value from meta where key='last_routine_day'").fetchone()
    # Revisit the previous launch day, since it may have been saved before its close.
    first = dt.date.fromisoformat(previous[0]) if previous else day-dt.timedelta(days=1)
    return min(first,day), day


def launch_daily(db, nt, base, wait_seconds):
    now = dt.datetime.now(UTC)
    day = now.astimezone(NY).date()
    window = launch_window(db,day)
    pending = lambda: db.execute("select count(*) from jobs where status='queued'").fetchone()[0]
    if window is None and not pending():
        return
    ingest(db,nt,base)
    if window is not None:
        first, last = window
        unresolved = db.execute("""select j.contract,j.from_day,j.to_day from jobs j where j.mode='shortcut'
             and j.status in ('error','expired') and not exists (
              select 1 from jobs newer where newer.mode='shortcut' and newer.contract=j.contract
               and newer.from_day<=j.from_day and newer.to_day>=j.to_day
               and newer.submitted>j.submitted and newer.status in ('queued','ok'))""").fetchall()
        for contract, a, b in set(unresolved):
            if dt.date.fromisoformat(a) < first:
                enqueue(db,base,int(now.timestamp()),contract,dt.date.fromisoformat(a),dt.date.fromisoformat(b),'shortcut')
        enqueue_range(db,base,int(now.timestamp()),first,last,'shortcut')
        status = collect_trades(nt_db=nt/'db/NinjaTrader.sqlite')
        if status not in ('ok','unchanged','busy'):
            raise RuntimeError(f'trade journal returned {status}')
        if status != 'busy':
            db.execute("insert or replace into meta values('last_shortcut_day',?)", (str(day),))
            db.commit()
    publish(db,nt,base)
    deadline = time.monotonic()+wait_seconds
    remaining = pending()
    while remaining and time.monotonic() < deadline:
        time.sleep(min(10, max(0, deadline-time.monotonic())))
        import_responses(db,base)
        db.commit()
        current = pending()
        if current < remaining:
            publish(db,nt,base)
        remaining = current


@contextmanager
def process_lock(path):
    with path.open('a+b') as lock:
        lock.seek(0)
        try:
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            yield False
            return
        try:
            yield True
        finally:
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--nt-home',type=Path,default=NT_DB.parent.parent)
    parser.add_argument('--archive',type=Path,default=ARCHIVE)
    parser.add_argument('--probe',nargs='+',type=int,choices=(1,7,30),default=())
    parser.add_argument('--depth',nargs='+',type=int,choices=(60,90,180,205),default=())
    parser.add_argument('--backfill-from',type=dt.date.fromisoformat)
    parser.add_argument('--day',type=dt.date.fromisoformat,help='export an archived trading day')
    parser.add_argument('--launch-daily',action='store_true')
    parser.add_argument('--wait-seconds',type=int,default=1800)
    args = parser.parse_args()
    if args.backfill_from and not dt.date(2026,1,1) <= args.backfill_from <= dt.datetime.now(NY).date():
        parser.error('backfill must start between 2026-01-01 and today')
    for subdir in ('requests','responses'):
        (args.archive / subdir).mkdir(parents=True,exist_ok=True)
    with process_lock(args.archive/'collector.lock') as acquired:
        if acquired:
            with sqlite3.connect(args.archive/'market.sqlite3', timeout=60) as db:
                db.executescript(SCHEMA)
                if args.launch_daily:
                    launch_daily(db,args.nt_home,args.archive,args.wait_seconds)
                else:
                    collect(db,args.nt_home,args.archive,args.probe,args.depth,args.backfill_from)
                if args.day:
                    print(write_day(db,args.archive,args.day))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        ARCHIVE.mkdir(parents=True,exist_ok=True)
        with (ARCHIVE/'launcher-errors.log').open('a',encoding='utf-8') as log:
            log.write(dt.datetime.now(UTC).isoformat()+'\n')
            traceback.print_exc(file=log)
        raise
