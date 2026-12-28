"""Volatility на сервере: на что зовёт и на что молчит, нажатие, прямоугольник, перезапуск. Свечи придуманные. Без TradingView, голоса и сервера.

    python -B tests/volatility235.py
"""
import json, sys, tempfile, threading, time
from datetime import date, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / 'lab')]
import volatility as V
import hh1
import dr_voice

dr_voice.RUNTIME = Path(tempfile.mkdtemp())      # звонки теста не должны попасть в журнал голоса оператора (lab/.runtime/live)

done = []
def W(): return V._w
def ck(ok, name):
    if not ok: raise SystemExit('НЕ ПРОШЛО: ' + name)
    done.append(name); print('ok  ' + name)

T0 = int(datetime(2026, 11, 4, 12, 0, tzinfo=V.NY).timestamp())           # среда, 12:00 Нью-Йорка
clock = [T0]; V._now = lambda: clock[0]
wall = lambda t: (datetime.fromtimestamp(t, V.NY).replace(tzinfo=None) - datetime(1970, 1, 1)).total_seconds() / 60       # как на странице
DAY = 10.                                                                  # обычная минутка последних пяти дней, пунктов

def five(plan=((7, 1, 144), (6, 1, 144), (5, 1, 144), (2, 1, 144), (1, 1, 144), (0, 3, 90))):
    """Пятиминутки прошлых сессий и начала сегодняшней: (дней назад, во сколько раз шире обычной, сколько свечей). Сегодняшняя втрое шире: в мерку входить не должна."""
    m5 = {}
    for back, wide, n in plan:
        d = datetime(2026, 11, 4, 4, 0, tzinfo=V.NY) - timedelta(days=back); r = DAY * wide * V.M5
        for k in range(n): m5[int((d + timedelta(minutes=5 * k)).timestamp())] = [20000., 20000. + r / 2, 20000. - r / 2, 20000.]
    return m5

STORE = [five()]
hh1._load = lambda inst: ({}, STORE[0])

def fresh(m5=None):
    V.HOME = Path(tempfile.mkdtemp()); V._w = None; V._m1.clear(); V._days.clear(); V._threads[:] = [1]; STORE[0] = five() if m5 is None else m5; said()

def said():
    out = []
    while not V._say.empty(): out.append(V._say.get()[1])
    return out

class Tape:
    """Минутки подряд от T0 − 3 часа; p — последнее закрытие."""
    def __init__(s, t=T0 - 3 * 3600, p=20000.): s.rows, s.t, s.p = [], t, p
    def add(s, o, h, l, c): s.rows.append([s.t, o, h, l, c]); s.t += 60; s.p = c; return s
    def calm(s, n, size):                                                  # n минуток размаха size на месте
        for _ in range(n): s.add(s.p, s.p + size / 2, s.p - size / 2, s.p)
        return s
    def run(s, n, step, wick=1.):                                          # n свечей в одну сторону
        for _ in range(n): a, b = s.p, s.p + step; s.add(a, max(a, b) + wick, min(a, b) - wick, b)
        return s
    def hole(s, n): s.t += 60 * n; return s

def feed(rows, now):
    """Что модуль видит в момент now: закрытые минутки и недорисованная последняя, нарочно огромная: звать по ней нельзя."""
    out = [r for r in rows if r[0] + 60 <= now]; cur = next((r for r in rows if r[0] <= now < r[0] + 60), None)
    return dict(minute_bars=out + ([[cur[0], cur[1], cur[1] + 900, cur[1] - 900, cur[1]]] if cur else []))

def at(tape, t, inst='NQ'): clock[0] = t; V.observe(inst, feed(tape.rows, t))

def rows(*kinds): return [r for r in map(json.loads, (V.HOME / 'log.jsonl').read_text(encoding='utf-8').splitlines()) if not kinds or r['kind'] in kinds]

def play(tape, until, inst='NQ', step=5):
    """До звонка: возвращает номер минутки звонка от нажатия или от прошлого звонка (1 — первая, которая считается) или None."""
    start, was = W()['after'], (W()['call'] or {}).get('t')
    while clock[0] <= until:
        at(tape, clock[0], inst); c = W()['call']
        if c and c['t'] != was: return round((c['t'] - start) / 60)
        clock[0] += step
    return None

def press(tape, **kw):
    at(tape, tape.t + 1, kw.get('instrument', 'NQ')); return V.press(dict(dict(cmd='auto', instrument='NQ'), **kw))


