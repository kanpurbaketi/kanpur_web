#!/usr/bin/env python3
"""Name every part of Kanpur after the neighbourhood it covers.

Usage: .venv/bin/python tools/osm/name_parts.py <localities.json>
  localities.json: [{"name": ..., "name_hi": ..., "lat": ..., "lon": ..., "place": "suburb|neighbourhood|village|..."}]
  (OpenStreetMap place nodes: node[place](26.33,80.13,26.60,80.50) from Overpass.)
Each part takes the name of the place nearest its middle (a suburb or a town before a hamlet); where several parts share
one, the nearest keeps the plain name and the others say which side of it they lie (North, South-East...). The ids stay.
Writes the titles into public/data/parts.json and every built public/data/<id>/map.json. The story's own areas keep theirs.
"""
import json
import math
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MANIFEST = os.path.join(ROOT, "public", "data", "parts.json")
KEEP = {"moti_jheel"}
RANK = {"city": 0, "town": 0, "suburb": 0, "quarter": 1, "neighbourhood": 1, "village": 1, "hamlet": 2, "locality": 3}
SIDES = ["North", "North-East", "East", "South-East", "South", "South-West", "West", "North-West"]


def metres(a, b):
    return math.hypot((a[0] - b[0]) * 110540, (a[1] - b[1]) * 99600)


def main():
    places = [p for p in json.load(open(sys.argv[1])) if p.get("name") and p.get("lat") and not p["name"].lower().startswith("kanpur")]
    m = json.load(open(MANIFEST))
    pick = {}
    for part in m["parts"]:
        if part["id"] in KEEP:
            continue
        c = part["center"]
        best = None
        for p in places:
            d = metres(c, (p["lat"], p["lon"]))
            if d > 2600:
                continue
            score = d + 350 * RANK.get(p.get("place", ""), 2)
            if best is None or score < best[0]:
                best = (score, d, p)
        if best:
            pick[part["id"]] = best
    by_name = {}
    for pid, (_, d, p) in pick.items():
        by_name.setdefault(p["name"], []).append((d, pid))
    titles = {}
    for name, lst in by_name.items():
        lst.sort()
        used = set()
        for i, (d, pid) in enumerate(lst):
            part = next(x for x in m["parts"] if x["id"] == pid)
            p = pick[pid][2]
            if i == 0:
                titles[pid] = name
                continue
            ang = math.degrees(math.atan2((part["center"][1] - p["lon"]) * 99600, (part["center"][0] - p["lat"]) * 110540)) % 360
            side = SIDES[int((ang + 22.5) // 45) % 8]
            t = "%s %s" % (name, side)
            n = 2
            while t in used:
                t = "%s %s %d" % (name, side, n)
                n += 1
            used.add(t)
            titles[pid] = t
    changed = 0
    for part in m["parts"]:
        t = titles.get(part["id"])
        if not t or t == part["title"]:
            continue
        part["title"] = t
        changed += 1
        f = os.path.join(ROOT, "public", "data", part["id"], "map.json")
        if os.path.exists(f):
            s = open(f).read()
            i = s.index('"title":"') + 9
            j = s.index('"', i)
            open(f, "w").write(s[:i] + (t + ", Kanpur").replace('"', "'") + s[j:])
    json.dump(m, open(MANIFEST, "w"), indent=0, ensure_ascii=False)
    print("named %d parts (%d without a place near them keep their names)" % (changed, len(m["parts"]) - len(titles) - len(KEEP)))


if __name__ == "__main__":
    main()
