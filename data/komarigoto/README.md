# 困りごとのページの原稿（2026-12-29）

1ファイル1ページ。`site` が `agent` なら exbridge.jp/agent/q/<slug>.html（build-agent.ts）、
`solution` なら exbridge.jp/solution/q/<slug>.html（build-komarigoto.ts）に出る。

題材は知恵袋と X で実際に聞かれている言い方から選んだ（kgrowth/scripts/komarigoto_collect.py）。
知恵袋や X の文は写さない・元の投稿へリンクしない。

## 形（JSON）
- slug, site, title（問いの形）, subtitle（｜の後ろ）, need（agent のとき /agent/n/<need>.html とつなぐ区分。無ければ null）
- answer: 冒頭の答え 2〜3文。最初の文で結論を言い切る
- situation: どんな場面で困るか 1段落
- options: やり方 3〜4個 {name, how, fit, watch}
- extra: {title, items[]} か null（ひな形・目安など）
- checks: 始める前に確かめること 3〜5個
- ours: 当社でできること 1〜2文 / links: [[文言, URL]]（自社のページだけ）
- faq: [{q, a}] 3〜4個（本文に見える形で出すので FAQPage の構造化データに入れてよい）
- sources: [[名前, URL]]（公的機関・提供元の公式ページ。開いて中身を確かめたもの）
- checked: 原稿を確かめた日（YYYY-MM-DD）
