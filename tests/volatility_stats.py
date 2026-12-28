"""Подсчёт журнала кнопки Volatility (lab/volatility_journal.py): нынешние звонки против порога 90 %. Журналы и минутки придуманные, во временной папке.

    python -B tests/volatility_stats.py
"""
import json, sqlite3, sys, tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / 'lab')]
import hh1
import usage235
import volatility as V
import volatility_journal as J

done = []
def ck(ok, name):
    if not ok: raise SystemExit('НЕ ПРОШЛО: ' + name)
    done.append(name); print('ok  ' + name)

TMP = Path(tempfile.mkdtemp()); V.HOME = TMP / 'volatility'; V.HOME.mkdir(); J.ARCHIVE = TMP / 'market.sqlite3'; USAGE = TMP / 'usage.sqlite3'
STORE = [{}]; hh1._load = lambda inst: (STORE[0], {})
ny = lambda d, h, m, s=0: int(datetime(2026, 11, d, h, m, s, tzinfo=V.NY).timestamp())
utc = lambda t: datetime.fromtimestamp(t, timezone.utc)
V._now = lambda: ny(4, 15, 30)

def write(rows, tail=''): (V.HOME / 'log.jsonl').write_text('\n'.join(json.dumps(dict(r, at=utc(r['at']).isoformat(timespec='seconds'))) for r in rows) + tail, encoding='utf-8')
def call(kind, t, k=1.05, day=10., **kw): return dict(dict(at=t + 61, kind=kind, instrument='NQ', t=t, n=2, size=41., u=12., k=k, day=day, record=True, strong=False, dir=1, gaps=0, late=False), **kw)

ck(J.count(ny(4, 0, 0), ny(5, 0, 0), USAGE)['words'] == ['Журнал порога 90 % ещё не начат.'], 'журнала ещё нет: так и сказано')

# ---------- одна сессия, где всё сосчитано вручную ----------
D = lambda h, m: ny(4, h, m)
rows = [dict(at=D(10, 0), kind='auto', instrument='NQ', day=10., low=.8), call('call', D(10, 20)),               # другая граница журнала: не в счёт
        dict(at=D(11, 0), kind='auto', instrument='NQ', day=10.), call('call', D(11, 20)),                       # ожидание до 28.12: второго порога ещё нет
        dict(at=D(12, 0), kind='auto', instrument='NQ', day=10., low=.9),
        call('call90', D(12, 10), .95), call('call', D(12, 12)),                                                  # раньше на две минуты
        call('call', D(12, 30)), call('call90', D(12, 30)),                                                       # в ту же минуту
        call('call90', D(12, 50), .93, dir=-1),                                                                    # нынешняя промолчала
        call('call', D(13, 10)), call('call90', D(13, 13), .97),                                                  # второй голос о том же ходе: не добавочный
        call('call90', D(13, 30), .91), call('call', D(13, 33)),
        call('call', D(14, 0)),                                                                                    # при 90 % пришёлся на паузу: его бы не было
        dict(at=D(14, 40), kind='deaf', instrument='NQ', since=D(14, 10)), call('call', D(14, 36), late=True, at=D(14, 41)),
        dict(at=D(15, 0), kind='off', instrument='NQ')]
write(rows, tail='\n{"at": "2026-11-04T20:0')                                                                      # последняя строка оборвана выключением
flat = {t: [100., 105., 95., 100.] for t in range(D(10, 0), D(16, 0), 60)}
flat[D(12, 52)] = [100., 300., 95., 100.]                                                                           # пока идёт к экрану: не в счёт
flat[D(12, 55)] = [100., 140., 95., 100.]; flat[D(13, 15)] = [100., 105., 40., 100.]
con = sqlite3.connect(J.ARCHIVE); con.execute('create table bars(contract text, close_utc integer, o real, h real, l real, c real, source text)')
con.executemany('insert into bars values(?,?,?,?,?,?,?)', [('NQ MAR27', t + 60, *x, 'provider') for t, x in flat.items()]
                + [('NQ DEC26', t + 60, 1., 9e3, 0., 1., 'provider') for t in list(flat)[:100]] + [('ES MAR27', t + 60, 1., 9e3, 0., 1., 'provider') for t in flat]); con.commit(); con.close()
con = usage235._connect(USAGE); seen = [('action', D(12, 48), None), ('open_view', D(12, 1), 490_000), ('away', D(13, 26), 600_000), ('hover_view', D(13, 35), 2000), ('visit', D(12, 29), None)]
for i, (kind, t, ms) in enumerate(seen):
    con.execute('insert into events(event_id, schema_version, visit_id, seq, started_at_utc, kind, duration_ms, context, data, build, received_at_utc) values(?,1,?,?,?,?,?,?,?,?,?)', (f'e{i}', 'v', i, utc(t).strftime('%Y-%m-%dT%H:%M:%S.000Z'), kind, ms, '{}', '{}', 't', 'x'))
con.commit(); con.close()