# ---------- мерка ----------
ck(V.ordinary(five(), date(2026, 11, 4)) == DAY, 'обычная минутка последних дней — из пятиминуток пяти прошлых сессий, сегодняшняя не входит')
fresh(); t = Tape().calm(180, 12); s = press(t)
ck(s['on'] and s['auto'] and s['u'] == 12 and not s['warn'] and 'около 43 п. за минуту' in s['say'] and '68 п. за 10' in s['say'], 'нажата: зелёная сразу; словами — на что позовёт: ' + s['say'])

# ---------- на что зовёт ----------
t.calm(7, 12).run(1, 46); n = play(t, t.t + 1)
c = W()['call']; ck(n == 8 and c['n'] == 1 and W()['on'], 'одна очень длинная свеча: позвала на закрытии её минутки и осталась включённой')
ck(said() == ['Volatility, long'] and ' · long · ' in V.state()['call']['text'] and '48 п. за 1 мин' in V.state()['call']['text'] and 'крупнейший за 45 мин' in V.state()['call']['text'], 'голос и слова: ' + V.state()['call']['text'])

fresh(); t = Tape().calm(180, 12); press(t); t.calm(5, 12).run(3, 18); n = play(t, t.t + 1); ck(n == 8 and W()['call']['n'] == 3, 'три широкие свечи подряд: позвала на третьей')

fresh(); t = Tape().calm(180, 12); press(t); t.calm(5, 12).run(9, 8.5); n = play(t, t.t + 1); c = W()['call']
ck(n and 6 <= n - 5 <= 9 and c['n'] >= 6 and max(r[2] - r[3] for r in t.rows[-9:]) < 12, f'девять мелких свечей в одну сторону (так 23.12 прошёл NQ): позвала на {n - 5}-й, ни одна из них не широкая')
said()

fresh(); t = Tape().calm(180, 12); press(t); t.calm(3, 12).run(1, 70); play(t, t.t + 1); ck(W()['call']['strong'] and said() == ['Volatility, long, strong'], 'ход от пяти обычных минуток дня: «strong»')

fresh(); t = Tape().calm(120, 40).calm(35, 11); s = press(t); t.calm(4, 11).run(2, 22)
ck(s['u'] == 11 and play(t, t.t + 1) == 6, 'бурный час прошёл полчаса назад: мерка уже нынешняя, ход пойман')

fresh(); t = Tape().calm(180, 40); s = press(t); t.calm(4, 40).run(3, 20)
ck(s['u'] == 1.5 * DAY and play(t, t.t + 1) == 6 and W()['call']['strong'], 'шумный час ещё идёт: ход от 5,4 обычных минуток дня звонит всегда, каким бы громким ни было соседнее')
said()

# ---------- куда и какой FVG (28.12: «куда? В long или в short? … не просто FVG», а BISI или SIBI) ----------
def m3(*rows): return {T0 + 60 * k: [float(x) for x in r] for k, r in enumerate(rows)}
E = T0 + 120
ck(V.fvg(m3((100, 105, 98, 104), (104, 120, 103, 119), (119, 125, 106, 124)), E) == 1, 'минимум третьей свечи выше максимума первой: BISI')
ck(V.fvg(m3((100, 102, 95, 96), (96, 97, 80, 81), (81, 94, 75, 76)), E) == -1, 'максимум третьей ниже минимума первой: SIBI')
ck(V.fvg(m3((100, 105, 98, 104), (104, 120, 103, 119), (119, 125, 105, 124)), E) == 0, 'тени первой и третьей соприкоснулись: FVG нет')
x = V.side(m3((100, 101, 80, 81), (81, 82, 60, 61), (61, 99, 60, 98)), E, 3); ck(x == dict(dir=0, gaps=0), 'вниз и сразу обратно: ни long, ни short')

