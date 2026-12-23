"""Авто-рейндж для кнопки Volatility: владелец нажал V и ничего не обвёл — где взять рейндж.

Правило (README.md рядом, проверка — check/):
    Рейндж — последние 15 минут, три пятиминутки. Если в последние 5 минут был рывок, на который кнопка сама бы позвала,
    или закрытых минуток меньше десяти, рейнджа ещё нет: ждать и взять последние 15 минут, как только 5 минут подряд пройдут спокойно.
    Взятый рейндж не пересматривается: дальше он сам растёт вправо, как обведённый рукой.

Чистая функция: ни диска, ни сети, ни часов, ни состояния. Правило звонка (volatility.scan) здесь не меняется, только левый край.
Минутки — {открытие минуты, unix, сек: [o, h, l, c]}, как volatility._m1. Незакрытая минутка не читается, даже если уже лежит в словаре.
"""
from datetime import datetime
from zoneinfo import ZoneInfo

WINDOW = 15        # минут: рейндж — три последние пятиминутки
CALM = 5           # минут: после рывка столько спокойных подряд, одна пятиминутка
MIN_N = 10         # закрытых минуток в окне, не меньше: как volatility.MIN_N
TOTAL = 6.0        # рывок — три минутки вместе от стольких обычных: как volatility.TOTAL
FRESH = 150        # секунд: последняя закрытая минутка старше — это не «сейчас» (перерыв, выходные, дыра); как volatility.STALE
NY = ZoneInfo('America/New_York')


def size(m1, t):
    """Размах минутки с разрывом от прошлого закрытия, не меньше тика: то же, что volatility.ranges."""
    _, h, l, _ = m1[t]
    p = m1.get(t - 60)
    return max((max(h, p[3]) - min(l, p[3])) if p else h - l, .25)


def look(m1, t):
    """Сложился ли рейндж на закрытии минутки t. Читает только минутки до t включительно."""
    w = [x for x in range(t - 60 * (WINDOW - 1), t + 1, 60) if x in m1]
    if len(w) < MIN_N: return dict(ready=False, why='мало минуток', n=len(w))
    r = sorted(size(m1, x) for x in w); n = len(r); u = (r[n // 2] + r[(n - 1) // 2]) / 2
    for x in w:
        if x > t - 60 * CALM and sum(size(m1, y) for y in (x, x - 60, x - 120) if y in m1) >= TOTAL * u:
            return dict(ready=False, why='рывок', n=n)
    return dict(ready=True, why='', n=n, a=w[0], b=t, u=u)


def pick(m1, pressed, now=None):
    """Рейндж для нажатия в момент pressed (unix, сек), каким он виден к моменту now (по умолчанию — сразу при нажатии).

    ready=True:  a, b — первая и последняя минутка рейнджа, n — сколько в нём минуток, u — обычная минутка. Кнопке нужны a, b и after = b.
    ready=False: why — 'рывок', 'мало минуток' или 'нет минуток'; кнопка ждёт, спросить снова после следующей закрытой минуты.
    say — то же словами для подсказки.
    Минуты от нажатия до now проходятся по одной, как они закрывались, поэтому ответ не зависит от того, как часто спрашивать и не было ли перезапуска;
    однажды найденный рейндж с ростом now не меняется."""
    now = pressed if now is None else now
    done = sorted(t for t in m1 if t + 60 <= now)
    old = [t for t in done if t + 60 <= pressed]
    todo = (old[-1:] if old and pressed - old[-1] - 60 <= FRESH else []) + done[len(old):]
    out = dict(ready=False, why='нет минуток', n=0)
    for t in todo:
        out = look(m1, t)
        if out['ready']: break
    out['say'] = words(out)
    return out


def words(r):
    """Одна фраза для подсказки кнопки. Часы — Нью-Йорк, как на графике и в volatility._clock."""
    if r['ready']: return f"Рейндж взяла сама: последние {WINDOW} минут, с {datetime.fromtimestamp(r['a'], NY):%H:%M}."
    if r['why'] == 'рывок': return f'Сейчас рывок, рейнджа ещё нет. Жду {CALM} спокойных минут и возьму его сама.'
    return f"Закрытых минуток пока {r['n']}, нужно {MIN_N}. Жду, пока рейндж сложится."
