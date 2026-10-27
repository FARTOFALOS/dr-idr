"""The 23.5 implementation map must reference the existing FOM and the right typed contract and must say what the page
draws now (27.10: the final R/X zone map, «время × SD» historical, «Съёмы лоу» unformalized). This file checks the map
against the registries; tests/sem235_page.mjs checks it against the page's own passports."""
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
read=lambda name:json.loads((ROOT/name).read_text(encoding='utf-8'))
base=read('contract/build/registry.json')['registry']
proposal=read('integration/candidates/build/registry.json')['registry']
mapping=read('integration/profile235-bindings.json')
accepted={e['id']:e for e in base['estimands']}
proposed={e['id']:e for e in proposal['estimands']}
forms={f['estimand']:f for f in proposal['claim_forms']}
facts={f['id'] for f in proposal['fact_forms']}
outcomes={o['id'] for o in proposal['outcomes']}
catalog=read('integration/reference/trace/catalog/60-facets.yaml')
facets={f['id'] for f in catalog['facet_definitions']}
assert set(mapping['facets'])==facets
assert len(accepted)==53 and len(proposed)==72
assert not any(k.startswith(('EST:PB-','EST:TS-')) for k in accepted)
assert mapping['surface']=='/23-5/'
for carrier in mapping['bindings']:
    assert carrier['status'] in ('active','off_by_default'),carrier['carrier']
    assert set(carrier['outcomes'])<=outcomes,carrier['carrier']
    for metric in carrier['estimands']:
        assert not metric.startswith(('EST:PB-','EST:TS-')),('a superseded 23.5 profile is bound as drawn',carrier['carrier'],metric)
        e=proposed[metric]
        assert e['profile']==carrier['profile'],(carrier['carrier'],metric)
        assert forms[metric]['claim_class']==carrier['claim_class'],(carrier['carrier'],metric)
        assert carrier['denominators'][metric]==e['q4_denominator']
        assert carrier['case_sets'][metric]==e['q4_case_set']
        assert carrier['claim_class'] in ('DescriptiveClaim','ConditionalDescriptiveClaim')
    print('PASS',carrier['status'],carrier['carrier'],carrier['profile'],carrier['claim_class'])
# the main map of 23.5 (operator 26.10): the final R / X zones of screen 24 — never PB_L or the time x SD cores
main={b['estimands'][0]:b for b in mapping['bindings'] if b['carrier'].startswith(('R constellation','X constellation'))}
assert set(main)=={'EST:B-ZONE-R','EST:B-ZONE-X'} and main['EST:B-ZONE-R']['event']=='FINAL_R' and main['EST:B-ZONE-X']['event']=='FINAL_X'
print('PASS the main map is bound to the final R / X zones (FINAL_R, FINAL_X), not to PB_L')
for h in mapping['historical']:
    assert h['status']=='historical' and all(m in proposed for m in h['estimands'])
print('PASS',len(mapping['historical']),'former time x SD carriers kept as historical, not drawn')
assert [u['layer'] for u in mapping['unformalized']]==['sweep']
assert set(mapping['presentation_235']['fact_forms'])<=facts
for binding in mapping['fact_bindings']:
    assert set(binding['facts'])<=facts,binding['carrier']
    assert binding['denominator'] is None
    print('PASS fact / presentation boundary:',binding['carrier'])
covered={i for b in mapping['bindings'] for i in b['estimands']}
assert (covered & set(accepted)) | set(mapping['accepted_inherited']) == set(accepted)
assert not covered & set(mapping['accepted_inherited'])
doc=(ROOT/mapping['source']).read_text(encoding='utf-8')
for facet in facets:assert facet.split(':')[1] in doc
assert (ROOT/'design/sozvezdiya-23-5/src/app.js').is_file()
assert (ROOT/'design/sozvezdiya-24/src/app.js').is_file()
print('ALL GOOD:',len(mapping['bindings']),'statistical carriers,',len(mapping['fact_bindings']),'fact/presentation carriers,',len(facets),'existing facets; accepted 53 unchanged')