fresh(); t = Tape().calm(180, 12); press(t); t.calm(4, 12).run(2, -23); play(t, t.t + 1); c = V.state()['call']
ck(c['dir'] == -1 and c['gaps'] == 1 and said() == ['Volatility, short, Sibby'] and c['text'].endswith('SIBI') and ' · short · ' in c['text'], 'ход вниз с SIBI: ' + c['text'])
t.run(1, -18); at(t, t.t + 1); c = V.state()['call']; ck(said() == ['second Sibby'] and c['gaps'] == 2 and c['text'].endswith('SIBI ×2') and c['gap_at'] == clock[0], 'в том же ходе закрылся второй: сказала один раз, ' + c['text'])
at(t, t.t + 3); t.run(1, -18); at(t, t.t + 1); ck(said() == [], 'третий того же хода: молчит')
fresh(); t = Tape().calm(180, 12); press(t); t.calm(4, 12).run(2, -23); play(t, t.t + 1); said(); t.add(t.p, t.p + 30, t.p - 1, t.p + 28).run(3, 9); at(t, t.t + 1); ck(said() == [], 'после хода вниз BISI навстречу к нему не относится')
fresh(); t = Tape().calm(180, 12); press(t); t.calm(4, 12).run(2, -23); play(t, t.t + 1); said(); t.add(t.p, t.p + 30, t.p - 1, t.p + 28).calm(5, 12).run(2, -10); at(t, t.t + 1); ck(V.fvg(V._m1['NQ'], t.t - 60) == -1 and said() == [], 'пять минут прошли: ход окончен, о его FVG больше не говорит')

# ---------- на что молчит ----------
fresh(); t = Tape().calm(180, 5); s = press(t); t.calm(5, 5).run(1, 3).run(2, 2).calm(9, 5)
ck(s['u'] == 5 and play(t, t.t + 1) is None and W()['on'], 'тихий рынок, рябь чуть шире обычной: молчит')
k = W()['peak']['k']; V.press(dict(cmd='off')); last = json.loads((V.HOME / 'log.jsonl').read_text(encoding='utf-8').splitlines()[-1])
ck(last['kind'] == 'off' and .3 < k < 1 and last['peak']['k'] == round(k, 3), f'в журнале остаётся, сколько не хватило до звонка: {k:.2f}')

# ---------- самый большой ход за 45 минут (24.12: тихое утро, прежняя мерка прошлых дней молчала шесть часов) ----------
fresh(); t = Tape().calm(180, 5.5); press(t); t.calm(4, 5.5).run(1, 14).run(1, 7); n = play(t, t.t + 1); c = W()['call']
ck(n == 6 and c['size'] < 3.6 * .9 * DAY and c['record'], 'тихое утро, две свечи на 24 пункта (так 24.12 в 6:00 пошёл NQ): позвала, хотя для прошлых дней ход мал')
fresh(); t = Tape().calm(150, 5.5).run(1, 26).calm(20, 5.5); press(t); t.calm(3, 5.5).run(2, 11); ck(play(t, t.t + 1) is None, 'тот же ход, но 25 минут назад был крупнее: молчит')
t.calm(46, 5.5).run(2, 11); ck(play(t, t.t + 1), 'прошло 45 минут без крупного: такой же ход снова зовёт')
fresh(); t = Tape().calm(150, 12).run(1, 80).calm(20, 12); press(t); t.calm(3, 12).run(1, 48); ck(play(t, t.t + 1) == 4 and not W()['call']['record'], 'ход, большой для этих дней, зовёт и тогда, когда рядом был ещё больший')
fresh(); t = Tape().calm(180, 5.5); s = press(t); t.calm(60, 5.5); at(t, t.t + 1); r3 = V.state()['say']; ck('около 20 п. за минуту' in r3, 'подсказка говорит, какой ход нужен сейчас: ' + r3)

fresh(); t = Tape().calm(180, 12).run(4, 15); s = press(t); t.calm(20, 12)
ck(s['warn'] and play(t, t.t + 1) is None, 'нажата сразу после хода: предупредила, на прошедший ход не зовёт')
t.run(3, 18); ck(play(t, t.t + 1) and W()['call']['n'] <= 3, 'следующий ход пойман')

fresh(); t = Tape().calm(180, 12).run(1, 70); clock[0] = t.t + 2; V.observe('NQ', feed(t.rows[:-1], clock[0])); s = V.press(dict(cmd='auto', instrument='NQ')); t.calm(6, 12)
ck(s['on'] and play(t, t.t + 1) is None, 'свеча закрылась до нажатия, а пришла после него: единственный звонок на неё не тратится')

fresh(); t = Tape().calm(180, 12); press(t); t.calm(3, 12).run(2, 14).hole(6); t.p += 14; t.run(2, 14); ck(play(t, t.t + 1) is None, 'дыра в минутках: куски хода по разные стороны не склеены')

