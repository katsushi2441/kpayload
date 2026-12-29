#!/usr/bin/env python3
"""困りごとのページの原稿（data/komarigoto/<slug>.json）に、考察ショートの Kurage の動画の番号を写す（2026-12-29）。
spec は kurage/kosatsu/specs/2026-12-29-q-<slug>.json（kosatsu_short.py --register が kurage_job_id を書く）。
写したら build-agent.ts・build-komarigoto.ts で作り直す。"""
import json
from pathlib import Path
SRC = Path(__file__).resolve().parent.parent / "data" / "komarigoto"
SPECS = Path("/home/kojima/work/kurage/kosatsu/specs")
n = 0
for f in sorted(SRC.glob("*.json")):
    k = json.loads(f.read_text())
    sp = SPECS / f"2026-12-29-q-{f.stem}.json"
    jid = json.loads(sp.read_text()).get("kurage_job_id") if sp.exists() else None
    if jid and k.get("short") != jid:
        k["short"] = jid; f.write_text(json.dumps(k, ensure_ascii=False, indent=2) + "\n"); n += 1
    print(f.stem, k.get("short", "-"))
print("updated", n)
