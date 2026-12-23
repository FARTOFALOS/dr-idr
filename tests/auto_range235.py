"""Проверки auto_range.py на искусственных минутках. Без сети, без TradingView, без звука; на диск ничего не пишет.
    python -B tests/auto_range235.py          (или: python -B -m pytest -q -p no:cacheprovider tests/auto_range235.py)
Звонок проверяется настоящей volatility.scan."""
import random
import sys
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / 'lab')]
import auto_range as AR
import volatility as VO

T0 = 1798030800                                   # среда 23.12.2026, 08:00 Нью-Йорка
OPEN = 1797980400                                 # вторник 22.12.2026, 18:00 Нью-Йорка: начало сессии


def tape(sizes, start=T0, price=20000., m1=None):
    """Минутки заданного размаха подряд, вверх-вниз по очереди; None — пропущенная минута."""
    m1 = {} if m1 is None else m1; c = price
    for i, s in enumerate(sizes):
        if s is None: continue
        o, c = c, c + (s if i % 2 else -s)
        m1[start + 60 * i] = [o, max(o, c), min(o, c), c]
    return m1


def after(m1, k=0):
    """Момент через три секунды после закрытия последней минутки (k минут спустя)."""
    return max(m1) + 63 + 60 * k


def quiet(n, u=4.): return [u + (-1., 0., 1., 0.)[i % 4] for i in range(n)]


def test_same_numbers_as_the_button():
    assert (AR.TOTAL, AR.MIN_N, AR.FRESH) == (VO.TOTAL, VO.MIN_N, VO.STALE)
    r = random.Random(1); m1 = {}
    for i in range(400):
        if r.random() < .1: continue
        o = 20000 + r.gauss(0, 30); m1[T0 + 60 * i] = [o, o + r.random() * 9, o - r.random() * 9, o + r.random() - .5]
    assert [(t, AR.size(m1, t)) for t in sorted(m1)] == VO.ranges(m1, min(m1), max(m1))


def test_long_range():
    """Рынок стоит в рейндже давно: рейндж есть сразу, последние 15 минут, и мерка та же, что у кнопки."""
    m1 = tape(quiet(120)); r = AR.pick(m1, after(m1))
    assert r['ready'] and r['b'] == max(m1) and r['a'] == max(m1) - 14 * 60 and r['n'] == 15 and r['u'] == 4
    assert VO.scan(m1, r['a'], r['b'], r['b'])[1]['u'] == r['u']
    assert r['say'] == 'Рейндж взяла сама: последние 15 минут, с 09:45.', r['say']


def test_just_settled():
    """Встал только что: через 2 минуты после движения рейнджа ещё нет, через 10 — есть, и мерка уже его, а не движения."""
    m1 = tape(quiet(40) + [18.] * 6 + [5.] * 2); r = AR.pick(m1, after(m1)); assert not r['ready'] and r['why'] == 'рывок'
    move = quiet(40) + [18.] * 12; m1 = tape(move + [5.] * 10); r = AR.pick(m1, after(m1)); assert r['ready'] and r['b'] == max(m1) and r['u'] == 5
    m1 = tape(move + [5.] * 10 + [5.] * 20 + [12., 14., 13.]); c, _ = VO.scan(m1, r['a'], r['b'], r['b']); assert c and c['t'] >= T0 + 60 * 82


def test_strong_movement_now():
    """Прямо сейчас сильное движение: кнопка включена и ждёт, на это движение не зовёт, рейндж берёт через пять спокойных минут, следующий всплеск зовёт."""
    before, move, calm = quiet(60), [16., 22., 19., 25., 21., 18.], [6., 5., 7., 6., 5., 6.] * 6
    press = T0 + 60 * 63 + 3                                                     # нажал на третьей минутке движения
    full = tape(before + move + calm + [30., 26., 34.]); end = T0 + 60 * 66      # первая спокойная минутка
    thirty = VO.scan(full, press - 3 - 60 * 30, press - 63, press - 63)[0]; assert thirty['t'] < end                 # «последние 30 минут» зовут на это же движение
    for k in range(63, 63 + 45):                                                 # живьём: спрашиваем после каждой закрытой минуты
        now = T0 + 60 * k + 3; r = AR.pick(full, press, now)
        if r['ready']: break
        assert r['why'] == 'рывок' and r['say'].startswith('Сейчас рывок')
    assert r['ready'] and r['b'] == now - 63 and end + 4 * 60 <= r['b'] <= end + 7 * 60, (r['b'] - end) / 60
    assert VO.scan({t: v for t, v in full.items() if t < T0 + 60 * (66 + 36)}, r['a'], r['b'], r['b'])[0] is None    # старое движение не зовёт
    c, _ = VO.scan(full, r['a'], r['b'], r['b']); assert c and c['t'] >= T0 + 60 * 102, 'следующий всплеск зовёт'


def test_first_minutes_after_the_open():
    """Мало минут после открытия: ждать десятой закрытой; рейндж до перерыва не берётся."""
    old = tape(quiet(60), OPEN - 2 * 3600)                                       # 16:00–16:59, дальше перерыв
    r = AR.pick(old, OPEN + 20); assert not r['ready'] and r['why'] == 'нет минуток'
    m1 = tape(quiet(30), OPEN, m1=dict(old)); press = OPEN + 3 * 60 + 5
    for k in range(3, 10):
        r = AR.pick(m1, press, OPEN + 60 * k + 3); assert not r['ready'] and r['why'] == 'мало минуток' and r['n'] == k and str(k) in r['say'], r
    r = AR.pick(m1, press, OPEN + 600 + 3); assert r['ready'] and r['a'] == OPEN and r['n'] == 10


