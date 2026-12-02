"""Offline checks for the NinjaTrader minute archive."""
import datetime as dt
from pathlib import Path
import sqlite3
import struct
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lab'))
from nt_market_archive import (NY, SCHEMA, UTC, contract_windows, decode, enqueue, expected_minutes, import_responses, launch_window,
                               insert, minute_context)


class ArchiveChecks(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.executescript(SCHEMA)

    def test_cache_timestamp_matches_eastern_close(self):
        close = dt.datetime(2026, 11, 26, 12, 50)
        tick = (close - dt.datetime(1, 1, 1)) // dt.timedelta(microseconds=1) * 10
        header = struct.pack('<iddq', 1, .25, 100., tick)
        minute = bytes((0x21, 0x51, 0, 4, 2, 3, 1))
        rows = list(decode(header + minute, NY))
        expected = dt.datetime(2026, 11, 26, 17, 50, tzinfo=UTC).timestamp()
        self.assertEqual(rows, [(expected, 100., 101., 99.5, 100.25)])
        with self.assertRaises(ValueError):
            list(decode(header + minute[:-1], NY))

    def test_repeated_batches_replace_only_with_stronger_source(self):
        insert(self.db, 'NQ DEC26', [(600,10,12,9,11)], 'cache')
        insert(self.db, 'NQ DEC26', [(600,10,13,9,12)], 'provider')
        insert(self.db, 'NQ DEC26', [(600,10,12,9,11)], 'cache')
        self.assertEqual(self.db.execute('select h from bars').fetchall(), [(13,)])
        self.assertEqual(self.db.execute('select h from bar_revisions').fetchall(), [(12,)])

    def test_m5_requires_five_minutes_and_one_expiry(self):
        rows = [(t,10,12,9,11) for t in range(60,301,60)]
        insert(self.db, 'NQ DEC26', rows[:-1], 'cache')
        self.assertEqual(minute_context(self.db,0), {})
        insert(self.db, 'NQ DEC26', rows[-1:], 'cache')
        self.assertEqual(minute_context(self.db,0)['NQ',300][1:5], (10,12,9,11))
        insert(self.db, 'NQ MAR27', rows, 'cache')
        self.assertEqual(minute_context(self.db,0), {})

    def test_holiday_shortens_expected_minutes(self):
        template = ET.fromstring("""<TradingHours><TimeZone>Central Standard Time</TimeZone>
            <Sessions><Session><BeginDay>Wednesday</BeginDay><BeginTime>1700</BeginTime>
            <EndDay>Thursday</EndDay><EndTime>1600</EndTime><TradingDay>Thursday</TradingDay></Session></Sessions>
            <PartialHolidaysSerializable><PartialHoliday><Date>2026-11-26T00:00:00</Date>
            <IsEarlyEnd>true</IsEarlyEnd><Constraint><EndDay>Thursday</EndDay><EndTime>1200</EndTime>
            </Constraint></PartialHoliday></PartialHolidaysSerializable></TradingHours>""")
        day = dt.date(2026,11,26)
        expected = expected_minutes(template,day,2_000_000_000)
        self.assertEqual(len(expected),1140)
        self.assertEqual(dt.datetime.fromtimestamp(max(expected),NY).hour,13)

    def test_request_queue_and_provider_import(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parents[1]/'lab/.runtime') as temp:
            base = Path(temp)
            for directory in ('requests','responses'):
                (base/directory).mkdir()
            day = dt.date(2026,11,26)
            windows = list(contract_windows(dt.date(2026,12,8),dt.date(2026,12,21)))
            self.assertEqual({c for c,_,_ in windows if c.startswith('NQ ')}, {'NQ DEC26','NQ MAR27'})
            enqueue(self.db,base,1,'NQ DEC26',day,day,'routine')
            enqueue(self.db,base,4000,'NQ DEC26',day,day,'routine')
            job, = self.db.execute('select id from jobs').fetchone()
            self.assertEqual(len(list((base/'requests').glob('*.req'))), 1)
            t = int(dt.datetime(2026,11,26,9,31,tzinfo=NY).timestamp())
            (base/'responses'/f'{job}.tsv').write_text(f'ok\tOneUp Trader\n{t}\t10\t12\t9\t11\n')
            import_responses(self.db,base)
            import_responses(self.db,base)
            self.assertEqual(self.db.execute('select status,returned from jobs').fetchall(), [('ok',1)])
            self.assertEqual(self.db.execute('select source from bars').fetchall(), [('provider',)])

    def test_shortcut_resumes_from_last_date_and_runs_once_per_day(self):
        last = dt.date(2026,11,21)
        now = dt.date(2026,11,26)
        self.db.execute("insert into meta values('last_routine_day',?)",(str(last),))
        self.assertEqual(launch_window(self.db,now),(last,now))
        self.db.execute("insert into meta values('last_shortcut_day',?)",(str(now),))
        self.assertIsNone(launch_window(self.db,now))
        tomorrow = now+dt.timedelta(days=1)
        self.assertEqual(launch_window(self.db,tomorrow),(now,tomorrow))


if __name__ == '__main__':
    unittest.main()