# ---------- не выключается сама (24.12: «пока я ее вручную не отключу … говорит каждый следующий») ----------
fresh(); t = Tape().calm(180, 12); press(t); t.calm(2, 12).run(1, 46); a = play(t, t.t + 1); keep = W()['id']; t.run(4, 25); b = play(t, t.t + 1)
ck(a == 3 and b is None and said() == ['Volatility, long', 'Bissy', 'second Bissy'], 'ход продолжается ещё четыре минуты: второй раз о нём не зовёт, называет только первый и второй BISI')
t.calm(6, 12).run(1, 130); n = play(t, t.t + 1); ck(n and W()['on'] and W()['id'] == keep and said() == ['Volatility, long, strong'], 'следующий ход: позвала снова, без нового нажатия')
t.calm(50, 12).run(1, 60); ck(play(t, t.t + 1) and [x for x in said() if x != 'Bissy'] == ['Volatility, long, strong'], 'и третий')
V.press(dict(cmd='off')); t.calm(50, 12).run(1, 60); at(t, t.t + 1); ck(not V.state()['on'] and said() == [], 'выключил сам: молчит')
kinds = [r['kind'] for r in rows('auto', 'call', 'off')]; ck(kinds == ['auto', 'call', 'call', 'call', 'off'], 'в журнале каждый звонок: ' + ', '.join(kinds))

e = int(datetime(2026, 11, 4, 17, 0, tzinfo=V.NY).timestamp()); fresh(); t = Tape(e - 3 * 3600).calm(180, 12); clock[0] = e - 60; at(t, clock[0]); V.press(dict(cmd='auto'))
for clock[0] in range(e, e + 3600, 60): V.tick()
ck(W()['on'] and said() == [], 'биржа закрылась на час: не выключилась и молчит'); t.hole(60)
for clock[0] in range(e + 3600, e + 3600 + 900, 5): V.tick()
ck(W()['on'] and said() == ['Volatility, no candles'], 'в 18:00 свечей нет (праздник): один раз сказала об этом')
clock[0] = e + 86400 + 1800; V.tick(); clock[0] = e + 86400 + 3600; V.tick(); ck(said() == [], 'через сутки свечей всё нет: не говорит, что они вернулись')
t.hole(1440).calm(15, 12).run(1, 46).calm(1, 12)
for clock[0] in range(clock[0], t.t + 1, 5): V.observe('NQ', feed(t.rows, clock[0])); V.tick()
ck(W()['on'] and said() == ['Volatility, candles are back', 'Volatility, long', 'Bissy'], 'свечи вернулись: сказала, позвала на первый же ход и назвала его BISI минутой позже')

fresh(); t = Tape().calm(180, 12); press(t); t.calm(5, 12).run(1, 46).calm(90, 12); at(t, t.t + 1)
ck(W()['on'] and said() == [], 'ноутбук спал полтора часа: о ходе, который прошёл за это время, не зовёт'); t.run(1, 46); ck(play(t, t.t + 1) == 1 and said() == ['Volatility, long'], 'а на ход после пробуждения зовёт')
fresh(); t = Tape().calm(180, 12); press(t); t.calm(5, 12).run(1, 46).calm(8, 12); at(t, t.t + 1); ck(said()[0].startswith('Volatility was at'), 'свечи опоздали на восемь минут: сказала, когда был ход')
fresh(); t = Tape().calm(180, 12); press(t); V._save(); t.calm(5, 12).run(1, 46).calm(60, 12); V._w = None; V._m1.clear(); clock[0] = t.t + 1; V.load(); at(t, t.t + 1)
ck(W()['on'] and said() == [], 'сервер стоял час: ждёт дальше, о прошедшем не зовёт')
fresh(); t = Tape().calm(29 * 60, 12); press(t); W()['after'] = t.rows[60][0]; z = time.perf_counter(); V._check(); V._quiet(); z = time.perf_counter() - z; ck(z < .15 and W()['on'], f'после суток ожидания один опрос занимает {z * 1000:.0f} мс')

# ---------- подпись у кнопки: сколько не хватило (владелец 28.12: «давай подписью кнопки») ----------
def go(tape):                                                              # минутка за минуткой, как на живом: скачок больше DEAD модуль считает сном
    while clock[0] < tape.t: at(tape, min(clock[0] + 60, tape.t + 1))
    return tape