def test_missing_minutes():
    """Пропуски минуток: четыре из пятнадцати не мешают; если осталось меньше десяти — ждать, пока наберётся."""
    s = quiet(60); four = [None if i in (47, 50, 53, 56) else v for i, v in enumerate(s)]; m1 = tape(four); r = AR.pick(m1, after(m1)); assert r['ready'] and r['n'] == 11
    hole = s[:45] + [None] * 7 + s[52:]; m1 = tape(hole + quiet(20)); press = T0 + 60 * 60 + 3
    r = AR.pick(m1, press); assert not r['ready'] and r['why'] == 'мало минуток' and r['n'] == 8
    r = AR.pick(m1, press, after(m1)); assert r['ready'] and r['b'] == T0 + 60 * 61 and r['n'] == 10 and r['a'] == T0 + 60 * 52
    long = tape(quiet(30)); r = AR.pick(long, after(long, 30)); assert not r['ready']       # свечей нет полчаса: то, что было до дыры, не «сейчас»


def test_unfinished_minute_is_not_read():
    m1 = tape(quiet(60)); now = after(m1); r = AR.pick(m1, now); m2 = dict(m1); m2[max(m1) + 60] = [20000., 20400., 19600., 20100.]
    assert AR.pick(m2, now) == r
    m1 = tape(quiet(60) + [20., 24., 22.] + [5.] * 10); q = AR.pick(m1, T0 + 60 * 63 + 3, after(m1)); assert not AR.pick(m1, T0 + 60 * 63 + 3, q['b'] + 59)['ready'] and AR.pick(m1, T0 + 60 * 63 + 3, q['b'] + 60)['ready']


def test_no_future_and_no_change_after():
    """Ответ зависит только от закрытых к этому моменту минут; найденный рейндж больше не меняется, как бы громко ни стало потом."""
    r = random.Random(3); waited = 0
    for case in range(150):
        s = []; u = r.uniform(1, 8)
        while len(s) < 160:
            if r.random() < .05: s += [u * r.uniform(2, 6) for _ in range(r.randint(1, 20))]
            elif r.random() < .05: s += [None] * r.randint(1, 9)
            else: s.append(u * r.lognormvariate(0, .45))
        m1 = tape([v and round(v * 4) / 4 for v in s[:160]]); press = T0 + 60 * r.randint(20, 80) + r.randint(0, 59); found = None
        for k in range(0, 60):
            now = press + 60 * k; q = AR.pick(m1, press, now); assert q == AR.pick({t: v for t, v in m1.items() if t + 60 <= now}, press, now)
            if found: assert q == found
            elif q['ready']: found = q; waited += k > 0; assert q['b'] + 60 <= now
    assert waited > 20


def test_slow_start_is_not_absorbed():
    """Всплеск разгоняется медленно: край не едет за ним, порог в пунктах остаётся от тихого рейнджа, звонок приходит."""
    s = quiet(60) + [5., 5., 6., 6., 7., 8., 9., 10., 11., 12., 13.]; m1 = tape(s); press = T0 + 60 * 60 + 3; r = AR.pick(m1, press); assert AR.pick(m1, press, after(m1)) == r and r['u'] == 4
    c, _ = VO.scan(m1, r['a'], r['b'], r['b']); assert c and c['u'] <= 5


def test_late_minute():
    """Минутка пришла с опозданием: ответ такой же, как если бы она была вовремя."""
    m1 = tape(quiet(40)); press = after(m1) - 8 * 60; less = {t: v for t, v in m1.items() if t not in {max(m1) - 60 * k for k in range(9, 15)}}
    assert AR.pick(less, press, after(m1)) != AR.pick(m1, press, after(m1)); less.update(m1); assert AR.pick(less, press, after(m1)) == AR.pick(m1, press, after(m1))


def test_nothing_and_flat():
    for m1 in ({}, {T0: [1., 1., 1., 1.]}): r = AR.pick(m1, T0 + 63); assert not r['ready'] and r['say']
    m1 = {T0 + 60 * i: [20000.] * 4 for i in range(30)}; r = AR.pick(m1, after(m1)); assert r['ready'] and r['u'] == .25


def test_known_weak_spot():
    """Слабое место, записано в README: ровное движение дольше семи минут занимает больше половины окна и выглядит как громкий рейндж.
    На само движение кнопка не зовёт, но мерка остаётся крупной, пока спокойных минут не наберётся больше, чем громких."""
    m1 = tape(quiet(60) + [20.] * 7); r = AR.pick(m1, after(m1)); assert not r['ready'] and r['why'] == 'рывок'
    m1 = tape(quiet(60) + [20.] * 9); r = AR.pick(m1, after(m1)); assert r['ready'] and r['u'] == 20
    m1 = tape(quiet(60) + [20.] * 16); r = AR.pick(m1, after(m1)); m1 = tape(quiet(60) + [20.] * 16 + [6.] * 10 + [18., 18., 18.])
    assert VO.scan(m1, r['a'], r['b'], r['b'])[0] is None                                                         # встал и через 10 минут снова пошёл: проспала
    q = AR.pick(m1, T0 + 60 * 86 + 3); c, _ = VO.scan(m1, q['a'], q['b'], q['b']); assert q['ready'] and q['u'] == 6 and c['t'] == T0 + 60 * 87      # нажатая заново — позвала


if __name__ == '__main__':
    todo = [(k, v) for k, v in list(globals().items()) if k.startswith('test_')]
    for k, v in todo: v(); print('ok  ', k)
    print(f'все {len(todo)} проверок прошли; volatility.py: {VO.__file__}')
