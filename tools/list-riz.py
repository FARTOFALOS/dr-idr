"""One read of the strong RIZ (yellow and white) on the operator's TradingView, printed as a list (operator 19.12.2026: he wants to see
where the yellow RIZ are now — instrument, timeframe, candle time, price — to check that they are the valid ones).

Started by tools/list-riz.cmd next to riz235.py and tv_riz.mjs of the PR branch. Reads TradingView once, only reads
(lab/tv_riz.mjs: no chart, layout or script is switched or changed), prints riz235.listing and exits. It starts no
server and writes nothing.
"""
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import riz235  # noqa: E402  (the copy from the PR, next to this file)

if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass
    riz235._refresh()
    st = riz235._state
    print('Жёлтые и белые RIZ на TradingView, прочитано %s по Киеву (только чтение)' % (
        riz235.kyiv_time(st.get('read_at')).replace(' Киев', '') if st.get('read_at') else '?'))
    if not st.get('ok'):
        print('TradingView не прочитан: %s' % st.get('error'))
        print('Нужен TradingView Desktop, запущенный ярлыком «DR Lab 23.5» (порт 9222).')
    else:
        for line in riz235.listing(st.get('panes') or []):
            print(line)
        print()
        print('Цены сверху вниз. «Цифры» — таймфрейм самого риза, как на TradingView: 20 — двадцать минут, D — день.')
        print('«На графиках TV» — на каких твоих графиках он виден. Время — первая свеча бокса.')
        print('Жёлтый — риз от 4х, белый — 3х. Синие (2х) в список и на 23.5 не попадают.')
    sys.stdout.flush()
    time.sleep(0.1)
