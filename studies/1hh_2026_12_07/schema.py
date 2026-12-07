# Schematic examples of the 1HH rule (operator 07.12.2026). Abstract prices, no market data.
G,R,LV,BLUE,TXT,DIM='#2E9E6A','#D0505A','#E0A030','#4F8FE8','#E6E8EB','#8A9099'
W,H=560,330
def panel(title,sub,hours,m1,level,notes=(),flip=False,final=None,stop=None,mark_bad=(),hour3txt='3-й час: ищем на M1'):
    # prices 0..100, y grows down
    def Y(p): return 40+ (100-p)*2.7
    s=[f'<rect x="0" y="0" width="{W}" height="{H}" rx="10" fill="#15181D" stroke="#2A2F37"/>',
       f'<text x="16" y="26" fill="{TXT}" font-size="16" font-weight="600">{title}</text>',
       f'<text x="16" y="46" fill="{DIM}" font-size="12">{sub}</text>']
    # hour candles
    xs=[40,95,150]
    for i,(o,h,l,c) in enumerate(hours):
        x=xs[i]; col=(G if c>o else R) if o is not None else DIM
        if o is None:
            s.append(f'<rect x="{x-14}" y="{Y(h)}" width="28" height="{Y(l)-Y(h)}" fill="none" stroke="{DIM}" stroke-dasharray="3,3"/>')
        else:
            s.append(f'<line x1="{x}" x2="{x}" y1="{Y(h)}" y2="{Y(l)}" stroke="{col}" stroke-width="2"/>')
            s.append(f'<rect x="{x-14}" y="{Y(max(o,c))}" width="28" height="{max(2,Y(min(o,c))-Y(max(o,c)))}" fill="{col}"/>')
        s.append(f'<text x="{x}" y="{H-14}" fill="{DIM}" font-size="11" text-anchor="middle">час {i+1}</text>')
    if level is not None:
        s.append(f'<line x1="26" x2="{W-14}" y1="{Y(level)}" y2="{Y(level)}" stroke="{LV}" stroke-width="1.5" stroke-dasharray="6,4"/>')
        s.append(f'<text x="{W-16}" y="{Y(level)-5}" fill="{LV}" font-size="11" text-anchor="end">уровень = {"хай" if flip else "лоу"} часа 1</text>')
    # zoom box of hour 3
    if m1:
        s.append(f'<line x1="166" x2="200" y1="{H-40}" y2="{H-40}" stroke="{DIM}"/><text x="205" y="{H-14}" fill="{DIM}" font-size="11">{hour3txt}</text>')
        x0=215
        for j,(o,h,l,c,lab) in enumerate(m1):
            x=x0+j*30; col=G if c>o else R
            bad=j in mark_bad
            s.append(f'<line x1="{x}" x2="{x}" y1="{Y(h)}" y2="{Y(l)}" stroke="{col}" stroke-width="1.5"/>')
            s.append(f'<rect x="{x-7}" y="{Y(max(o,c))}" width="14" height="{max(2,Y(min(o,c))-Y(max(o,c)))}" fill="{col}"/>')
            if lab: s.append(f'<text x="{x}" y="{Y(l if not flip else l)+16 if not flip else Y(l)+16}" fill="{"#FF8A8A" if bad else TXT}" font-size="12" font-weight="600" text-anchor="middle">{lab}</text>')
            if bad: s.append(f'<circle cx="{x}" cy="{(Y(h)+Y(l))/2}" r="13" fill="none" stroke="#FF8A8A" stroke-width="1.2"/>')
        if stop is not None:
            sx,sp=stop
            s.append(f'<line x1="{x0+sx*30-10}" x2="{W-14}" y1="{Y(sp)}" y2="{Y(sp)}" stroke="#C8606A" stroke-width="1.2"/>')
            s.append(f'<text x="{x0+sx*30-12}" y="{Y(sp)+4}" fill="#C8606A" font-size="11" text-anchor="end">стоп: за свингом M1</text>')
        if final:
            j,txt,col=final; x=x0+j*30; o,h,l,c,_=m1[j]
            yy=Y(c)
            s.append(f'<path d="M{x+12},{yy} l14,-6 v12 z" fill="{col}"/><text x="{x+30}" y="{yy+4}" fill="{col}" font-size="13" font-weight="700">{txt}</text>')
    for k,n in enumerate(notes):
        s.append(f'<text x="16" y="{68+ k*0}" fill="{TXT}" font-size="0"></text>')
    return s
