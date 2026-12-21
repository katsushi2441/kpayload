#!/usr/bin/env python3
"""システム外注の疑問Q&A（/vendor-qa/）の点検。2026-12-22。

  /usr/bin/python3 scripts/check_vendor_qa.py [--live]
    --live なしは exbridge_jp/vendor-qa/ の手元のファイル、--live は本番の URL（サイトマップから）を読む。
点検: HTTP 200（--live）・noindex なし・JSON-LD が JSON として読める・FAQPage の問いと答えが h1 と冒頭の答えに一致・
共有ボタンが見出しの直後・390px 幅で横にはみ出さない（playwright）。結果は outputs/vendor-qa-check.json。
"""
import html, json, pathlib, re, sys, urllib.request

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path("/home/kojima/work/exbridge_jp/vendor-qa")
LIVE = "--live" in sys.argv
urls = re.findall(r"<loc>([^<]+)</loc>", (ROOT / "sitemap.xml").read_text())


def text_of(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


res, bad = [], 0
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 390, "height": 844})
    for u in urls:
        r = {"url": u, "ng": []}
        if LIVE:
            try:
                resp = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=30)
                r["status"] = resp.status
                src = resp.read().decode()
            except Exception as e:  # noqa
                r["status"] = str(e); src = ""; r["ng"].append("取得失敗")
            if r.get("status") != 200:
                r["ng"].append("200でない")
        else:
            rel = u.replace("https://exbridge.jp/vendor-qa/", "") or "index.html"
            src = (ROOT / rel).read_text()
        if re.search(r"noindex", src, re.I):
            r["ng"].append("noindex")
        lds = []
        for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', src, re.S):
            try:
                lds.append(json.loads(m))
            except Exception:
                r["ng"].append("JSON-LD が読めない")
        h1 = text_of(re.search(r"<h1>(.*?)</h1>", src, re.S).group(1))
        lead = text_of(re.search(r'<p class="lead">(.*?)</p>', src, re.S).group(1))
        faq = [x for x in lds if x.get("@type") == "FAQPage"]
        if "/q/" in u:
            if len(faq) != 1:
                r["ng"].append("FAQPage が1つでない")
            else:
                q = faq[0]["mainEntity"][0]
                if q["name"] != h1:
                    r["ng"].append("FAQ の問いが h1 と違う")
                if q["acceptedAnswer"]["text"] != lead:
                    r["ng"].append("FAQ の答えが画面の答えと違う")
        elif faq:
            r["ng"].append("一覧に FAQPage")
        i_h1, i_share, i_hero_end = src.find("<h1>"), src.find('class="vq-share"'), src.find("</section>")
        if not (i_h1 < i_hero_end < i_share) or src.find("vq-sec", i_hero_end) < i_share:
            r["ng"].append("共有ボタンが見出しの直後にない")
        m = re.search(r'class="vq-copy" data-copy="([^"]+)"', src)
        if not m or "\n" not in html.unescape(m.group(1)) or len(html.unescape(m.group(1))) < 40:
            r["ng"].append("コピーの文が URL だけ")
        if LIVE:
            pg.goto(u, wait_until="load")
        else:
            pg.set_content(src, wait_until="domcontentloaded")
        sw = pg.evaluate("document.documentElement.scrollWidth")
        r["scrollWidth390"] = sw
        if sw > 390:
            r["ng"].append(f"390px で横にはみ出す（{sw}px）")
        bad += bool(r["ng"])
        res.append(r)
    b.close()
out = pathlib.Path("/home/kojima/work/kpayload/outputs/vendor-qa-check.json")
out.write_text(json.dumps(res, ensure_ascii=False, indent=1))
print(f"vendor-qa 点検（{'本番' if LIVE else '手元'}）: {len(res)}ページ・問題あり {bad}")
for r in res:
    if r["ng"]:
        print(" ", r["url"], r["ng"])
sys.exit(1 if bad else 0)
