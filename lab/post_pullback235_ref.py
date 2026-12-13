"""Independent direct-path reference for the whole post-pullback visit field. No production imports."""
from collections import defaultdict


def prepare(p,scale,unc):
    candidates=defaultdict(list)
    for q in p['points']:
        if q['kt']>=scale:candidates[q['case']].append(q)
    sources={cid:min(qs,key=lambda q:(q['open'],q['v'],q['id'])) for cid,qs in candidates.items()}
    earliest={cid:min(item[-1] for item in cells.items) for cid,cells in unc.items() if cells.items}
    return sources,earliest


def points(p,scale):
    sources,_=prepare(p,scale,{})
    out=[];formed=p['context']['formed']
    for w in p['sessions']:
        source=sources.get(w['id'])
        if source is None:continue
        for i,(close,bar) in enumerate(zip(p['grid'],w['bars'])):
            if bar is None or close<=source['open']+5:continue
            # Intersect a discrete exchange-price band with this observed M5 range.
            for k in range((10*bar[2])//w['w'],(10*bar[1])//w['w']+1):
                lo=max(bar[2],-((-k*w['w'])//10));hi=min(bar[1],((k+1)*w['w']-1)//10)
                if lo<=hi:out.append(dict(id=f"{w['id']}|AFTER|{i}|{k}",case=w['id'],v=lo,open=close-5,
                    k=k,b=(close-5-formed)//15,source_point=source['id'],episodes=[]))
    return out


def possible(w,p,prepared,box):
    lo,hi,start,end=box;source,early=prepared;formed=p['context']['formed']
    low_tick=-((-lo*w['w'])//10) if lo is not None else None
    high_tick=(hi*w['w']-1)//10 if hi is not None else None
    if low_tick is not None and high_tick is not None and low_tick>high_tick:return False
    known_close=source[w['id']]['open']+5 if w['id'] in source else None
    maybe_close=max(w['act']+5,formed+15*early[w['id']]+5) if w['id'] in early else None
    for close,bar in zip(p['grid'],w['bars']):
        b=(close-5-formed)//15
        if (start is not None and b<start) or (end is not None and b>=end):continue
        established=known_close is not None and close>known_close
        unresolved=maybe_close is not None and close>maybe_close
        if bar is None and (established or unresolved):return True
        if not established and unresolved and bar is not None:
            if (low_tick is None or bar[1]>=low_tick) and (high_tick is None or bar[2]<=high_tick):return True
    return False
