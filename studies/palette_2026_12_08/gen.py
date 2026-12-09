# -*- coding: utf-8 -*-
import sys; from colorlib import *
def lc(c,bg,a=1.0):
    f=hex2rgb(c)*a+hex2rgb(bg)*(1-a); return abs(float(apca(f,hex2rgb(bg))))
# panel specs: each entity -> (colour, alpha, width, dash, label colour, font px, bold, casing)
E=['RDR DR high','IDR high','STD 0,5','STD 1','Середина','Узел ×2 (0,5 RDR·ADR)','Узел ×3','Белый узел (STD × DR)','Узел пройден','70 % мост','1HH 2H шорт','PDH']
Y=[60,95,140,185,230,140,275,320,365,410,455,500]
P={
 '23.5 сейчас (тёмный)':dict(bg='#08090C',up='#089981',dn='#F23645',e=[
  ('#FFFFFF',.92,1.9,'',None,10.5,0,None),('#E6E9EE',.85,1.2,'6 4',None,10,0,None),('#A7B2C3',.75,1,'',None,10,0,None),('#A7B2C3',.75,1,'',None,10,0,None),
  ('#8B95A5',.8,1,'1 3',None,9,0,None),('#4CBF86',1,2.4,'','#4CBF86',11,1,None),('#7DF0AE',1,3,'','#7DF0AE',11,1,None),('#F4F6FA',1,2.4,'','#C9CED6',11,1,None),
  ('#737A86',1,1,'4 3','#737A86',10,0,None),('#72A9EC',1,2,'','#72A9EC',11,0,None),('#C8606A',1,2,'','#C8606A',10.5,0,None),('#FF4FA0',.95,2,'','#FF4FA0',11,1,None)]),
 'TV BASE сейчас (светлый)':dict(bg='#B8B8B8',up='#388E3C',dn='#536FBD',e=[
  ('#FFFFFF',1,3,'',None,12,0,None),('#E6E9EE',1,1,'6 4',None,12,0,None),('#FFFFFF',1,2,'',None,12,0,None),('#FFFFFF',1,2,'',None,12,0,None),
  ('#2962FF',1,1,'1 3',None,12,0,None),('#1B6B43',1,3,'','#145A37',15,0,None),('#237F50',1,4,'','#0F4D2E',15,0,None),('#F4F6FA',1,2,'','#C9CED6',15,0,None),
  ('#4A4F58',.65,1,'4 3','#4A4F58',12,0,None),('#2F8CFF',1,2,'','#2F8CFF',12,0,None),('#B8545C',1,2,'','#B8545C',11,0,None),('#FF4FA0',1,2,'','#FFFFFF',13,0,'#C2185B')]),
 'TV BASE предложение (светлый)':dict(bg='#B8B8B8',up='#388E3C',dn='#536FBD',e=[
  ('#FFFFFF',1,3,'',None,13,0,None),('#E6E9EE',1,1,'6 4',None,12,0,None),('#FFFFFF',1,2,'',None,12,0,None),('#FFFFFF',1,2,'',None,12,0,None),
  ('#2962FF',1,1,'1 3',None,11,0,None),('#0B4F2D',1,3,'','#0B4F2D',14,1,None),('#083D22',1,4,'','#083D22',15,1,None),('#FFFFFF',1,3,'','#2B3038',14,1,'#2B3038'),
  ('#4A4F58',.65,1,'4 3','#4A4F58',12,0,None),('#1747A6',1,2,'','#1747A6',13,0,None),('#8E2A33',1,2,'','#8E2A33',13,0,None),('#FF4FA0',1,2,'','#FFFFFF',14,1,'#C2185B')]),
 'TV Dark предложение (тёмный = 23.5)':dict(bg='#08090C',up='#089981',dn='#F23645',e=[
  ('#FFFFFF',.92,3,'',None,13,0,None),('#E6E9EE',.85,1,'6 4',None,12,0,None),('#A7B2C3',.75,1,'',None,12,0,None),('#A7B2C3',.75,1,'',None,12,0,None),
  ('#8B95A5',.8,1,'1 3',None,11,0,None),('#4CBF86',1,3,'','#4CBF86',14,1,None),('#7DF0AE',1,4,'','#7DF0AE',15,1,None),('#F4F6FA',1,3,'','#C9CED6',14,1,None),
  ('#737A86',1,1,'4 3','#737A86',12,0,None),('#72A9EC',1,2,'','#72A9EC',13,0,None),('#C8606A',1,2,'','#C8606A',13,0,None),('#FF4FA0',.95,2,'','#FF4FA0',14,1,None)]),
}
NM=['DR','IDR','0,5','1','mid','RDR +0,5 · ADR +0,5','ADR −1 · ODR −2 · RDR −3','ODR −3 · ADR DR low','RDR +0,5','70 % · +1,1','1HH 2H','PDH']
import random; random.seed(7)
bars=[];p=300
for i in range(26):
    o=p;c=o+random.uniform(-38,38);h=max(o,c)+random.uniform(3,18);l=min(o,c)-random.uniform(3,18);bars.append((o,h,l,c));p=c
def svg(name,s):
    W,H=560,540;bg=s['bg'];o=[f'<svg viewBox="0 0 {W} {H}" width="{W}" height="{H}" style="background:{bg}"><text x="10" y="22" font-size="13" font-family="Segoe UI" fill="{"#111" if bg=="#B8B8B8" else "#ddd"}" font-weight="600">{name}</text>']
    for i,(bo,bh,bl,bc) in enumerate(bars):
        x=20+i*11;col=s['up'] if bc>=bo else s['dn']
        o.append(f'<line x1="{x+3}" x2="{x+3}" y1="{bh}" y2="{bl}" stroke="{"#131722" if bg=="#B8B8B8" else col}" stroke-width="1"/><rect x="{x}" y="{min(bo,bc)}" width="7" height="{max(1,abs(bc-bo))}" fill="{col}"/>')
    for k,(c,a,w,d,tc,fs,b,cas) in enumerate(s['e']):
        y=Y[k]+ 0
        if cas and k!=11: o.append(f'<line x1="300" x2="{W-10}" y1="{y}" y2="{y}" stroke="{cas}" stroke-width="{w+2}"/>')
        o.append(f'<line x1="{300 if k>=5 else 200}" x2="{W-10}" y1="{y}" y2="{y}" stroke="{c}" stroke-opacity="{a}" stroke-width="{w}" stroke-dasharray="{d}"/>')
        t=tc or c
        if k==11 and cas: o.append(f'<rect x="{W-60}" y="{y-10}" width="44" height="18" rx="3" fill="{cas}"/>');o.append(f'<text x="{W-55}" y="{y+4}" font-size="{fs}" font-family="Segoe UI" font-weight="700" fill="{t}">{NM[k]}</text>')
        else: o.append(f'<text x="{310 if k>=5 else 210}" y="{y-5}" font-size="{fs}" font-family="Segoe UI" font-weight="{700 if b else 400}" fill="{t}" fill-opacity="{a}">{NM[k]}</text>')
        o.append(f'<text x="{W-8}" y="{y+13}" text-anchor="end" font-size="9" font-family="Consolas" fill="{"#333" if bg=="#B8B8B8" else "#777"}">Lc {lc(c,bg,a):.0f}</text>')
    o.append('</svg>');return ''.join(o)
open(sys.argv[1],'w',encoding='utf-8').write('<div style="display:flex;flex-wrap:wrap;gap:12px">'+''.join(svg(n,s) for n,s in P.items())+'</div>')