def notes_block(lines):
    return [f'<text x="{W*0+16}" y="{0}" />']
P=[]
SH=[(80,86,62,64),(64,70,40,44),(None,66,34,None)]
P.append(dict(title='1 · ШОРТ — сигнал',sub='час 1 и час 2 медвежьи, тело часа 2 закрылось ниже лоу часа 1',hours=SH,level=62,
  m1=[(48,53,46,52,''),(52,66,51,60,'✕'),(60,64,53,55,'A'),(55,56,44,45,'B')],
  final=(3,'ШОРТ',R),stop=(1,66),mark_bad=(1,)))
P.append(dict(title='2 · ЛОНГ — сигнал (зеркало)',sub='час 1 и час 2 бычьи, тело часа 2 закрылось выше хая часа 1',flip=True,
  hours=[(20,38,14,36),(36,60,30,56),(None,66,34,None)],level=38,
  m1=[(52,54,47,48,''),(48,49,34,40,'✕'),(40,47,36,45,'A'),(45,56,44,55,'B')],
  final=(3,'ЛОНГ',G),stop=(1,34),mark_bad=(1,)))
P.append(dict(title='3 · Нет: свеча касания не того цвета',sub='коснулась и закрылась за уровнем, но цвет против сделки (ES 10:07, YM 04:00)',
  hours=SH,level=62,m1=[(50,55,48,54,''),(54,65,53,58,'✕'),(58,59,52,53,''),(53,56,51,55,'')],mark_bad=(1,)))
P.append(dict(title='4 · Нет: вторая свеча не закрылась за первой',sub='A верная, B закрыла тело выше лоу A (NQ 10:02 → 10:03)',
  hours=SH,level=62,m1=[(50,57,49,56,''),(60,64,52,55,'A'),(55,61,54,59,'B ✕'),(59,60,55,56,'')],mark_bad=(2,)))
P.append(dict(title='5 · Нет: третьего часа ещё нет',sub='09:58 — два часа готовы, но M1 до 10:00 не в счёт',
  hours=SH,level=62,hour3txt='M1 до начала часа 3 — не считаем',
  m1=[(50,57,49,56,''),(60,64,53,55,'✕'),(55,56,44,45,'✕')],mark_bad=(1,2)))
P.append(dict(title='6 · Нет уровня: час 2 не закрылся за часом 1',sub='тело часа 2 внутри часа 1 (или цвета разные) — алгоритм не запускается',
  hours=[(80,86,62,64),(64,72,58,67),(None,75,55,None)],level=None,m1=[]))
out=[]
cols=2
for i,p in enumerate(P):
    x=(i%cols)*(W+16); y=(i//cols)*(H+16)
    out.append(f'<g transform="translate({x},{y})">'+''.join(panel(**p))+'</g>')
TW=cols*(W+16)-16; TH=((len(P)+1)//cols)*(H+16)-16
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{TW}" height="{TH+70}" font-family="Segoe UI, Arial">'+\
 f'<rect width="100%" height="100%" fill="#0E1014"/>'+\
 f'<text x="8" y="{TH+30}" fill="{TXT}" font-size="13">A — M1 касается уровня и закрывает тело за ним, цвет свечи = направление сделки. B — следующая M1 закрывает тело за фитилём A.</text>'+\
 f'<text x="8" y="{TH+52}" fill="{DIM}" font-size="13">Вход на закрытии B. Стоп — за предыдущим свингом M1. Часы по Нью-Йорку. Схема, цены условные.</text>'+\
 '<g transform="translate(0,0)">'+''.join(out)+'</g></svg>'
open('1hh-schema.svg','w',encoding='utf-8').write(svg)
