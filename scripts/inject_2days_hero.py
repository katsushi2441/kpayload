#!/usr/bin/env python3
"""kpayload の全コンテンツの「看板」（ヒーロー）に、2日シリーズ（kappstore.exbridge.jp/ai-2days）へのボタンを差し込む（2026-12-04）。

ユーザー指示「/saas/ の看板の AI導入お試しへのリンクみたいに、看板の中に2日でつくるのリンクを入れようよ、全ページ」
→「/saas/ 以外も kpayload すべてのコンテンツでできれば」。
看板の形が生成スクリプトごとに違う（看板の無いものもある）ので、生成ではなく配置の入口（deploy.sh の put_tree と put_changed.py）で
送る直前の HTML に差し込む。毎時・毎日の自動更新も deploy.sh を通るので、それにも効く。
  - 既にボタンがあるページ（目印 hero-2days。/saas/ は build-saas.ts で回ごとのボタンを入れている）は触らない
  - 看板 <section class="hero…"> / <section class="detail-hero"> があれば、その中の最後（.wrap の内側）に入れる
    （/outsourcing/ は文字の列 .hero-txt の最後）
  - 看板が無いページは、最初の <h1> の直後の <p class="lead">…</p> の後ろ、それも無ければ <h1>…</h1> の後ろ
  - <h1> も無いページ（サイトマップ用の断片など）は触らない
ref は #ref=<セット>-hero-2days-<ページ名>（?ref= は Google が別URLとして拾うので使わない）。
  python3 scripts/inject_2days_hero.py <起点> <相対パス…>   例: python3 scripts/inject_2days_hero.py /home/kojima/work/exbridge_jp agent news
"""
import os
import re
import sys

MARK = 'hero-2days'
# kpayload が作るページではない LP（kurage の vibe-oss.html は deploy.sh oss で一緒に送るだけ。看板の形が違い、マスコットの枠に入ってしまう）
SKIP_FILES = {'vibe-oss.html'}
URL = 'https://kappstore.exbridge.jp/ai-2days'
HERO = re.compile(r'<section class="(?:hero|detail-hero)[^"]*"[^>]*>')
BTN = ('<p class="hero-2days" style="margin:14px 0 0"><a href="{href}" style="display:inline-block;padding:10px 18px;border-radius:10px;'
       'background:#0a8f85;color:#fff;font-weight:800;font-size:15px;line-height:1.4;text-decoration:none;box-shadow:0 4px 14px rgba(10,95,88,.25)">'
       'AI業務システムを、エンジニアと2日でつくる →</a></p>')


def ref_for(rel):
    parts = [p for p in rel.replace('\\', '/').split('/') if p]
    sset = parts[0] if parts else 'site'
    name = parts[-1]
    if name == 'index.html':
        name = parts[-2] if len(parts) >= 2 else 'index'
        if name == sset and len(parts) == 2:
            name = 'index'
    name = re.sub(r'\.html?$', '', name)
    name = re.sub(r'[^A-Za-z0-9_-]', '', name)[:60] or 'page'
    return f'{sset}-hero-2days-{name}'


def inject(html, ref):
    if MARK in html:
        return None
    btn = BTN.format(href=f'{URL}#ref={ref}')
    m = HERO.search(html)
    if m:
        end = html.find('</section>', m.end())
        if end < 0:
            return None
        seg = html[m.end():end]
        t = seg.find('<div class="hero-txt">')
        if t >= 0:   # /outsourcing/: 文字の列の最後
            depth, i = 0, t
            for mm in re.finditer(r'<div\b|</div>', seg[t:]):
                depth += 1 if mm.group(0) == '<div' else -1
                if depth == 0:
                    pos = m.end() + t + mm.start()
                    return html[:pos] + btn + html[pos:]
            return None
        s = seg.rstrip()
        if s.endswith('</div>'):   # .wrap の内側（閉じタグの手前）
            pos = m.end() + len(s) - len('</div>')
        else:
            pos = end
        return html[:pos] + btn + html[pos:]
    h = re.search(r'<h1\b[^>]*>.*?</h1>', html, re.S)
    if not h:
        return None
    after = html[h.end():]
    lead = re.match(r'\s*(?:<p class="meta">.*?</p>\s*)?(?:<p class="vb-byline">.*?</p>\s*)?<p class="lead">.*?</p>', after, re.S)
    pos = h.end() + (lead.end() if lead else 0)
    return html[:pos] + btn + html[pos:]


def run(base, rels):
    n = 0
    for rel in rels:
        top = os.path.join(base, rel)
        files = [top] if os.path.isfile(top) else [os.path.join(d, f) for d, _, fs in os.walk(top) for f in fs]
        for f in files:
            if not f.endswith('.html') or os.path.basename(f) in SKIP_FILES:
                continue
            try:
                html = open(f, encoding='utf-8').read()
            except (UnicodeDecodeError, OSError):
                continue
            out = inject(html, ref_for(os.path.relpath(f, base)))
            if out is not None:
                open(f, 'w', encoding='utf-8').write(out)
                n += 1
    print(f'  看板に2日シリーズのボタン: {n}ページに追加')
    return n


if __name__ == '__main__':
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    run(sys.argv[1], [r for r in sys.argv[2:] if not r.startswith('images')])
