#!/usr/bin/env python3
"""Kurage AIエージェント開発トラッカーの OSS を「困りごと」の区分に振り分ける（2026-12-29）。

  /usr/bin/python3 scripts/agent-needs.py [--limit N]

何のためか（2026-12-29 ユーザー「AIエージェント開発トラッカーもchatgptに拾われるようにして」）:
ChatGPT に人が聞くのは「PDF を AI に読ませたい」のような困りごとの形で、OSS の名前ではない。
build-agent.ts が区分ごとのまとめのページ（/agent/n/<区分>.html）を作るための振り分け。

- 対象は data/agent/items.json（いま話題）と archive.json（これまでに話題）の、日本語の説明が付いたもの。
- 判定は gemma4（0.3直・think:false）。日本語の説明（what）と本人の説明（desc）だけを渡す。
- 結果は data/agent/needs.json に、説明の中身のハッシュと一緒に残す。説明が変わらない限り判定し直さない。
- 「手元のモデルで動く」は README の判定（local・keys）があるので、ここでは振り分けない（build-agent.ts が作る）。
- 区分の定義は build-agent.ts の NEEDS と同じ id を使う。足すときは両方を直す。
"""
import hashlib
import json
import os
import re
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data', 'agent')
OUT = os.path.join(D, 'needs.json')
OLLAMA = 'http://192.168.0.3:11434/api/generate'
MODEL = 'gemma4:12b-it-qat'

NEEDS = {
    'docs': 'PDF・Word・論文・図面・社内の資料などの文書の中身を、読み取る・データに変換する・翻訳や要約をする・中身で検索できるようにする（プログラムのバイナリやソースコードの解析、文章を書くだけのものは当たらない）',
    'browser': 'ブラウザで Web サイトを操作する（クリック・入力・情報の取得・スクレイピング）のを AI に任せる',
    'pc': 'パソコンの画面を見て、マウス・キーボードでアプリを操作するのを AI に任せる（アプリのプラグイン・拡張の仕組みや、エージェントの実行環境は当たらない）',
    'coding': 'Claude Code・Codex などのコーディングエージェントを、管理・監視・連携・設定して使いやすくする道具（コーディングエージェントに別の仕事をさせるスキル集は当たらない）',
    'memory': 'AI エージェントに過去のやりとりや知識を覚えさせ、次の仕事に使えるようにする（記憶・長期の文脈。恋愛や擬似的な人間関係を作るものは当たらない）',
    'office': 'Excel・Word・PowerPoint・スライドなどの事務の資料を AI で作る・直す',
    'video': '動画・映像を AI で作る・編集する',
    'connect': '社内のシステムや外部の Web サービスを、AI から呼び出せるようにする（MCP サーバー・Web サイトの API 化など。3D や画像の編集の道具が MCP に対応しているだけのものは当たらない）',
    'multi': '複数の AI エージェントに役割を分けて、協力して仕事を進めさせる仕組み',
}

# 2回目の確かめの版。確かめ方を直したら上げる（全部を確かめ直す）
VH = 'v1'


def gemma(prompt, n=120):
    body = json.dumps({'model': MODEL, 'prompt': prompt, 'stream': False, 'think': False,
                       'options': {'temperature': 0, 'num_predict': n}}).encode()
    req = urllib.request.Request(OLLAMA, body, {'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=240) as r:
        return json.load(r).get('response', '').strip()


def repos():
    items = json.load(open(os.path.join(D, 'items.json'), encoding='utf-8'))
    arc_p = os.path.join(D, 'archive.json')
    arc = json.load(open(arc_p, encoding='utf-8')) if os.path.exists(arc_p) else {}
    seen = set()
    for r in list(items.get('repos', [])) + list(arc.values()):
        if not r.get('what') or r.get('gone') or r['repo'].startswith('_') or r['slug'] in seen:
            continue
        seen.add(r['slug'])
        yield r


def main() -> int:
    limit = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else 10**9
    cache = json.load(open(OUT, encoding='utf-8')) if os.path.exists(OUT) else {}
    defs = '\n'.join(f'- {k}: {v}' for k, v in NEEDS.items())
    done = fail = 0

    def ask(prompt):
        t = gemma(prompt)
        t = re.sub(r'^```(json)?|```$', '', t.strip(), flags=re.M).strip()
        return json.loads(t[t.index('{'):t.rindex('}') + 1], strict=False)   # 説明の中の改行で落ちたことがある

    for r in repos():
        src = f"日本語の説明: {r['what']}\n本人の説明: {r.get('desc', '')}"
        hsh = hashlib.sha1((src + defs).encode()).hexdigest()[:12]   # 区分の定義を直したら全部を判定し直す
        e = cache.get(r['slug'], {})
        if e.get('h') == hsh and e.get('vh') == VH:
            continue
        if done >= limit:
            break
        try:
            # 1回目: 区分を選ぶ
            if e.get('h') != hsh:
                p = ('次の GitHub リポジトリの「主な目的」が、下の区分のどれに当たるかを判定してください。\n'
                     'まず主な目的を20字ほどで言い直し、その目的が区分の説明にそのまま当たるものだけを選びます。部品として少し関係するだけ・説明に語が出てくるだけのものは選びません。迷ったら選びません。\n'
                     '恋愛・性的な内容のものは、どの区分も選びません。当たらなければ空にします。多くても2つまで。\n'
                     f'区分:\n{defs}\n\n'
                     '出力は JSON だけ: {"purpose": "主な目的", "needs": ["区分のid", ...]}\n\n' + src[:3000])
                e = {'h': hsh, 'raw': [x for x in ask(p).get('needs', []) if x in NEEDS][:2]}
            elif 'raw' not in e:
                e['raw'] = e.get('needs', [])
            # 2回目: 選んだ区分ごとに、その目的の人に勧められるかを確かめる（1回目だけだと2割ほど外れた・2026-12-29）
            keep = []
            for x in e['raw']:
                p = (f'次の GitHub リポジトリを、「{NEEDS[x]}」ことをしたい会社の担当者に、その目的のための道具として勧められますか。\n'
                     '主な目的が違うもの、道具ではないもの（リンクの一覧・学習の資料・手引き）は「いいえ」です。\n'
                     '出力は JSON だけ: {"ok": true または false}\n\n' + src[:3000])
                if ask(p).get('ok') is True:
                    keep.append(x)
            e['needs'] = keep
            e['vh'] = VH
        except Exception as ex:  # noqa: BLE001
            print('gemma失敗', r['slug'], ex, file=sys.stderr)
            fail += 1
            continue
        cache[r['slug']] = e
        done += 1
        if done % 20 == 0:
            json.dump(cache, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            print(f'  {done}件', flush=True)
    json.dump(cache, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    cnt = {}
    for v in cache.values():
        for x in v['needs']:
            cnt[x] = cnt.get(x, 0) + 1
    print(f'agent-needs: 判定 {done}・失敗 {fail}・全 {len(cache)} 件 / ' + '・'.join(f'{k} {cnt.get(k, 0)}' for k in NEEDS))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
