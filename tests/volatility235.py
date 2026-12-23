"""Volatility на сервере: рейндж сам, просьба дать прямоугольник, перезапуск. Без TradingView, голоса и сервера.

    python -B tests/volatility235.py
"""
import json, random, shutil, sys, tempfile
from datetime import datetime, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / 'lab')]
import volatility as V

done = []
def ck(ok, name):
    if not ok: raise SystemExit('НЕ ПРОШЛО: ' + name)
    done.append(name); print('ok  ' + name)

T0 = int(datetime(2026, 11, 4, 9, 0, tzinfo=V.NY).timestamp())            # среда, 09:00 Нью-Йорка
clock = [T0]; V._now = lambda: clock[0]
wall = lambda t: (datetime.fromtimestamp(t, V.NY).replace(tzinfo=None) - datetime(1970, 1, 1)).total_seconds() / 60       # как на странице

def fresh():
    V.HOME = Path(tempfile.mkdtemp()); V._w = None; V._m1.clear(); V._poll.clear(); V._threads[:] = [1]
    while not V._say.empty(): V._say.get()

def said():
    out = []
    while not V._say.empty(): out.append(V._say.get()[1])
    return out

def walk(n, seed, t0=T0 - 15 * 3600, quiet=1.):
    r = random.Random(seed); p = 21000.; rows = []
    for i in range(n):
        vol = quiet * (6 if r.random() < .02 else 1); o = p; path = [o + sum(r.gauss(0, vol) for _ in range(k)) for k in range(1, 9)]
        c = path[-1]; q = lambda v: round(v * 4) / 4; rows.append([t0 + 60 * i, q(o), q(max(path + [o])), q(min(path + [o])), q(c)]); p = q(c) + q(r.gauss(0, .3))
    return rows

def feed(rows, now, forming=True):
    """Что модуль видит в момент now: закрытые минутки за два часа и недорисованная последняя."""
    out = [r for r in rows if now - 7200 <= r[0] and r[0] + 60 <= now]
    cur = next((r for r in rows if r[0] <= now < r[0] + 60), None)
    if cur and forming: out.append([cur[0], cur[1], cur[1] + 90, cur[1] - 90, cur[1]])      # нарочно огромная: звать по ней нельзя
    return dict(minute_bars=out)

def play(rows, now, until, step=5):
    while now <= until:
        clock[0] = now; V.observe('NQ', feed(rows, now))
        if V._w and not V._w['on']: return now
        now += step
    return None


import auto_range as AR
rows=walk(1500,3); i=1200
def at(i,s=1): clock[0]=rows[i][0]+60+s; V.observe('NQ',feed(rows,clock[0]))
def calm(rows,i,n=60):
    for k in range(i-n,i+1): rows[k]=[rows[k][0],21000.,21004.,20996.,21000.]
fresh(); calm(rows,i); at(i); s=V.press(dict(cmd='auto',instrument='NQ'))
ck(s['on'] and s['auto'] and not s['wait'] and s['minutes']==15 and V._w['a']==rows[i-14][0],'спокойно: сразу включена, рейндж — последние 15 минут')
rows[i+4]=[rows[i+4][0],21000.,21030.,20996.,21028.]
for k in (1,2,3): rows[i+k]=[rows[i+k][0],21000.,21004.,20996.,21000.]
t=play(rows,clock[0],rows[i+4][0]+70); ck(t and V._w['call'] and V._w['call']['t']==rows[i+4][0],'рывок после нажатия: позвала на его минуте'); said()
fresh(); rows=walk(1500,3); calm(rows,i); rows[i]=[rows[i][0],21000.,21060.,20996.,21055.]; at(i); s=V.press(dict(cmd='auto',instrument='NQ'))
ck(s['on'] and s['wait'] and 'рывок' in s['say'],'прямо в рывке: включена (зелёная), ждёт спокойных минут: '+s['say'])
for k in range(1,12): rows[i+k]=[rows[i+k][0],21055.,21059.,21051.,21055.]
t=play(rows,clock[0],rows[i+9][0]+62); ck(t is None and V._w['on'] and not V._w['wait'] and not said(),'на то же движение не позвала, рейндж взяла после затишья: '+V.state()['say'])
want=AR.pick(V._m1['NQ'],V._w['pressed_at'],clock[0]); ck((V._w['a'],V._w['b'])==(want['a'],want['b']),'край тот же, что даёт чистая функция')
json.dumps(V.state()); keep=dict(V._w); V._w=None; V.load(); ck(V._w['on'] and V._w['a']==keep['a'],'перезапуск сервера: ждёт дальше')
s=V.press(dict(cmd='off')); ck(not s['on'],'выключил')
fresh(); clock[0]=rows[i][0]+3000; V.observe('NQ',feed(rows[:i],clock[0])); ck('refused' in V.press(dict(cmd='auto',instrument='NQ')),'свечи не идут: отказ словами')
fresh(); o=int(datetime(2026,11,4,18,0,tzinfo=V.NY).timestamp()); before=walk(120,5,o-3600-7200); night=walk(60,6,o); rows=before+night
clock[0]=o+20; V.observe('NQ',feed(rows,clock[0])); s=V.press(dict(cmd='auto',instrument='NQ')); ck(s['on'] and s['wait'] and 'refused' not in s,'первая минута после открытия 18:00: включена, ждёт минут')
for r in night[:20]: r[1:]=[21000.,21004.,20996.,21000.]
play(rows,clock[0],o+16*60); ck(V._w['on'] and not V._w['wait'] and V._w['a']>=o,'рейндж взят только из минут новой сессии: '+str((V._w['a']-o)//60)+'..'+str((V._w['b']-o)//60)); print('голос:',said())
d=V.press(dict(cmd='draw')); ck(d['draw']==clock[0],'квадратик: просьба дать прямоугольник'); print(len(done),'проверок')
