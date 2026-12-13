"""23.5 reuses screen24's drawing functions. Only data-membership and test instrumentation are adapted.

The 24 source is read, never rewritten. This makes future visual divergence explicit at build/test time instead of
keeping a second hand-edited renderer. No percentages, colours, sizes, names or placement rules are changed here.
"""
import re

FUNCTIONS=('drawClouds','drawZones','zoneMark','drawPoints','drawBand','drawProjRX','drawLink')


def function(source,name):
    m=re.search(r'^  function '+re.escape(name)+r'\([^\n]*\) \{\n.*?^  \}',source,re.M|re.S)
    if not m:raise ValueError('missing visual function '+name)
    return m


def adapt(name,body):
    if name in ('zoneMark','cloudsOf'):
        body=body.replace("F.zcell[ev].get(q.k + '|' + q.b) === i","F._ts ? tsMember(z,q) : F.zcell[ev].get(q.k + '|' + q.b) === i")
    if name=='drawPoints':
        body=body.replace("    for (const ev of ['R', 'X']) {","    V.stars = [];\n    for (const ev of ['R', 'X']) {",1)
        body=body.replace("        const past = q.t + 5 <= sl,","        V.stars.push({ev,zi,x,y,q});\n        const past = q.t + 5 <= sl,")
    if name=='drawProjRX':
        body=body.replace("V.projBars.push({ ev, k, top, bot, x0: x, x1: x + len });","V.projBars.push({ ev, k, top, bot, x0: x, x1: x + len, n, earlier:g, later:n-g });")
    return body


def bind(app,reference):
    for name in FUNCTIONS:
        original=function(reference,name)[0];target=function(app,name)
        app=app[:target.start()]+adapt(name,original)+app[target.end():]
    return app