J.WORKDAY = 2; s = J.count(ny(4, 0, 0), ny(5, 0, 0), USAGE); a = s['words'][0]; J.WORKDAY = 13; b = J.count(ny(4, 0, 0), ny(5, 0, 0), USAGE)
ck(s['hours'] == 2.5 and s['since'] == '2026-11-04 12:00', 'ожидание: с нажатия, при котором ведутся оба порога, до выключения; проспанные полчаса вырезаны')
ck((s['now']['n'], s['lower']['n'], s['same'], s['earlier'], s['lead']) == (5, 5, 1, 2, 3), 'звонков 5 и 5: один в ту же минуту, два раньше')
ck([r['at'][11:] for r in s['list']] == ['13:30', '12:50', '12:10'] and [r['own'] for r in s['list']] == [3, None, 2] and s['soon'] == 2, 'добавочные: 12:10 и 13:30 она догнала сама, в 12:50 промолчала; второй голос о том же ходе не в счёт')
ck(s['late'] == 1 and s['now']['day'] == 4 and b['now']['day'] is None, 'звонок о проспанном не в счёт; «на день» считается от полного дня ожидания, раньше это была бы догадка')
ck(a == 'Кнопка ждала 2,5 ч. Звонков 5, при пороге 90 % было бы 5. На 2 часов ожидания это 4 и 4.' and b['words'][0] == 'Кнопка ждала 2,5 ч. Звонков 5, при пороге 90 % было бы 5.', 'словами: ' + b['words'][0])
r = s['list'][1]; ck((r['up'], r['down']) == (200, 60) and r['dir'] == -1, 'сколько рынок прошёл за полчаса вверх и вниз')
ck(J.after(J.minutes(D(12, 0), D(16, 0)), D(12, 50)) == 45, 'после звонка меряются минуты с третьей по двенадцатую: две первые он идёт к экрану')
ck(max(x[1] for x in J.minutes(D(10, 0), D(16, 0)).values()) == 300, 'минутки NQ, и той из двух серий, где их больше')
ck([x['place'] for x in s['list']] == ['here'] * 3 and [s['now'][k] for k in ('here', 'came', 'away')] == [1, 1, 3], 'рука на 23.5: действие, конец долгого просмотра и уход мыши считаются; открытие страницы и время вне её нет')
ck('None' not in ' '.join(s['words']) and s['noise'] is None and 'третьей сессии' in s['words'][-1], 'по одной сессии «ожил» не говорит: ' + s['words'][-1])
STORE[0] = {D(12, 55): [100., 180., 95., 100., 0]}; ck(J.count(ny(4, 0, 0), ny(5, 0, 0), USAGE)['list'][1]['up'] == 200 and J.after(J.minutes(D(12, 0), D(16, 0)), D(12, 50)) == 85, 'последние тридцать часов берутся из тех минуток, что видела кнопка'); STORE[0] = {}
x = J.count(ny(4, 12, 1), ny(4, 12, 3), USAGE); ck(x['hours'] == .03 and x['words'] == ['Кнопка ждала 0,03 ч. Звонков 0, при пороге 90 % было бы 0.'], 'первые минуты ожидания: сказано, сколько ждала, и ничего лишнего')
ck(J.count(ny(4, 12, 40), ny(4, 13, 0), USAGE)['lower']['n'] == 1 and J.count(ny(3, 0, 0), ny(3, 12, 0), USAGE)['words'] == ['За этот период кнопка не ждала.'], 'период отчёта режет и ожидание, и звонки')
ck(J.count(ny(4, 0, 0), ny(5, 0, 0), TMP / 'none.sqlite3')['now']['here'] is None, 'журнала действий нет: столбцы пустые, остальное считается')

# ---------- «ожил» меряется обычной минуткой своего дня ----------
rows, bars = [], []                                                         # три тихих дня, где рынок после звонка пошёл, и громкий, где прошёл в пунктах больше, а для себя обычно
for d, day, wide in ((9, 10., 3), (10, 10., 3), (11, 10., 3), (12, 40., 1)):
    rows += [dict(at=ny(d, 12, 0), kind='auto', low=.9, day=day), call('call', ny(d, 12, 20), day=day), call('call90', ny(d, 12, 20), day=day), call('call90', ny(d, 12, 45), .95, day=day), dict(at=ny(d, 13, 0), kind='off')]
    for k in range(-60, 120): t = ny(d, 12, 0) + 60 * k; x = day * (wide if 23 <= k <= 32 else 1) / 2; bars.append(('NQ DEC26', t + 60, 100., 100. + x, 100. - x, 100., 'provider'))
write(rows); con = sqlite3.connect(J.ARCHIVE); con.execute('delete from bars'); con.executemany('insert into bars values(?,?,?,?,?,?,?)', bars); con.commit(); con.close(); V._now = lambda: ny(13, 12, 0)
s = J.count(ny(9, 0, 0), ny(13, 0, 0), USAGE); ck(s['sessions'] == 4 and s['now']['alive'] == 75 and s['added']['alive'] == 0 and s['now']['after'] == 30, 'громкий день сам по себе «ожил» не даёт: 75 из ста, а не все')
ck(s['noise'] and f"разница меньше {s['noise']} " in s['words'][-1], 'названо, какая разница ещё случайна: ' + s['words'][-1])
write([dict(r, t=r['t'] + 7 * 86400, at=r['at'] + 7 * 86400) if 't' in r else dict(r, at=r['at'] + 7 * 86400) for r in rows]); V._now = lambda: ny(20, 12, 0)
s = J.count(ny(16, 0, 0), ny(20, 0, 0), USAGE); ck(s['now']['n'] == 4 and s['hours'] == 0 and s['unknown'] == 8 and s['now']['day'] is None and s['words'][0].startswith('Минуток за это ожидание'), 'минуток за эти дни ещё нет: так и сказано, а не «не ждала»')

x = usage235.export(utc(ny(16, 0, 0)), utc(ny(20, 0, 0)), USAGE); ck(x['volatility'] == s and json.dumps(x), 'в отчёте об использовании 23.5 тот же подсчёт')
J.count = lambda *a: 1 / 0; x = usage235.export(utc(ny(16, 0, 0)), utc(ny(20, 0, 0)), USAGE); ck(x['volatility'] == dict(error='division by zero') and 'summary' in x, 'сломался подсчёт: отчёт об использовании живёт дальше'); print(len(done), 'проверок')
