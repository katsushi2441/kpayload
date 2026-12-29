#!/usr/bin/env bash
# exbridge.jp/news/（ニュースと国会の記録カード）を作り直して、変わったファイルだけ送る。
# xb4g/giin/scripts/x_reply_jobs.py が毎時の返信候補のあとに呼ぶ（kdeck の worker は PATH に nvm が無いので node を直に足す）。
set -uo pipefail
export PATH="/home/kojima/.nvm/versions/node/v20.20.2/bin:$PATH"
cd /home/kojima/work/kpayload
/usr/bin/python3 /home/kojima/work/xb4g/giin/scripts/news_cards.py --export || exit 1
npx tsx scripts/build-news.ts || exit 1
set -a; . /home/kojima/work/aixec/.env; set +a
bash scripts/deploy.sh news
# Kurage App Store の「AI・IT・DXニュース」と「業務の制度ニュース」のデータも作り直して送る（2026-11-07）
/usr/bin/python3 /home/kojima/work/kappstore/scripts/build_news_data.py --deploy || true
# Kurage AIエージェント開発トラッカー（exbridge.jp/agent/・2026-11-07）。1日1回だけ（その日の★の記録がまだ無いときに作り直す）
if [ ! -f "data/agent/stars/$(TZ=Asia/Tokyo date +%F).json" ]; then
  # agent-needs.py は新しく載った OSS だけを困りごとの区分に振り分ける（gemma4・2026-12-29）。失敗してもページは作る
  # agent-news.py は Hacker News の話題を1件1ページ分にまとめる（gemma4・2026-12-29）。まとめたものは作り直さない
  /usr/bin/python3 scripts/agent-fetch.py && { /usr/bin/python3 scripts/agent-needs.py || true; } && { /usr/bin/python3 scripts/agent-news.py || true; } && npx tsx scripts/build-agent.ts && bash scripts/deploy.sh agent || true
fi
# Kurage 悪用された脆弱性トラッカー（exbridge.jp/vuln/・2026-12-21）。CISA KEV は毎日のように追加されるので1日1回取り込み直す。
# 説明の日本語訳（gemma4・1件10秒前後）に時間がかかるので、毎時の処理を止めないよう裏で回し、flock で重ねない。
# 1日に訳すのは300件まで（訳の無いものは英語だけで出る）。その日の実行は outputs/vuln_last_run.txt に日付を書いて覚える。
TODAY_JST=$(TZ=Asia/Tokyo date +%F)
if [ "$(cat outputs/vuln_last_run.txt 2>/dev/null)" != "$TODAY_JST" ]; then
  echo "$TODAY_JST" > outputs/vuln_last_run.txt
  setsid nohup bash -c 'flock -n 9 || exit 0; /usr/bin/python3 scripts/vuln-fetch.py --ja-limit 300 && npx tsx scripts/build-vuln.ts && bash scripts/deploy.sh vuln' \
    9>outputs/vuln_refresh.lock > outputs/vuln_refresh.log 2>&1 < /dev/null &
fi
