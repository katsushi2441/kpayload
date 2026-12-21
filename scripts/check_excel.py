#!/usr/bin/env python3
"""業務のエクセル表（/excel/）の点検。2026-12-22（check_vendor_qa.py と同じ作り）。

  /usr/bin/python3 scripts/check_excel.py [--live]
    --live なしは exbridge_jp/excel/ の手元のファイル、--live は本番の URL（サイトマップから）を読む。
点検:
  - HTTP 200（--live）・noindex なし・JSON-LD が JSON として読める
  - 業務のページ: FAQPage の問いと答えが画面の「よくある質問」と一致・ダウンロードの xlsx がある（--live は 200 と中身が xlsx）
    ・表の画像がある・Kurage App Store のリンク先が catalog.json にあり販売中（available）
  - 共有ボタンが見出しの直後・コピーの文が URL だけでない
  - 360px 幅で横にはみ出さない（playwright）
  - 自社の別ページへのリンク（exbridge.jp の .html・contact.php）が 200（--live）
  - 本文に「無料」が無い（共通のヘッダー・フッター・相談ボタンを除いた本文で数える）
結果は outputs/excel-check-pages.json。
"""
import html
import json
import pathlib
import re
import sys
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path("/home/kojima/work/exbridge_jp/excel")
LIVE = "--live" in sys.argv
UA = {"User-Agent": "Mozilla/5.0 (excel-check)"}
urls = re.findall(r"<loc>([^<]+)</loc>", (ROOT / "sitemap.xml").read_text())


def get(u, n=None):
    resp = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30)
    return resp.status, resp.headers.get("Content-Type", ""), resp.read(n) if n else resp.read()


def text_of(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


catalog = {p["id"]: p for p in json.loads(get("https://kappstore.exbridge.jp/catalog.json")[2])["products"]}
link_ok = {}
res, bad = [], 0
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 360, "height": 800})
    for u in urls:
        r = {"url": u, "ng": []}
        rel = u.replace("https://exbridge.jp/excel/", "") or "index.html"
        if LIVE:
            try:
                st, _ct, raw = get(u)
                r["status"] = st
                src = raw.decode()
            except Exception as e:  # noqa
                r["status"] = str(e); src = ""; r["ng"].append("取得失敗")
            if r.get("status") != 200:
                r["ng"].append("200でない")
        else:
            src = (ROOT / rel).read_text()
        if re.search(r"noindex", src, re.I):
            r["ng"].append("noindex")
        lds = []
        for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', src, re.S):
            try:
                lds.append(json.loads(m))
            except Exception:
                r["ng"].append("JSON-LD が読めない")
        faq = [x for x in lds if x.get("@type") == "FAQPage"]
        main = src[src.find('<section class="hero">'):src.find('<img src="https://exbridge.jp/simpletrack.php?t=img')]
        if "無料" in main:
            r["ng"].append("本文に「無料」")
        if rel != "index.html":
            slug = rel[:-5]
            shown = [(text_of(q), text_of(a)) for q, a in re.findall(r"<details open><summary>(.*?)</summary><p>(.*?)</p></details>", src, re.S)]
            if len(faq) != 1:
                r["ng"].append("FAQPage が1つでない")
            else:
                ld = [(q["name"], q["acceptedAnswer"]["text"]) for q in faq[0]["mainEntity"]]
                if ld != shown:
                    r["ng"].append("FAQPage と画面の質問・答えが違う")
            if f'href="https://exbridge.jp/excel/files/{slug}.xlsx"' not in src:
                r["ng"].append("ダウンロードのリンクが無い")
            if LIVE:
                try:
                    st, ct, head = get(f"https://exbridge.jp/excel/files/{slug}.xlsx", 4)
                    r["xlsx"] = [st, ct]
                    if st != 200 or head[:2] != b"PK":
                        r["ng"].append("xlsx が 200 でないか中身が xlsx でない")
                    st, ct, _ = get(f"https://exbridge.jp/excel/img/{slug}.png", 8)
                    if st != 200 or "image" not in ct:
                        r["ng"].append("表の画像が取れない")
                except Exception as e:  # noqa
                    r["ng"].append(f"xlsx/画像の取得失敗 {e}")
            else:
                if not (ROOT / "files" / f"{slug}.xlsx").exists():
                    r["ng"].append("xlsx が無い")
                if not (ROOT / "img" / f"{slug}.png").exists():
                    r["ng"].append("表の画像が無い")
            for kid in sorted(set(re.findall(r"kappstore\.exbridge\.jp/app\.php\?id=([0-9a-f]{16})", src))):
                c = catalog.get(kid)
                if not c or c.get("status") != "available":
                    r["ng"].append(f"App Store に無いか販売中でない: {kid}")
        elif faq:
            r["ng"].append("一覧に FAQPage")
        i_h1, i_share, i_hero_end = src.find("<h1>"), src.find('class="xl-share"'), src.find("</section>")
        if not (i_h1 < i_hero_end < i_share) or src.find("xl-sec", i_hero_end) < i_share:
            r["ng"].append("共有ボタンが見出しの直後にない")
        m = re.search(r'class="xl-copy" data-copy="([^"]+)"', src)
        if not m or "\n" not in html.unescape(m.group(1)) or len(html.unescape(m.group(1))) < 40:
            r["ng"].append("コピーの文が URL だけ")
        if LIVE:
            for lu in sorted(set(re.findall(r'href="(https://exbridge\.jp/[^"#]+?\.(?:html|php)[^"#]*)', main))):
                if lu not in link_ok:
                    try:
                        link_ok[lu] = get(lu, 1)[0]
                    except Exception as e:  # noqa
                        link_ok[lu] = str(e)
                if link_ok[lu] != 200:
                    r["ng"].append(f"リンク先が 200 でない: {lu} {link_ok[lu]}")
            pg.goto(u, wait_until="load")
        else:
            pg.set_content(src, wait_until="domcontentloaded")
        sw = pg.evaluate("document.documentElement.scrollWidth")
        r["scrollWidth360"] = sw
        if sw > 360:
            r["ng"].append(f"360px で横にはみ出す（{sw}px）")
        bad += bool(r["ng"])
        res.append(r)
    b.close()
out = pathlib.Path("/home/kojima/work/kpayload/outputs/excel-check-pages.json")
out.write_text(json.dumps(res, ensure_ascii=False, indent=1))
print(f"excel 点検（{'本番' if LIVE else '手元'}）: {len(res)}ページ・問題あり {bad}")
for r in res:
    if r["ng"]:
        print(" ", r["url"], r["ng"])
sys.exit(1 if bad else 0)
