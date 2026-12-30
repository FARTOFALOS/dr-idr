"""Build the separate working view 23.5 to lab/dist/23-5. Keeps the source and build of screen 24 separate.
The main map is the final R / X of every session in one table time x SD (matrix235.js: the reset of 27.10,
meaning/22-time-price-constellation-reset.md); the local layer «Съёмы лоу» is sweeps235.js (operator 2026-10-26); since 03.11 the confirmation family is
shown by the semantic core DR-LAB-TP-1.1 (tp235.js, docs/DR-LAB-23-5-TP.md), the table of 30.10 by '#tp=0'; the candidate layer
«Слой от Anthropic» (ant235.js, meaning/28-sloj-ot-anthropic.md, operator 22.11.2026) is a button over it.
See docs/DR-LAB-23-5-MATRIX.md and docs/DR-LAB-23-5-SWEEPS.md before altering the mapping or the appearance.
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(REPO, 'lab', 'dist', '23-5')


def read(name):
    return open(os.path.join(HERE, name), encoding='utf-8').read()


page = read('page.html').replace('/*__PANEL24CSS__*/', read('panel.css') + '\n' + read('drawing235.css'))
app = read('app.js').replace('  /*__INTEGRATION24__*/\n', read('integration.js') + '\n' + read('continuations.js') + '\n' + read('pullbacks.js') + '\n' + read('time_sd235.js') + '\n' + read('matrix235.js') + '\n' + read('tp235.js') + '\n' + read('rblock235.js') + '\n' + read('ant235.js') + '\n' + read('anc235.js') + '\n' + read('sweeps235.js') + '\n' + read('usage235.js') + '\n' + read('prof235.js') + '\n' + read('notify235.js') + '\n' + read('hh1235.js') + '\n' + read('clusters235.js') + '\n' + read('sess90235.js') + '\n' + read('riz235.js') + '\n' + read('tvcur235.js')).replace('  /*__PANEL24__*/\n', read('panel.js'))
# DR-LAB-SC-1.1: the page embeds the page registry of the machine contract (estimands, claim forms with their labels,
# fact forms), built by contract/tools/build.py; the page renders only these labels and checks its registry hash
# against the server's envelopes (a contract rebuilt without rebuilding this page is reported, never ignored)
sc11 = open(os.path.join(REPO, 'contract', 'build', 'page_registry.json'), encoding='utf-8').read().strip()
app = app.replace('  /*__DRAWING235__*/', read('volatility235.js') + '\n' + read('voice235.js') + '\n' + read('drawing235.js') + '\n' + read('fresh235.js'))
app = app.replace('/*__SC11__*/null', sc11)
# the usage journal (usage235.js, spec/DR-LAB-23-5-USAGE-TRACKER.md) names the build of the page in every event, so a
# change of the screen can be compared before / after (operator 23.11.2026); its report page is served at /23-5/usage/
import hashlib
build = hashlib.sha1((app + page).encode('utf-8')).hexdigest()[:12]
app = app.replace('/*__BUILD235__*/', build)
assert '/*__PANEL24CSS__*/' not in page and '/*__PANEL24__*/' not in app and '/*__SC11__*/' not in app, 'template changed: update build.py'
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n').write(page)
open(os.path.join(OUT, 'd24.js'), 'w', encoding='utf-8', newline='\n').write(
    '// Built from design/sozvezdiya-23-5/src (app.js + panel.js) by its build.py: edit there.\n' + app)
# an open page compares its own build with this file and opens itself again when it is older (fresh235.js, operator 30.12)
open(os.path.join(OUT, 'build.txt'), 'w', encoding='utf-8', newline='\n').write(build + '\n')
os.makedirs(os.path.join(OUT, 'usage'), exist_ok=True)
open(os.path.join(OUT, 'usage', 'index.html'), 'w', encoding='utf-8', newline='\n').write(read('usage_report.html'))
print('lab/dist/23-5/index.html', round(len(page) / 1e3), 'kB · d24.js', round(len(app) / 1e3), 'kB')
