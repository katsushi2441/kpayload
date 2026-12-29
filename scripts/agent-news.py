#!/usr/bin/env python3
"""Kurage AIエージェント開発トラッカーのニュース（Hacker News で点数の高い話題）を、1件1ページ分にまとめる（2026-12-29）。

  /usr/bin/python3 scripts/agent-news.py [--limit N]

何のためか（2026-12-29 ユーザー「トレンドの技術のニュースが拾われてアクセス数に貢献したし」「ニュースの1件1ページも進めて」）:
いままでトップに一覧で出すだけだった話題を、build-agent.ts が /agent/news/<id>.html に1件ずつ出す。

- 入力: data/agent/items.json の hn（agent-fetch.py が直近14日分を作る）。
- 出力: data/agent/news.json（id ごと）。14日を過ぎて items.json から外れても消さない（ページは残る）。
- まとめは gemma4（0.3直・think:false）。元の記事の本文（取れたとき）と、Hacker News の上位のコメントだけを渡し、
  書いていないことを足させない。元の記事の文はそのまま写さず、要点にして出典のリンクを付ける。
- 一度まとめたものは作り直さない（点数・コメント数だけ毎回取り直す）。
"""
import html
import json
import os
import re
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data', 'agent')
OUT = os.path.join(D, 'news.json')
OLLAMA = 'http://192.168.0.3:11434/api/generate'
MODEL = 'gemma4:12b-it-qat'
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'


def get(url, timeout=25):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en,ja'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        if 'html' not in (r.headers.get('Content-Type') or '') and 'json' not in (r.headers.get('Content-Type') or ''):
            return ''
        return r.read(2_000_000).decode('utf-8', 'replace')


def text_of(h):
    h = re.sub(r'(?is)<(script|style|noscript|svg|nav|footer|header|form)[^>]*>.*?</\1>', ' ', h)
    m = re.search(r'(?is)<article[^>]*>(.*?)</article>', h)
    if m and len(m.group(1)) > 1500:
        h = m.group(1)
    t = html.unescape(re.sub(r'<[^>]+>', ' ', h))
    return re.sub(r'\s+', ' ', t).strip()


def comments(hid, n=8):
    d = json.loads(get(f'https://hn.algolia.com/api/v1/items/{hid}'))
    out = []
    for c in d.get('children', []):
        t = html.unescape(re.sub(r'<[^>]+>', ' ', c.get('text') or '')).strip()
        if len(t) > 60:
            out.append(re.sub(r'\s+', ' ', t)[:700])
        if len(out) >= n:
            break
    return out


def gemma(prompt, n=1400):
    body = json.dumps({'model': MODEL, 'prompt': prompt, 'stream': False, 'think': False,
                       'options': {'temperature': 0.2, 'num_predict': n}}).encode()
    req = urllib.request.Request(OLLAMA, body, {'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.load(r).get('response', '').strip()


def summarize(h, article, cmts):
    src = f"題名: {h['title']}\n"
    if article:
        src += f"\n[元の記事の本文（抜粋）]\n{article[:7000]}\n"
    if cmts:
        src += '\n[Hacker News の上位のコメント]\n' + '\n'.join(f'- {c}' for c in cmts) + '\n'
    p = ('次は、海外の開発者の掲示板 Hacker News で話題になった記事と、その上位のコメントです。日本の会社でAIやシステムを担当している人向けに、日本語でまとめてください。\n'
         '決まり: 資料に書いてあることだけを書く。推測で数字や社名を足さない。誇張しない（「衝撃」「革命」などを使わない）。です・ます調。\n'
         '元の記事の本文が無いときは、題名とコメントから分かる範囲だけを書き、分からないことは書かない。\n'
         '出力は JSON だけ:\n'
         '{"lead": "何が起きたかを2文・120字前後", '
         '"points": ["記事の要点を1文ずつ。3〜5個。本文が無ければ題名とコメントから分かることを2〜3個"], '
         '"reactions": ["コメントで出た論点・意見を1文ずつ。2〜4個。だれかの意見であることが分かる書き方で"], '
         '"meaning": "日本の会社でAIを使う人が、この話から確かめておくとよいことを1〜2文。資料から言えることだけ"}\n\n' + src)
    t = gemma(p)
    t = re.sub(r'^```(json)?|```$', '', t.strip(), flags=re.M).strip()
    v = json.loads(t[t.index('{'):t.rindex('}') + 1], strict=False)
    ok = isinstance(v.get('lead'), str) and isinstance(v.get('points'), list) and v['points']
    if not ok:
        raise ValueError('形が違う')
    return {'lead': v['lead'].strip(), 'points': [str(x).strip() for x in v['points']][:5],
            'reactions': [str(x).strip() for x in v.get('reactions', [])][:4], 'meaning': str(v.get('meaning', '')).strip()}


def main() -> int:
    limit = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else 10**9
    items = json.load(open(os.path.join(D, 'items.json'), encoding='utf-8'))
    news = json.load(open(OUT, encoding='utf-8')) if os.path.exists(OUT) else {}
    done = fail = 0
    for h in items.get('hn', []):
        e = news.get(h['id'], {})
        e.update({k: h[k] for k in ('id', 'title', 'title_ja', 'what', 'url', 'hn', 'points', 'comments', 'date')})
        news[h['id']] = e
        if e.get('summary') or done >= limit:
            continue
        article = ''
        if h.get('url'):
            try:
                article = text_of(get(h['url']))
            except Exception as ex:  # noqa: BLE001
                print('  記事が取れない', h['id'], ex, file=sys.stderr)
        try:
            cm = comments(h['id'])
        except Exception as ex:  # noqa: BLE001
            print('  コメントが取れない', h['id'], ex, file=sys.stderr)
            cm = []
        try:
            e['summary'] = summarize(h, article if len(article) > 800 else '', cm)
            e['has_article'] = len(article) > 800
            done += 1
        except Exception as ex:  # noqa: BLE001
            print('gemma失敗', h['id'], ex, file=sys.stderr)
            fail += 1
        json.dump(news, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(news, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'agent-news: まとめた {done}・失敗 {fail}・全 {len(news)} 件（まとめ済み {sum(1 for v in news.values() if v.get("summary"))}）')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
