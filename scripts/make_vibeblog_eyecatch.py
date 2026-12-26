#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""バイブコーディング的仕事ブログ（/vibeblog/）の記事ごとのトップ画像（1200x630）を作る。

記事の上に出す見出し画像で、そのまま og:image にもする（note の見出し画像と同じ役割）。
これまでは全記事が vibeblog-ogp.png 1枚を共有していて、SNSで共有されると全部同じカードに見えた。

決めごと（feedback_banner_variety）:
  - 題は**省略しない・短くしない**（固有名詞を落とさない）。入りきるまで文字を小さくする
  - 構図と配色は記事の中身（題・タグ・head_keyword）で変える。同じテンプレを並べない
  - 新マスコット（kurage-mascot-cutout.png）を入れる。縦横比は変えない（contain）
  - ライトテーマ
  - **数字の画像（2026-10-16〜）**：記事の冒頭に og_stat（大きく出す数字）と og_stat_label（その数字が何かの一言）、
    任意で og_stat_note（出典など）を書くと、数字が主役の構図「stat」で作る。Xの返信1本あたりの人数が、
    題名だけの画像（vibeblog・中央値1人）より、数字や名前が大きく出るカード（議員カード・中央値6人）でずっと多かったため。
    数字は記事の本文にあるものだけを書く（画像のために作らない）。題名は下の段に省略せず入れる。
  - **図の画像（2026-10-16〜）**：og_figure に記事の図（例 assets/ak-stages.png。vwork/blog からの相対）を書くと、
    図を大きく入れた構図「fig」で作る（og_stat より優先）。図の縦横比は変えない（contain）。題名は下の段に省略せず入れる。
  - **できあがった看板（2026-12-08〜）**：og_image に 1200×630 の画像（vwork/blog からの相対）を書くと、それをそのまま使う（最優先）。
    製品の看板と同じ絵を記事のトップに出すとき用。検索キーワードが一番大きい文字で入っている画像にする。

使い方:
  python3 scripts/make_vibeblog_eyecatch.py            # 無いものだけ作る
  python3 scripts/make_vibeblog_eyecatch.py --force    # 全部作り直す
  python3 scripts/make_vibeblog_eyecatch.py --only <slug>[,<slug>…]
  python3 scripts/make_vibeblog_eyecatch.py --deploy   # 作ったものを exbridge.jp/images/vibeblog/ へ（FTPは1接続）
  python3 scripts/make_vibeblog_eyecatch.py --sync     # サーバーに無いものだけ送る（deploy.sh vibeblog が呼ぶ）