def one(tape, size): return tape.add(tape.p, tape.p + size - 6, tape.p, tape.p + size - 6)        # ход этого размаха за две минутки: 6 п. даёт низ предыдущей
def rest(tape, n): tape.p = 20014.; return tape.calm(n, 12)                # после хода рынок стоит внутри него и размаха не добавляет
def move(size):                                                            # полчаса спокойного рынка и один такой ход
    fresh(); t = Tape().calm(180, 12); press(t); go(one(t.calm(30, 12), size)); return t, V.state()
t, s = move(41); ck('call' not in s and s['near']['text'] == f"12:30, {round(100 * W()['near']['k'])} %" and 85 < 100 * s['near']['k'] < 100, 'не хватило: названа минутка, как она подписана на графике, и сколько набрано: ' + s['near']['text'])
need = float(s['near']['say'].split('из нужных ')[1].split(' ')[0].replace(',', '.')); low, high = move(need - V.TICK)[1], move(need)[1]
ck('41 п. за 2 мин' in s['near']['say'] and 'call' not in low and high['call']['size'] == need, f'названная высота и есть порог: на {need - V.TICK:g} молчит, на {need:g} зовёт')
ck('near' not in high and 'лиже всего' not in low['say'], 'после звонка промаха нет; слова ответа на нажатие прежние: их печатает и кружок V')
t, s = move(41); go(one(rest(t, 20), 37)); a = V.state()['near']; go(rest(t, 45)); b = V.state()['near']
ck(a['text'].startswith('12:30') and b['text'].startswith('12:51') and b['k'] < a['k'], 'только последний час: ' + a['text'] + ', потом ' + b['text'])
clock[0] += 3800; ck('near' not in V.state(), 'свечей нет больше часа: подписи нет'); V.press(dict(cmd='off')); ck('near' not in V.state(), 'выключена: подписи нет')
fresh(); t = Tape().calm(180, 12); s = press(t); ck(s['on'] and 'near' not in s, 'только что нажата: мерить ещё нечего, «жду»')

# ---------- второй, молчащий порог для журнала (владелец 28.12: «вестись какие-то логи … чтобы … не на мой глаз … посмотреть статистику») ----------
t, s = move(41); q = rows('call90'); ck(len(q) == 1 and q[0]['t'] == t.t - 60 and .9 <= q[0]['k'] < 1 and not rows('call') and said() == [] and 'call' not in s, 'при 90 % позвала бы: записано, а сама молчит и ничего не показывает')
go(t.add(t.p, t.p, t.p - 41, t.p - 41)); ck(V.state()['near']['text'] and len(rows('call90')) == 1 and said() == [], 'та же пауза пять минут: второй раз об одном ходе не пишет')
go(one(rest(t, 50), 60)); a, b = rows('call'), rows('call90'); ck(len(a) == 1 and len(b) == 2 and a[0]['t'] == b[1]['t'] and said() == ['Volatility, long, strong'], 'полный ход: в журнале оба, вслух один')
ck([r['low'] for r in rows('auto')] == [V.LOW] and all(r['late'] is False for r in b), 'нажатие помнит, при каком пороге ведётся второй')
t, s = move(36); ck(not rows('call90'), f"набрано {s['near']['text'].split(', ')[1]}: ниже порога журнала, записи нет")
scan = V._scan                                                             # запись сломалась: звонок уже ушёл
def broken(w, after, level=1.):
    if level != 1: raise RuntimeError('запись')
    return scan(w, after)
fresh(); t = Tape().calm(180, 12); press(t); one(t.calm(5, 12), 60); V._scan = broken
try: at(t, t.t + 1); raise SystemExit('НЕ ПРОШЛО: поломка записи осталась незаметной')
except RuntimeError: pass
finally: V._scan = scan
ck(V.state()['call'] and said() == ['Volatility, long, strong'], 'поломка второй записи не мешает звонку и видна серверу')
fresh(); t = Tape().calm(180, 12); press(t); t.calm(5, 12); at(t, t.t + 1); gone = t.t; t.run(1, 60).calm(90, 12); at(t, t.t + 1); q = rows('deaf')
ck(len(q) == 1 and q[0]['since'] == gone and not rows('call', 'call90'), 'проспала полтора часа: в журнале с какой минуты, и ни один порог не зовёт на прошлое')
at(t, t.t + 1); ck(len(rows('deaf')) == 1, 'и записано это один раз')
fresh(); t = Tape().calm(180, 12); press(t); w = dict(W()); w.pop('low'); w.pop('near', None); V._write(V.HOME / 'state.json', json.dumps(w)); V._w = None; V._m1.clear(); V.load()
ck([r['low'] for r in rows('low')] == [V.LOW] and W()['low']['after'] >= w['after'], 'ожидание, начатое до 28.12: с этой минуты пишутся оба порога')
go(one(t.calm(3, 12), 41)); ck(len(rows('call90')) == 1, 'и второй порог работает')
w = json.loads((V.HOME / 'state.json').read_text(encoding='utf-8')); n = len(rows('low')); V._w = None; V.load(); a = len(rows('low')); w['low']['k'] = .8; V._write(V.HOME / 'state.json', json.dumps(w)); V._w = None; V.load()
ck(a == n and len(rows('low')) == n + 1 and W()['low']['k'] == V.LOW, 'простой перезапуск второй порог не трогает, другая граница начинает его заново')

