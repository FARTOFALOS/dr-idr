"""DR-LAB-23.5-SEM-1.0 (operator 2026-10-27): the falsification scenes that are logic, checked on synthetic paths with the
contract's reference definitions (lab/contract.py), so no scene depends on which historical days happen to exist.
F1 an early final R; F2 IMPOSSIBLE together with VISITED, the share untouched; F3 HOLDS after the zone's window with a
past-only clock; F6 a point inside a zone's frame but outside its cell mask is not its member; and the state before the
first M5 after the activation is «not observed yet», never «no period». The SW scenes F7 and F8 are in tests/sweeps235.py;
the page invariants in tests/sem235_page.mjs."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "lab"))
import contract as C  # noqa: E402

ok = 0


def check(cond, name):
    global ok
    if not cond:
        print("FAIL " + name); sys.exit(1)
    ok += 1
    print("PASS " + name)


FORMED, W = 600, 100                      # the box ends at 10:00; IDR width 100 ticks; a directed long frame
grid = [FORMED + 5 * (i + 1) for i in range(60)]           # M5 closes 10:05 … 15:00
LAST_OPEN = grid[-1] - 5


def path_of(bars):
    """bars: {index: (low, high)} in directed ticks; every other M5 sits at (0, 10)."""
    return [list(bars.get(j, (0, 10))) + [0] for j in range(len(grid))]


# F1 — the final R on the first M5 after the activation, then the price rises: a legitimate final R, at that first M5
p = path_of({0: (-30, 5), **{j: (10 * j, 10 * j + 20) for j in range(1, 60)}})
fr = C.ref_final_extreme(p, grid, FORMED, grid[-1], "R")
check(fr["s"] == "known" and fr["v"] == -30 and fr["t"] == grid[0] - 5,
      "F1: an early final R is the deepest point of the whole horizon, its time the first M5 (no pullback episode needed)")

# a zone of final R: cells -0.5…-0.4 in the windows 10:15–10:30 and 10:30–10:45, and -0.4…-0.3 in 10:30–10:45
cells = [(-5, 1), (-5, 2), (-4, 2)]
# F2 — today touched the zone at 10:20 (low -0.45) and later went to -0.8 at 11:00: the final R can no longer end there
today = path_of({3: (-45, 0), 11: (-80, -20)})
cut = grid[12]                                              # the cut after 11:05
seen = [q for j, q in enumerate(today) if FORMED < grid[j] <= cut]
r_seen = min(q[0] for q in seen)
j_min = next(j for j, q in enumerate(today) if FORMED < grid[j] <= cut and q[0] == r_seen)
q = (C.ref_cell(r_seen, W), C.ref_window(grid[j_min], FORMED))
e3 = C.ref_reachability(cells, "R", q, 10 * r_seen, W, cut + 5, FORMED, LAST_OPEN)
visit = C.ref_visit(today, grid, FORMED + 15 * 1, FORMED + 15 * 2, -5, -4, W)
check(e3 == "IMPOSSIBLE" and visit == "yes",
      "F2: «итоговый R здесь уже исключён» and «посещена» hold together: today's final R cannot end there, the price was there")
check(C.ref_reachability(cells, "R", q, 10 * r_seen, W, grid[-1] + 5, FORMED, LAST_OPEN) == "IMPOSSIBLE",
      "F2: IMPOSSIBLE is about today's final event, not a statement that the price cannot come back")

# F3 — today's extreme lies in the zone's cell, the zone's windows have passed, and every family event of the zone was
#      earlier: HOLDS and PAST_ONLY stand side by side
today3 = path_of({4: (-48, 0)})
q3 = (C.ref_cell(-48, W), C.ref_window(grid[4], FORMED))
late_cut = grid[20]
check(tuple(q3) in cells and C.ref_reachability(cells, "R", q3, -480, W, late_cut + 5, FORMED, LAST_OPEN) == "HOLDS",
      "F3: today's extreme in a cell of the zone after its window: «сегодняшний R пока в зоне»")
check(C.ref_history_clock(cells, [FORMED + 20, FORMED + 35], late_cut + 5, FORMED, LAST_OPEN) == "PAST_ONLY",
      "F3: the history clock says the zone's past is behind; neither fact rewrites the other")

# before the first M5 after the activation the horizon exists but is not lived: the zone is still possible, not «no period»
check(C.ref_reachability(cells, "R", None, None, W, FORMED + 5, FORMED, LAST_OPEN) == "POSSIBLE",
      "not observed yet: before the first M5 a zone with open windows is POSSIBLE (the horizon exists, it is not NO_PERIOD)")
check(C.ref_final_extreme(path_of({}), grid, grid[-1], grid[-1], "R")["s"] == "none",
      "no period means no measurable horizon at all (an activation at the block's last M5)")

# F6 — an L-shaped zone: its frame holds a far corner where its mask has no cell; a point there is not its member and,
#      lying outside every zone, is residual
points = []
for b in range(5):
    for n in range(3): points.append((0, b, f"a{b}{n}"))
for k in range(1, 5):
    for n in range(3): points.append((k, 0, f"b{k}{n}"))
points.append((3, 3, "far"))
zm = C.ref_zone_map(points, len(points), 0, 10)
z = zm["zones"][0]
inside_frame = z["price"][0] <= 3 < z["price"][1] and z["time"][0] <= 3 < z["time"][1]
check(len(zm["zones"]) == 1 and inside_frame and (3, 3) not in {tuple(c) for c in z["cells"]} and "far" not in z["members"],
      "F6: inside the zone's frame but outside its cell mask is not a member of the zone")
check("far" in zm["residual"], "F6: outside the masks of all zones it is residual — history outside the zones, not noise")
check(sum(len(x["members"]) for x in zm["zones"]) + len(zm["residual"]) == len(points),
      "the zones and the residual split the known events: zones + residual + unknown + no period = N")
check(C.ref_zone_map(points, len(points), 0, 10) == zm, "the zone map is a function of the family only: today's path is not an input")

print(f"ALL GOOD · {ok} checks")
