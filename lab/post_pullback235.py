"""Where the SAME historical paths visited after a local pullback, through their own block end.

Operator clarification, 2026-10-24: the whole subsequent path, not merely the first renewal or final extreme.
Each witnessed M5/SD cell is retained. Its source is one canonical qualifying bottom of that case; other valid
bottoms are still present in the source proof and used by source-core-specific links. Counts deduplicate cases.
"""
from collections import defaultdict


def observations(proof, scale, uncertainty):
    formed=proof['context']['formed'];by_case=defaultdict(list)
    for q in proof['points']:
        if q['kt']>=scale:by_case[q['case']].append(q)
    points=[];possible={}
    for w in proof['sessions']:
        lows=sorted(by_case[w['id']],key=lambda q:(q['open'],q['v'],q['id']))
        source=lows[0] if lows else None
        known_after=source['open']+5 if source else None
        candidates=uncertainty.get(w['id'],[])
        # Unknown PB coordinates are already conservative 15-minute envelopes. They widen only the upper bound.
        possible_after=max(w['act']+5,formed+15*min(r[0] for r in candidates)+5) if candidates else None
        envelopes=[]
        for i,T in enumerate(proof['grid']):
            t=T-5;b=(t-formed)//15;row=w['bars'][i]
            known=known_after is not None and t>=known_after
            maybe=possible_after is not None and t>=possible_after
            if not known and not maybe:continue
            if row is None:
                envelopes.append((b,b,None,None));continue
            lo,hi=row[2],row[1]
            first,last=(10*lo)//w['w'],(10*hi)//w['w']
            if not known:
                envelopes.append((b,b,first,last));continue
            for k in range(first,last+1):
                low_tick=max(lo,-((-k*w['w'])//10))
                high_tick=min(hi,((k+1)*w['w']-1)//10)
                if low_tick>high_tick:continue
                points.append(dict(id=f"{w['id']}|AFTER|{i}|{k}",case=w['id'],v=low_tick,open=t,k=k,b=b,
                                   source_point=source['id'],episodes=[]))
        if envelopes:possible[w['id']]=list(dict.fromkeys(envelopes))
    return points,possible