新しい記事の流れ: build-vibeblog.ts が最初にこのスクリプトを呼んで無い画像を作る（画像の有無で
og:image とトップ画像を出し分けるので、ビルドより先に作る必要がある）→ deploy.sh vibeblog が --sync で送る。
出力: /home/kojima/work/exbridge_jp/images/vibeblog/<slug>.png
"""
import argparse, sys, base64, ftplib, glob, hashlib, html, json, os, re, sys

VWORK_BLOG = "/home/kojima/work/vwork/blog"
OUT = "/home/kojima/work/exbridge_jp/images/vibeblog"
REMOTE = "/web/exbridge_jp/images/vibeblog"
# 2026-11-08: 看板の材料が変わっても作り直さず、作り直しても同じ名前の画像は送られなかった（--sync は「サーバーに無いもの」だけ）。
# og_stat を数字からキーワードに直した5本が、手で送るまで古い看板のままだった。材料の指紋と、送った画像の指紋を残して判定する。
KEYS = "/home/kojima/work/kpayload/outputs/vibeblog-eyecatch-keys.json"
SENT = "/home/kojima/work/kpayload/outputs/vibeblog-eyecatch-sent.json"


def input_key(p):
    vals = [p.get(k) for k in ("title", "kw", "stat", "stat_label", "stat_note", "fig", "tags")]
    if p.get("mascot"):   # og_mascot があるときだけ材料に足す（無い記事の指紋は前と同じ）
        vals.append(["mascot", p["mascot"]])
    if p.get("img"):   # og_image があるときだけ材料に足す（無い記事の指紋は前と同じ＝作り直しにならない）
        f = os.path.join(VWORK_BLOG, p["img"])
        vals.append(["img", p["img"], hashlib.sha1(open(f, "rb").read()).hexdigest() if os.path.exists(f) else ""])
    return hashlib.sha1(json.dumps(vals, ensure_ascii=False, default=str).encode()).hexdigest()[:12]


def file_md5(path):
    return hashlib.md5(open(path, "rb").read()).hexdigest()
MASCOT = "data:image/png;base64," + base64.b64encode(
    open("/home/kojima/work/kurage_web/images/kurage-mascot-cutout.png", "rb").read()).decode()
# Kurage AI Mail（貝メール）の記事は、くらげと貝の2人組（frontmatter に og_mascot: kai。2026-12-15 ユーザー指示「貝のキャラクタをOGP画像とかに使って」）
MASCOT_KAI = "data:image/png;base64," + base64.b64encode(
    open("/home/kojima/work/kurage_web/images/kai-mail-characters-cutout.png", "rb").read()).decode()


def mascot_of(p):
    return MASCOT_KAI if p.get("mascot") == "kai" else MASCOT


def widen_mascot(page, p):
    """2人組は横に長いので、枠の幅を1.3倍にして1人のときと同じくらいの大きさに見せる"""
    if p.get("mascot") == "kai":
        page.evaluate("document.querySelectorAll('img.mascot').forEach(e=>{e.style.width=(parseFloat(e.style.width)*1.3)+'px'})")
LOGO = "data:image/png;base64," + base64.b64encode(
    open("/home/kojima/work/exbridge_jp/images/logo-mark-128.png", "rb").read()).decode()

# 題材 → 配色とモチーフ。上から順に最初に当たったもの
THEMES = [
    ("civic",  r"国会|議員|選挙|議会|政治|TheyWorkForYou|答弁",
     dict(bg="#f3f5fb", ink="#172554", accent="#3346a8", soft="#dde3f6", label="議会と公開データ")),
    ("safety", r"防災|ハザード|災害|避難|洪水|土砂|津波|断層|内水",
     dict(bg="#f1f7fc", ink="#0c2d48", accent="#1d78c1", soft="#d6e8f6", label="防災と公開データ")),
    # システム障害の「障害」を福祉の「障害」と取り違えないよう、care より先に判定する（2026-11-13 マイクロソフト障害の記事で発生）
    # 「Microsoft 365」だけでは当てない（Copilot やグループウェアの記事まで「システム障害」になっていた・2026-12-22）
    ("infra",  r"システム障害|通信障害|大規模障害|クラウド障害|サーバー障害|マイクロソフト障害|Microsoft 365.{0,12}障害|障害.{0,12}Microsoft 365",
     dict(bg="#f2f6fa", ink="#13263a", accent="#2b6cb0", soft="#d9e6f3", label="システム障害と業務")),
    # ホームページの改ざんは企業不祥事（データの改ざん）ではないので、compliance より先にここで当てる（2026-12-25）
    ("security", r"情報漏洩|情報漏えい|不正アクセス|サイバー攻撃|ランサムウェア|脆弱性|Web ?改ざん|ホームページ ?の?改ざん|改ざん検知",
     dict(bg="#fbf3f3", ink="#3d1416", accent="#b3262f", soft="#f4dcdd", label="セキュリティと業務")),
    ("compliance", r"不正請求|不祥事|粉飾|改ざん|データ偽装",
     dict(bg="#f8f5ef", ink="#33270f", accent="#9a6b12", soft="#efe4cc", label="企業不祥事と業務")),
    ("care",   r"介護|福祉|障害|看護|保育|子育て|就労|放課後|グループホーム",
     dict(bg="#fdf6f1", ink="#4a2618", accent="#d0643a", soft="#f7e1d4", label="福祉と公開データ")),
    ("data",   r"実測|ベンチ|計測|測った|比較|検証|問で|分析|データ分析",
     dict(bg="#f4f8f7", ink="#10302b", accent="#0e8a72", soft="#d5ece6", label="実測と検証")),
    ("oss",    r"OSS|オープンソース|GitHub|日本語化|fork|MIT|BSD",
     dict(bg="#f5f9f1", ink="#1f3312", accent="#4c8a1e", soft="#e1efd4", label="OSSを仕事に")),
    ("ai",     r"AI|LLM|モデル|Claude|Codex|Copilot|ChatGPT|Gemini|gemma|Qwen|エージェント|判断",
     dict(bg="#f7f5fc", ink="#2a1f4d", accent="#6d4fc2", soft="#e7e1f7", label="AIと仕事")),
    ("biz",    r"経営|営業|EC|売上|事業|顧問|受託|内製",
     dict(bg="#fbf8ef", ink="#3a2e0e", accent="#b0860d", soft="#f2e8c9", label="経営と実務")),
    ("vibe",   r".",
     dict(bg="#f6f8f8", ink="#14252b", accent="#0089a1", soft="#d8ecf0", label="バイブコーディング")),
]

CSS = """*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1200px;height:630px;overflow:hidden}
body{background:%(bg)s;color:%(ink)s;font-family:"Noto Sans CJK JP","Noto Sans JP",sans-serif;position:relative}
.brand{position:absolute;display:flex;align-items:center;gap:12px;font-size:22px;font-weight:700;color:%(ink)s}
.brand img{width:34px;height:34px;object-fit:contain}
.label{display:inline-block;font-size:22px;font-weight:700;color:#fff;background:%(accent)s;padding:6px 16px;border-radius:6px;letter-spacing:.04em}
.kw{font-size:22px;font-weight:700;color:%(accent)s}
.date{font-size:22px;color:%(ink)s;opacity:.7;font-variant-numeric:tabular-nums}
.title{font-weight:900;line-height:1.32;letter-spacing:.01em;word-break:auto-phrase;line-break:strict}
.mascot{position:absolute;object-fit:contain;height:auto}
"""

# E: 図が主役。上に小さく媒体名、真ん中に図、下の段に題名（省略しない）
FIG = """<div class="brand" style="left:40px;top:22px;font-size:18px"><img src="%(logo)s" style="width:26px;height:26px">バイブコーディング的仕事ブログ</div>
<div style="position:absolute;right:40px;top:18px"><span class="label" style="font-size:17px;padding:4px 12px">%(label)s</span></div>
<div style="position:absolute;left:24px;right:24px;top:62px;height:418px;background:#fff;border-radius:12px;border:2px solid %(soft)s;display:flex;align-items:center;justify-content:center;overflow:hidden">
  <img src="%(fig)s" style="max-width:100%%;max-height:100%%;width:auto;height:auto;object-fit:contain"></div>
<div style="position:absolute;left:0;right:0;bottom:0;height:136px;background:%(soft)s"></div>
<div id="box" style="position:absolute;left:40px;right:40px;bottom:16px;height:104px;display:flex;align-items:center"><div id="t" class="title" style="font-weight:800">%(title)s</div></div>"""

# D: 数字が主役。数字を大きく、その意味を一言、題名は下の段に小さく（省略しない）
STAT = """<div style="position:absolute;left:0;top:0;bottom:0;width:22px;background:%(accent)s"></div>
<div class="brand" style="left:64px;top:40px"><img src="%(logo)s">バイブコーディング的仕事ブログ</div>
<div style="position:absolute;right:56px;top:36px"><span class="label">%(label)s</span></div>
<div id="sbox" style="position:absolute;left:64px;right:250px;top:96px;height:190px;display:flex;align-items:center">
  <div id="s" style="font-weight:900;color:%(accent)s;line-height:1;letter-spacing:-.01em;white-space:nowrap">%(stat)s</div></div>
<div id="lbox" style="position:absolute;left:64px;right:250px;top:292px;height:132px;display:flex;align-items:flex-start">
  <div id="l" class="title" style="font-weight:800">%(stat_label)s</div></div>
<div style="position:absolute;left:64px;right:250px;top:428px;font-size:19px;color:%(ink)s;opacity:.7">%(stat_note)s</div>
<div style="position:absolute;left:0;right:0;bottom:0;height:150px;background:%(soft)s"></div>
<div id="box" style="position:absolute;left:64px;right:64px;bottom:22px;height:110px;display:flex;align-items:center"><div id="t" class="title" style="font-weight:700">%(title)s</div></div>
<div class="date" style="position:absolute;right:64px;bottom:128px;font-size:18px">%(date)s</div>
<img class="mascot" src="%(mascot)s" style="right:48px;top:110px;width:190px">"""

LAYOUTS = {
# A: 左に色帯、題は左寄せ大きく、右下にマスコット
"band": """<div style="position:absolute;left:0;top:0;bottom:0;width:22px;background:%(accent)s"></div>
<div style="position:absolute;left:0;right:0;bottom:0;height:92px;background:%(soft)s"></div>
<div class="brand" style="left:72px;top:46px"><img src="%(logo)s">バイブコーディング的仕事ブログ</div>
<div style="position:absolute;left:72px;top:110px;display:flex;gap:14px;align-items:center"><span class="label">%(label)s</span><span class="kw">%(kw)s</span></div>
<div id="box" style="position:absolute;left:72px;top:166px;width:860px;height:352px;display:flex;align-items:center"><div id="t" class="title">%(title)s</div></div>
<div class="date" style="position:absolute;left:72px;bottom:34px">%(date)s</div>
<img class="mascot" src="%(mascot)s" style="right:40px;bottom:22px;width:230px">""",
# B: 中央のカードに題を中央寄せ、背景に淡い円、マスコットは左下
"card": """<div style="position:absolute;right:-120px;top:-160px;width:560px;height:560px;border-radius:50%%;background:%(soft)s"></div>
<div style="position:absolute;left:-90px;bottom:-200px;width:420px;height:420px;border-radius:50%%;background:%(soft)s"></div>
<div style="position:absolute;left:60px;right:60px;top:56px;bottom:56px;background:#fff;border-radius:22px;border:2px solid %(soft)s"></div>
<div class="brand" style="left:100px;top:86px"><img src="%(logo)s">バイブコーディング的仕事ブログ</div>
<div style="position:absolute;right:100px;top:84px"><span class="label">%(label)s</span></div>
<div id="box" style="position:absolute;left:250px;right:110px;top:150px;height:320px;display:flex;align-items:center;justify-content:center;text-align:center"><div id="t" class="title">%(title)s</div></div>
<div style="position:absolute;left:250px;right:110px;bottom:92px;text-align:center"><span class="kw">%(kw)s</span>　<span class="date">%(date)s</span></div>
<img class="mascot" src="%(mascot)s" style="left:84px;bottom:74px;width:170px">""",
# C: 上に太い帯（ラベルと日付）、題は下段いっぱい、マスコットは帯の右
"top": """<div style="position:absolute;left:0;right:0;top:0;height:150px;background:%(accent)s"></div>
<div class="brand" style="left:64px;top:36px;color:#fff"><img src="%(logo)s" style="background:#fff;border-radius:6px;padding:3px">バイブコーディング的仕事ブログ</div>
<div style="position:absolute;left:64px;top:92px;font-size:24px;font-weight:700;color:#fff;opacity:.95">%(label)s ／ %(date)s</div>
<img class="mascot" src="%(mascot)s" style="right:56px;top:18px;width:200px">
<div id="box" style="position:absolute;left:64px;right:64px;top:190px;height:340px;display:flex;align-items:center"><div id="t" class="title">%(title)s</div></div>
<div style="position:absolute;left:64px;right:64px;bottom:38px;border-top:3px solid %(soft)s;padding-top:14px"><span class="kw">%(kw)s</span></div>""",
}


def load_posts():
    # VWork Blog（blog/）と、AI OSS技術解説（articles/）のうち人が書いた解説記事（2026-10-02 から /vibeblog/ に載せる）。
    # Horizon の自動ニュースまとめは /vibeblog/ に入れていないので画像も作らない（build-vibeblog.ts と同じ線）
    posts = []
    files = sorted(glob.glob(os.path.join(VWORK_BLOG, "*.md"))) + sorted(glob.glob(os.path.join(os.path.dirname(VWORK_BLOG), "articles", "*.md")))
    seen = set()
    for f in files:
        name = os.path.basename(f)
        if name in ("README.md", "index.md") or name in seen:
            continue
        seen.add(name)
        s = open(f, encoding="utf-8").read()
        if "/articles/" in f and "Horizonを使い" in s and os.environ.get("VIBEBLOG_INCLUDE_HORIZON") != "1":
            continue
        m = re.match(r"^---\n(.*?)\n---", s, re.S)
        fm = m.group(1) if m else ""
        def g(k):
            mm = re.search(rf"^{k}:\s*(.*)$", fm, re.M)
            return mm.group(1).strip().strip('"').replace('\\"', '"') if mm else ""
        title = g("title")
        if not title or re.search(r"^published:\s*false\s*$", fm, re.M):
            continue
        slug = name[:-3]
        posts.append(dict(slug=slug, title=title, kw=g("head_keyword"),
                          stat=g("og_stat"), stat_label=g("og_stat_label"), stat_note=g("og_stat_note"), fig=g("og_figure"), img=g("og_image"),
                          tags=g("tags") or g("topics"), mascot=g("og_mascot"), date=(re.match(r"(\d{4})-(\d{2})-(\d{2})", slug) or [None]*4)))
    return posts


def theme_of(p):
    text = " ".join([p["title"], p["kw"], p["tags"]])
    for key, pat, pal in THEMES:
        if re.search(pat, text):
            return key, pal
    return THEMES[-1][0], THEMES[-1][2]


def nobreak(title):
    """英数字の並び（Qwen3.5-4B）と「数字＋助数詞」（3,146か所）を途中で折らない。"""
    t = html.escape(title)
    # html.escape が作った &amp; などの中の英字を span で割ると、文字参照が壊れて「Q&amp;A」がそのまま出る（2026-12-22）
    return re.sub(r"&#?[A-Za-z0-9]+;|[A-Za-z0-9][A-Za-z0-9.,:/+\-]*(?:か所|カ所|ヶ所|件|人|問|行|本|年|月|日|分|秒|区|円|%|％|倍|社|回|点|枚|字|軒)?",
                  lambda m: m.group(0) if m.group(0).startswith("&") else f'<span style="white-space:nowrap">{m.group(0)}</span>', t)


def fit_text(page, tid, bid, sizes, wbs=("auto-phrase", "normal")):
    """id=tid の文字が id=bid の枠に収まる一番大きい字にする（省略しない）"""
    for wb in wbs:
        for size in sizes:
            ok = page.evaluate("""([s, wb, tid, bid]) => {const t=document.getElementById(tid),b=document.getElementById(bid);
                t.style.fontSize=s+'px'; t.style.wordBreak=wb;
                return t.scrollHeight<=b.clientHeight && t.scrollWidth<=b.clientWidth}""", [size, wb, tid, bid])
            if ok:
                return size, wb
    return None


def render_stat(page, p, path, pal, date):
    vals = dict(pal, logo=LOGO, mascot=mascot_of(p), title=nobreak(p["title"]), date=date,
                stat=html.escape(p["stat"]), stat_label=nobreak(p["stat_label"]), stat_note=html.escape(p["stat_note"] or ""))
    page.set_content(f"<html lang='ja'><head><meta charset='utf-8'><style>{CSS % pal}</style></head>"
                     f"<body>{STAT % vals}</body></html>")
    widen_mascot(page, p)
    fs = fit_text(page, "s", "sbox", (190, 170, 150, 130, 112, 96, 84, 72), ("normal",))
    fl = fit_text(page, "l", "lbox", (46, 42, 38, 35, 32, 29, 26))
    ft = fit_text(page, "t", "box", (36, 33, 30, 28, 26, 24, 22, 20))
    if not (fs and fl and ft):
        raise SystemExit(f"数字の画像に入りきらない: {p['slug']} stat={fs} label={fl} title={ft}")
    page.screenshot(path=path, clip=dict(x=0, y=0, width=1200, height=630))
    return f"{fs[0]}/{fl[0]}/{ft[0]}px"


def render_fig(page, p, path, pal):
    f = os.path.join(VWORK_BLOG, p["fig"])
    if not os.path.isfile(f):
        raise SystemExit(f"og_figure の図が無い: {p['slug']} {f}")
    fig = "data:image/png;base64," + base64.b64encode(open(f, "rb").read()).decode()
    vals = dict(pal, logo=LOGO, fig=fig, title=nobreak(p["title"]))
    page.set_content(f"<html lang='ja'><head><meta charset='utf-8'><style>{CSS % pal}</style></head>"
                     f"<body>{FIG % vals}</body></html>")
    page.wait_for_timeout(200)
    ft = fit_text(page, "t", "box", (40, 36, 33, 30, 28, 26, 24, 22))
    if not ft:
        raise SystemExit(f"図の画像に題名が入りきらない: {p['slug']}")
    page.screenshot(path=path, clip=dict(x=0, y=0, width=1200, height=630))
    return f"title {ft[0]}px"


def render(page, p, path):
    key, pal = theme_of(p)
    if p.get("img"):   # 2026-12-08: できあがった看板（1200×630）をそのまま使う。製品の看板と記事のトップ画像を同じ絵にするため
        from PIL import Image
        f = os.path.join(VWORK_BLOG, p["img"])
        if not os.path.exists(f):
            raise SystemExit(f"og_image の画像が無い: {p['slug']} {f}")
        im = Image.open(f)
        if im.size != (1200, 630):
            raise SystemExit(f"og_image は 1200×630 で用意する（変形させない）: {p['slug']} {im.size}")
        im.convert("RGB").save(path, optimize=True)
        return key, "image", os.path.getsize(path)
    if p.get("fig"):
        return key, "fig", render_fig(page, p, path, pal)
    if p.get("stat") and p.get("stat_label"):
        d = p["date"]
        date = f"{d[1]}.{d[2]}.{d[3]}" if d and d[0] else ""
        return key, "stat", render_stat(page, p, path, pal, date)
    # 同じ題材が続いても同じ絵にならないよう、構図はスラッグから決める
    layout = list(LAYOUTS)[int(hashlib.md5(p["slug"].encode()).hexdigest(), 16) % len(LAYOUTS)]
    d = p["date"]
    date = f"{d[1]}.{d[2]}.{d[3]}" if d and d[0] else ""
    vals = dict(pal, logo=LOGO, mascot=mascot_of(p), title=nobreak(p["title"]),
                kw=html.escape(p["kw"] or ""), date=date)
    page.set_content(f"<html lang='ja'><head><meta charset='utf-8'><style>{CSS % pal}</style></head>"
                     f"<body>{LAYOUTS[layout] % vals}</body></html>")
    widen_mascot(page, p)
    # 題が枠に収まるまで文字を小さくする（省略はしない）
    # 文節で折る（auto-phrase）と長い文節が割れず、44px 未満まで縮むことがある。
    # そのときは普通の折り返しに切り替えて大きい字を優先する（英数字と数字＋助数詞は nobreak で守る）
    fit = None
    for wb, sizes in (("auto-phrase", (84, 76, 68, 62, 56, 52, 48, 44)),
                      ("normal", (84, 76, 68, 62, 56, 52, 48, 44, 40, 37, 34))):
        for size in sizes:
            ok = page.evaluate("""([s, wb]) => {const t=document.getElementById('t'),b=document.getElementById('box');
                t.style.fontSize=s+'px'; t.style.wordBreak=wb;
                return t.scrollHeight<=b.clientHeight && t.scrollWidth<=b.clientWidth}""", [size, wb])
            if ok:
                fit = (size, wb); break
        if fit:
            break
    if not fit:
        raise SystemExit(f"題が入りきらない: {p['slug']}")
    size = f"{fit[0]}px/{fit[1]}"
    page.screenshot(path=path, clip=dict(x=0, y=0, width=1200, height=630))
    return key, layout, size


def ftp_open():
    env = {}
    for l in open("/home/kojima/work/aixec/.env", encoding="utf-8"):
        l = l.strip()
        if l and not l.startswith("#") and "=" in l:
            k, v = l.split("=", 1); env[k] = v.strip().strip('"').strip("'")
    f = ftplib.FTP_TLS(env["FTP_HOST"], timeout=300)
    f.login(env["FTP_USER"], env["FTP_PASS"]); f.prot_p()
    return f


def sync():
    """サーバーに無い画像だけ送る。一覧の取得と送信を1接続で済ませる。"""
    f = ftp_open()
    try:
        f.cwd(REMOTE)
        have = {os.path.basename(x) for x in f.nlst()}
    except ftplib.error_perm:
        f.mkd(REMOTE); f.cwd(REMOTE); have = set()
    sent = json.load(open(SENT, encoding="utf-8")) if os.path.exists(SENT) else {}
    first = not sent
    todo = []
    for p in sorted(glob.glob(os.path.join(OUT, "*.png"))):
        n = os.path.basename(p); h = file_md5(p)
        if n not in have:
            todo.append((p, h))
        elif first:
            sent[n] = h   # 初回：サーバーにあるものは送ったとみなして指紋だけ残す
        elif sent.get(n) != h:
            todo.append((p, h))   # 作り直した画像（同じ名前で中身が変わった）
    for path, h in todo:
        with open(path, "rb") as fh:
            f.storbinary("STOR " + os.path.basename(path), fh, blocksize=1 << 18)
        sent[os.path.basename(path)] = h
    f.quit()
    json.dump(sent, open(SENT, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(f"トップ画像: 無かった・作り直した {len(todo)}枚を配置")


def deploy(files):
    env = {}
    for l in open("/home/kojima/work/aixec/.env", encoding="utf-8"):
        l = l.strip()
        if l and not l.startswith("#") and "=" in l:
            k, v = l.split("=", 1); env[k] = v.strip().strip('"').strip("'")
    f = ftplib.FTP_TLS(env["FTP_HOST"], timeout=300)
    f.login(env["FTP_USER"], env["FTP_PASS"]); f.prot_p()
    try:
        f.mkd(REMOTE)
    except ftplib.error_perm:
        pass
    f.cwd(REMOTE)
    for path in files:
        with open(path, "rb") as fh:
            f.storbinary("STOR " + os.path.basename(path), fh, blocksize=1 << 18)
    f.quit()
    print(f"配置: {len(files)}枚 → https://exbridge.jp/images/vibeblog/")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only")
    ap.add_argument("--deploy", action="store_true", help="今回作ったものを配置（--all-deploy で全部）")
    ap.add_argument("--all-deploy", action="store_true")
    ap.add_argument("--sync", action="store_true")
    a = ap.parse_args()
    if a.sync:
        sync(); return
    os.makedirs(OUT, exist_ok=True)
    posts = [p for p in load_posts() if not a.only or p["slug"] in a.only.split(",")]
    keys = json.load(open(KEYS, encoding="utf-8")) if os.path.exists(KEYS) else {}
    if not keys:   # 初回：今ある画像の材料を記録するだけ（全部を作り直さない）
        keys = {p["slug"]: input_key(p) for p in load_posts() if os.path.exists(os.path.join(OUT, p["slug"] + ".png"))}
    made, failed = [], []
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        b = pw.chromium.launch(headless=True)
        page = b.new_page(viewport=dict(width=1200, height=630))
        for p in posts:
            path = os.path.join(OUT, p["slug"] + ".png")
            ik = input_key(p)
            old_k = keys.get(p["slug"])
            if os.path.exists(path) and not a.force and (old_k is None or old_k == ik):
                continue   # 材料（題・og_stat など）が前と同じなら作り直さない
            try:
                key, layout, size = render(page, p, path)
            except SystemExit as e:
                # 1本が入りきらなくても、残りの記事は作り続ける（2026-11-27: 1本目で止まり、その日の15本すべてが看板なしになった）
                failed.append(f"{p['slug']}: {e}")
                print(f"  ！作れない {e}", file=sys.stderr)
                continue
            keys[p["slug"]] = ik
            made.append(path)
            print(f"  {p['slug'][:48]:48} {key:6} {layout:5} {size}")
        b.close()
    json.dump(keys, open(KEYS, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(f"作成 {len(made)}枚 / 記事 {len(posts)}本 / 作れない {len(failed)}本 → {OUT}")
    if a.all_deploy:
        deploy(sorted(glob.glob(os.path.join(OUT, "*.png"))))
    elif a.deploy and made:
        deploy(made)
    if failed:   # 作れたものは置いたうえで、失敗を知らせる
        sys.exit(1)


if __name__ == "__main__":
    main()