# ---------- прямоугольник ----------
fresh(); t = Tape().calm(150, 12).calm(16, 40).calm(12, 12); s = press(t); a = W()['now']['u']
box = dict(cmd='on', ta=wall(t.t - 10 * 60), tb=wall(t.t), box='b1'); s = press(t, **box)
ck(s['on'] and not s['auto'] and a > 12 and s['u'] == 12 and s['say'].startswith('Ваш рейндж с '), f'свой рейндж: тряска левее его края в мерку не входит ({a:g} → 12)')
t.calm(2, 12).run(1, 46); ck(play(t, t.t + 1) == 3, 'по своему рейнджу позвала'); s = V.state(); ck(s['on'] and s['auto'] and not s['box'] and not s['say'].startswith('Ваш'), 'после звонка ждёт дальше уже без рейнджа: он был нарисован для этого хода')
fresh(); t = Tape().calm(180, 12); ck('refused' in press(t, cmd='on', ta=wall(t.t - 5 * 60), tb=wall(t.t), box='b2'), 'в прямоугольнике мало свечей: отказ словами')
ck('refused' in press(t, cmd='on', ta=wall(t.t - 90 * 60), tb=wall(t.t - 40 * 60), box='b3'), 'старый рейндж: отказ словами')

# ---------- жизнь на сервере ----------
fresh(); t = Tape().calm(180, 12); press(t); V._save(); t.calm(3, 12).run(1, 46).calm(4, 12); keep = W()['id']; V._w = None; V._m1.clear(); clock[0] = t.t + 1; V.load()
ck(W()['on'] and W()['id'] == keep, 'перезапуск сервера: ждёт дальше'); at(t, t.t + 1)
ck(W()['call'] and W()['call']['late'] and said()[-1].startswith('Volatility was at 12 04'), 'ход прошёл, пока сервер стоял: сказала, когда он был')
fresh(); t = Tape().calm(180, 12); press(t); V._save(); t.calm(2, 12).run(1, 46).calm(12, 12).run(1, 70); V._w = None; V._m1.clear(); clock[0] = t.t + 1; V.load(); at(t, t.t + 1)
ck(W()['call']['t'] == t.t - 60 and not W()['call']['late'] and said() == ['Volatility, long, strong'], 'пока сервер стоял, прошёл один ход, сейчас идёт другой: звонит нынешний, а не старый')
V._w = None; clock[0] += 60; V.load(); ck(said()[0].startswith('Volatility was at'), 'сервер упал между звонком и голосом: после запуска сказала')
V._heard(W()['id']); V._w = None; V.load(); ck(said() == [], 'сказанный звонок после запуска не повторяется')

OLD = dict(id='NQ-1', on=True, instrument='NQ', box='', a=T0 - 900, b=T0 - 60, after=T0 - 60, auto=True, wait=False, pressed_at=clock[0], total=6., call=dict(t=T0, at=T0, k=6.1, u=9., n=20, parts=[2, 2, 2], fvg=0, late=False), why=None, stale=False, again=0)
V._write(V.HOME / 'state.json', json.dumps(OLD)); V._w = None; V.load(); s = V.state(); ck(W()['on'] and W()['a'] is None and 'call' not in s, 'запись прежнего правила (одна на все инструменты) читается')
json.dumps(V.state())

