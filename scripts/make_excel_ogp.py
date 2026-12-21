#!/usr/bin/env python3
"""業務のエクセル表（exbridge.jp/excel/）の OGP 画像 1200x630。2026-12-22 作成（make_vendor_qa_ogp.py と同じ作り）。

  /usr/bin/python3 scripts/make_excel_ogp.py [--force]
    → /home/kojima/work/exbridge_jp/images/excel/<name>.png

中身は build-excel.ts が書き出す outputs/excel-ogp-specs.json（一覧と問いごと）。中身が同じ画像は描き直さない。
見出しは検索キーワード（例「請求書 テンプレート エクセル」）を一番大きく描く。変わる数（業務の数・件数）は描かない。
左下に @xb_bittensor、右下に Kurage のマスコット（変形させない・contain）。
"""
import base64, hashlib, html, json, pathlib, sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPECS = ROOT / "outputs" / "excel-ogp-specs.json"
DONE = ROOT / "outputs" / "excel-ogp-done.json"
OUT = pathlib.Path("/home/kojima/work/exbridge_jp/images/excel")


def data_uri(path: str, mime: str) -> str:
    return f"data:{mime};base64," + base64.b64encode(pathlib.Path(path).read_bytes()).decode()


MASCOT = data_uri("/home/kojima/work/kurage_web/images/kurage-mascot-cutout.png", "image/png")
AVATAR = data_uri("/home/kojima/work/kmeigen/data/xb_bittensor_avatar.jpg", "image/jpeg")

CSS = """*{box-sizing:border-box;margin:0;padding:0}
body{width:1200px;height:630px;font-family:"Noto Sans CJK JP",sans-serif;background:#f3f8fb;color:#12202f;position:relative;overflow:hidden}
.grid{position:absolute;inset:0;background-image:linear-gradient(#e2edf3 1px,transparent 1px),linear-gradient(90deg,#e2edf3 1px,transparent 1px);background-size:40px 40px}
.band{position:absolute;left:0;top:0;bottom:0;width:14px;background:linear-gradient(180deg,#1d7a45,#0a9a8f)}
.brand{position:absolute;left:70px;top:40px;font-size:26px;font-weight:900;color:#0a7f78}
.badge{position:absolute;right:52px;top:36px;font-size:22px;font-weight:900;color:#fff;background:#12202f;border-radius:999px;padding:6px 20px}
.h{position:absolute;left:70px;top:108px;width:860px;height:290px;display:flex;align-items:center;font-weight:900;line-height:1.3;overflow-wrap:anywhere}
.h span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.chips{position:absolute;left:70px;top:420px;display:flex;gap:12px;flex-wrap:wrap;width:840px}
.chips span{background:#fff;border:2px solid #bfe4de;border-radius:999px;padding:6px 18px;font-size:24px;font-weight:800;color:#0a5f58}
.me{position:absolute;left:70px;bottom:30px;display:flex;align-items:center;gap:14px}
.me img{width:64px;height:64px;border-radius:50%;object-fit:cover;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.15)}
.me b{display:block;font-size:24px}.me span{display:block;font-size:18px;color:#5b6b70;font-weight:700}
.h .w{white-space:nowrap}
.m{position:absolute;right:50px;bottom:36px;width:240px;height:auto;object-fit:contain}"""


def page(s: dict) -> str:
    t = s["title"]
    n = len(t)
    fs = 96 if n <= 9 else 84 if n <= 12 else 76 if n <= 16 else 64 if n <= 22 else 54
    words = " ".join('<b class="w">' + html.escape(w) + "</b>" for w in t.split())  # 「エ/クセル」のように語の途中で折り返さない
    chips = "".join(f"<span>{html.escape(c)}</span>" for c in s["chips"] if c)
    return (f'<!doctype html><html lang="ja"><head><meta charset="utf-8"><style>{CSS}</style></head><body><div class="grid"></div><div class="band"></div>'
            f'<div class="brand">業務のエクセル表（テンプレートと作り方）</div><div class="badge">{html.escape(s["badge"])}</div>'
            f'<div class="h" style="font-size:{fs}px"><span>{words}</span></div>'
            f'<div class="chips">{chips}</div>'
            f'<div class="me"><img src="{AVATAR}"><div><b>@xb_bittensor</b><span>exbridge.jp/excel</span></div></div>'
            f'<img class="m" src="{MASCOT}"></body></html>')


def main() -> int:
    specs = json.loads(SPECS.read_text())
    done = json.loads(DONE.read_text()) if DONE.exists() and "--force" not in sys.argv else {}
    OUT.mkdir(parents=True, exist_ok=True)
    todo = []
    for s in specs:
        key = hashlib.sha1((json.dumps(s, ensure_ascii=False, sort_keys=True) + CSS).encode()).hexdigest()
        if done.get(s["name"]) != key or not (OUT / f"{s['name']}.png").exists():
            todo.append((s, key))
    if todo:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(viewport={"width": 1200, "height": 630})
            for s, key in todo:
                pg.set_content(page(s), wait_until="load")
                pg.screenshot(path=str(OUT / f"{s['name']}.png"))
                done[s["name"]] = key
            b.close()
    DONE.write_text(json.dumps(done, ensure_ascii=False, indent=1))
    print(f"excel OGP: {len(todo)}枚を描いた（全{len(specs)}枚）→ {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
