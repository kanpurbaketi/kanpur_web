#!/usr/bin/env python3
"""Make an area's raw data from parts already fetched (no new Overpass / Overture queries).

Usage: python3 tools/osm/merge_raw.py harsh_nagar moti_jheel kidwai_nagar kidwai_nagar_4 kidwai_nagar_5
  -> data/raw/harsh_nagar.osm.json and data/raw/harsh_nagar.overture.json, the parts' elements and buildings
     with duplicates (the same OSM id / Overture id in two parts) kept once. convert.py clips to the area's bbox.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, "data", "raw")


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    area, parts = sys.argv[1], sys.argv[2:]
    els, head = {}, None
    for p in parts:
        d = json.load(open(os.path.join(RAW, p + ".osm.json")))
        head = head or {k: v for k, v in d.items() if k != "elements"}
        for e in d["elements"]:
            k = (e["type"], e["id"])
            # a way cut at a part's edge may come with fewer nodes in one part: keep the fuller copy
            if k not in els or len(e.get("nodes", ())) > len(els[k].get("nodes", ())):
                els[k] = e
    json.dump(dict(head, elements=list(els.values())), open(os.path.join(RAW, area + ".osm.json"), "w"))
    blds, release = {}, None
    for p in parts:
        path = os.path.join(RAW, p + ".overture.json")
        if not os.path.exists(path):
            continue
        d = json.load(open(path))
        release = d.get("release", release)
        for b in d["buildings"]:
            blds[b["id"]] = b
    json.dump({"release": release, "buildings": list(blds.values())}, open(os.path.join(RAW, area + ".overture.json"), "w"))
    print("%s: %d OSM elements, %d Overture buildings from %s" % (area, len(els), len(blds), ", ".join(parts)))


if __name__ == "__main__":
    main()