fresh({}); t = Tape().calm(140, 10).calm(60, 3); s = press(t); t.calm(5, 3).run(3, 6).calm(5, 3)
ck(s['u'] == 3 and play(t, t.t + 1) and W()['call']['record'], 'пятиминуток прошлых дней нет: крупнейший за 45 минут ход всё равно пойман')
STORE[0] = five(((2, 1, 144), (1, 1, 144))); clock[0] += 61; ck(V._day('NQ', clock[0]) == DAY and not V._days[next(iter(V._days))][2], 'прошлых дней только два: мерка пока из суток, спросит снова')
STORE[0] = five(); clock[0] += 61; ck(V._day('NQ', clock[0]) == DAY, 'пятиминутки появились: мерка дня уже из них')
fresh({}); t = Tape().calm(40, 4); s = press(t); t.run(2, 9); ck(s['u'] == 4 and play(t, t.t + 1) and not W()['call']['strong'], 'нет и суток минуток: мерка только по последним, «сильно» не говорит')
fresh(); t = Tape().calm(100, 12); at(t, t.t + 3000); ck('refused' in V.press(dict(cmd='auto', instrument='NQ')), 'свечи не идут: отказ словами')

o = int(datetime(2026, 11, 4, 18, 0, tzinfo=V.NY).timestamp())
fresh(); t = Tape(o - 3 * 3600).calm(120, 12); t.hole(60); clock[0] = o + 20; V.observe('NQ', feed(t.rows, clock[0])); s = V.press(dict(cmd='auto', instrument='NQ'))
ck(s['on'] and 'refused' not in s, 'первая минута после открытия 18:00: включена'); t.calm(3, 12).run(1, 46); ck(play(t, t.t + 1), 'новая сессия: ход пойман')
fresh(five(((7, 1, 144), (6, 1, 144), (5, 1, 144), (2, 3, 144), (1, 3, 144), (0, 3, 144)))); clock[0] = o + 600
ck(V._day('NQ', o - 60) == DAY and V._day('NQ', o + 60) == 3 * DAY, 'у каждой минуты мерка своей сессии: в 18:00 сегодняшний день становится прошлым')

fresh(); t = Tape().calm(180, 12); at(t, t.t + 1); at(t, t.t + 1, 'YM'); s = V.press(dict(cmd='auto', instrument='YM')); ck(s['on'] and s['instrument'] == 'NQ' and 'YM' not in V._m1, 'нажата в окне YM: слушает всё равно NQ (решение владельца 24.12)')
d = V.press(dict(cmd='draw')); ck(d['draw'] == clock[0], 'квадратик: просьба дать прямоугольник')
V._save(); w = dict(W()); V._write(V.HOME / 'state.json', json.dumps(dict(NQ=w, YM=dict(w, id='YM-1', instrument='YM')))); V._w = None; V.load(); ck(W()['id'] == w['id'], 'запись, где ожиданий было три: осталось NQ')
V._write(V.HOME / 'state.json', json.dumps(dict(w, id='YM-1', instrument='YM'))); V._w = None; V.load(); ck(W() is None and not V.state()['on'], 'прежнее ожидание по YM не продолжается')

import io, struct, wave
w = wave.open(io.BytesIO(V.chime())); x = struct.unpack(f'<{w.getnframes()}h', w.readframes(w.getnframes())); ck(1.5 < len(x) / w.getframerate() < 2 and .8 * 32767 < max(map(abs, x)) < 32767 and abs(x[0]) < 50 and abs(x[-1]) < 50, 'сигнал: меньше двух секунд, громкий, без перегруза и щелчков по краям')
heard = []                                                                 # сам голос, без звука: подставные колонка и сигнал
class Host:
    def say(s, args): heard.append(args[args.index('-Say') + 1])
sys.modules['dr_voice'] = SimpleNamespace(_Host=Host, _journal=lambda *a: None); bells = []; V._beep = lambda: bells.append(1); V.time = SimpleNamespace(sleep=lambda s: None, time=time.time)
fresh(); t = Tape().calm(180, 12); press(t); t.run(1, 46); play(t, t.t + 1); threading.Thread(target=V._say_loop, daemon=True).start(); end = time.time() + 5
while not heard and time.time() < end: time.sleep(.02)
time.sleep(.5)                                                            # second and third would have come by now
ck(heard == ['Volatility, long'] and bells == [1] and json.loads((V.HOME / 'state.json').read_text(encoding='utf-8'))['call']['said'], 'голос: один сигнал и одно слово, и записано, что он прозвучал'); print(len(done), 'проверок')
