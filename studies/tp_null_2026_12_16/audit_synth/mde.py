# Published CIs of studies/tp_null_2026_12_16/README.md (5f689eb): excess [lo; hi] vs coin and nbr.
rows = [("RDR","place_mass",(0.3,-1.0,1.7),(-0.2,-1.6,1.1)),("RDR","place_in_window",(0.5,-1.6,2.6),(1.2,-1.0,3.3)),
        ("RDR","reach70",(1.0,-1.3,3.3),(3.6,1.2,6.0)),("RDR","reach50",(0.1,-2.2,2.6),(1.5,-1.1,4.1)),
        ("ODR","place_mass",(0.8,-0.4,2.1),(0.6,-0.8,1.9)),("ODR","place_in_window",(1.3,-0.9,3.5),(2.0,-0.3,4.2)),
        ("ODR","reach70",(-2.1,-4.4,0.1),(3.3,0.7,5.7)),("ODR","reach50",(-1.1,-3.6,1.5),(3.1,0.3,5.8))]
print(f"{'sess':4} {'metric':16} {'null':4} {'hw':>5} {'SE':>5} {'MDE80':>6} {'rule_d80':>8}  'не видно' possible?")
for s, m, c, n in rows:
    for name, (ex, lo, hi) in (("coin", c), ("nbr", n)):
        hw = (hi - lo) / 2; se = hw / 1.96
        mde = 2.80 * se; d80 = max(2.0, 1.96 * se) + 0.84 * se
        print(f"{s:4} {m:16} {name:4} {hw:5.2f} {se:5.2f} {mde:6.2f} {d80:8.2f}  {'yes, if |ex|<=%.2f' % (2-hw) if hw < 2 else 'no (hw>=2)'}")
