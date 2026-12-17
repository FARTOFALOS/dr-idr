"""Proposed test (audit 13.12): AGENTS.md «PowerShell 5.1 and Cyrillic»: a .ps1 file with Russian (any non-ASCII) text is
saved as UTF-8 with BOM, else Windows PowerShell 5.1 reads it in the ANSI code page and breaks the strings. Static, offline:
reads the tracked .ps1 files (git ls-files), runs none of them.

Asserts: every tracked .ps1 with non-ASCII text starts with the UTF-8 BOM and decodes as UTF-8.
Reports (no failure): the end of lines in the index and the .gitattributes switch of each file — CRLF on the operator's
disk depends on core.autocrlf there, except for files marked -text, which keep their stored ends.

Run: python ps1_bom.py            (repo root from DR_IDR_ROOT, else the parent of this file's folder; needs git)
"""
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
bad, info, ok = [], [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


files = subprocess.run(['git', '-C', str(ROOT), 'ls-files', '--eol', '*.ps1'], capture_output=True, text=True, check=True).stdout.splitlines()
check('the repository has .ps1 files', len(files) > 0)
for row in files:
    meta, name = row.split('\t', 1)
    index_eol, _, attr = meta.split()[:3]
    data = (ROOT / name).read_bytes()
    body = data[3:] if data.startswith(b'\xef\xbb\xbf') else data
    try:
        text = body.decode('utf-8')
    except UnicodeDecodeError as e:
        check(f'{name} decodes as UTF-8', False, e); continue
    if any(ord(ch) > 127 for ch in text):
        check(f'{name}: non-ASCII text → UTF-8 BOM', data.startswith(b'\xef\xbb\xbf'))
    info.append(f'  {name}: index {index_eol}, {attr or "attr/"}, {"BOM" if data.startswith(bytes.fromhex("efbbbf")) else "no BOM"}')

print('ps1_bom: line ends (information):')
print('\n'.join(info))
for x in bad: print(x)
print(f'ps1_bom: ALL GOOD · {ok} checks' if not bad else f'ps1_bom: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
