# 業務のエクセル表（https://exbridge.jp/excel/）の作りと、残りの業務の足し方

2026-12-22 利用者決定：パス `/excel/`・表示名「業務のエクセル表（テンプレートと作り方）」（変えない）。1業務1ページ・26業務（slug も利用者決定・変えない）。
読み手は「◯◯ エクセル」「◯◯表 テンプレート」で調べる中小企業の担当者。実際に使える xlsx と作り方を渡し、エクセルの限界に当たった人を
Kurage App Store の業務アプリと業務システム開発（gyomu-system-kaihatsu.html・contact.php?topic=system）の相談につなぐ。

最初に公開したのは見本の3業務（請求書・出勤簿・シフト表）。**残り23業務は、このファイルの手順どおりに1業務ずつ足す。**
同じ品質にするため、先に公開済みの3つ（`data/excel/pages.json` の pages と `scripts/excel_books/seikyusho.py`・`shukkinbo.py`・`shift.py`）を読んでから書くこと。

## ファイルと流れ

| 役割 | 場所 |
|---|---|
| ページの文（正本） | `data/excel/pages.json`（`list`=26業務、`groups`=一覧の区分、`sources`=出典、`pages`=公開する業務の中身） |
| 根拠の写し | `materials/01_jobun.md`（e-Gov 法令API で取った条文）・`materials/02_koteki_shiryou.md`（国税庁・厚労省の資料の抜き書き） |
| xlsx を作る | `scripts/excel_books/<slug>.py`（`build()` と `CHECKS`）・共通部品 `scripts/excel_books/common.py` |
| xlsx の生成・検算・画像 | `scripts/make_excel_files.py [slug]` → `exbridge_jp/excel/files/<slug>.xlsx`・`exbridge_jp/excel/img/<slug>.png`・`outputs/excel-check.json` |
| ページの組み立て | `scripts/build-excel.ts` → `exbridge_jp/excel/{index.html,<slug>.html,sitemap.xml}`・`outputs/excel-ogp-specs.json` |
| OGP 画像 | `scripts/make_excel_ogp.py` → `exbridge_jp/images/excel/<slug>.png`（検索キーワードを一番大きく） |
| 点検 | `scripts/check_excel.py [--live]` → `outputs/excel-check-pages.json` |
| 配置 | `bash scripts/deploy.sh excel`（put_changed.py で変わったファイルだけ、1接続ずつ。heteml は接続を重ねると遮断される） |

URL: ページ `https://exbridge.jp/excel/<slug>.html`、xlsx `https://exbridge.jp/excel/files/<slug>.xlsx`、表の画像 `https://exbridge.jp/excel/img/<slug>.png`。
一覧 `/excel/` は **公開済み（pages.json にあり、xlsx と画像がある）業務だけ** を区分ごとに並べる。まだの業務はリンクも名前も出さない（build が自動で外す）。
件数（「公開中 ◯業務」）は build が数えて出す。手書きの紹介文・題名・meta・OGP に数を書かない。

## 26業務（slug・一覧の区分・検索語の節）

検索語は `googleads/outputs/excel_series_kw_20261222.txt`（キーワードプランナー・月間・競合）。題名・見出し・`kw` は各節の上位語に合わせる。
「無料」を含む語は検索数が多くても題名・本文に使わない（build が「無料」を見つけると止まる）。

| slug | 業務 | 区分 | 検索語の節（## 種:） | 公開 2026-12-22 |
|---|---|---|---|---|
| seikyusho | 請求書 | お金・帳票 | 請求書 エクセル | 公開 2026-12-22 |
| shukkinbo | 出勤簿 | 勤怠・人 | 出勤簿 エクセル | 公開 2026-12-22 |
| shift | シフト表 | 勤怠・人 | シフト表 エクセル | 公開 2026-12-22 |
| schedule | スケジュール表 | 仕事の管理 | スケジュール管理 エクセル | 公開 2026-12-22 |
| mitsumorisho | 見積書 | お金・帳票 | 見積書 エクセル | 公開 2026-12-22 |
| task | タスク管理 | 仕事の管理 | タスク管理 エクセル | 公開 2026-12-22 |
| kintai | 勤怠管理 | 勤怠・人 | 勤怠管理 エクセル（「勤務時間 計算 エクセル」もここ） | 公開 2026-12-22 |
| kyuyo | 給与計算 | 勤怠・人 | 給与計算 エクセル | 公開 2026-12-22 |
| shinchoku | 進捗管理 | 仕事の管理 | 進捗管理 エクセル | 公開 2026-12-22 |
| uriage | 売上管理 | お金・帳票 | 売上管理 エクセル | 公開 2026-12-22 |
| kokyaku | 顧客管理 | モノ・台帳 | 顧客管理 エクセル | 公開 2026-12-22 |
| nippo | 日報 | 仕事の管理 | 日報 エクセル | 公開 2026-12-22 |
| yukyu | 有給管理 | 勤怠・人 | 有給管理 エクセル | 公開 2026-12-22 |
| hacchusho | 発注書 | お金・帳票 | 発注書 エクセル | 公開 2026-12-22 |
| nouhinsho | 納品書 | お金・帳票 | 納品書 エクセル | 公開 2026-12-22 |
| tanaoroshi | 棚卸表 | モノ・台帳 | 棚卸 エクセル | 公開 2026-12-22 |
| koutei | 工程表 | 仕事の管理 | 工程管理 エクセル | 公開 2026-12-22 |
| meishi | 名刺管理 | モノ・台帳 | 名刺管理 エクセル | 公開 2026-12-22 |
| bihin | 備品管理 | モノ・台帳 | 備品管理 エクセル | 公開 2026-12-22 |
| seisan | 生産管理 | モノ・台帳 | 生産管理 エクセル | 公開 2026-12-22 |
| genka | 原価計算 | お金・帳票 | 原価計算 エクセル | 公開 2026-12-22 |
| kouji-daicho | 工事台帳 | 仕事の管理 | 工事台帳 エクセル | 公開 2026-12-22 |
| anken | 案件管理 | 仕事の管理 | 案件管理 エクセル | 公開 2026-12-22 |
| keihi | 経費精算 | お金・帳票 | 経費精算 エクセル | 公開 2026-12-22 |
| tenken | 点検表 | モノ・台帳 | 点検表 エクセル | 公開 2026-12-22 |
| nyukin | 入金管理 | お金・帳票 | 入金管理 エクセル | 公開 2026-12-22 |

公開したら、この表の「状態」を「公開 日付」に直す。区分を変えたいときは pages.json の `groups` を直す。

## 1業務を足す手順（この順で・飛ばさない）

1. **検索語を読む**: 上の節の上位語から、`title`（全角32字以内）・`h1`（「◯◯のテンプレート（エクセル）と作り方」の形）・`ogTitle`（例「見積書 テンプレート エクセル」・OGP に一番大きく出る）・`kw`（語と月間の数・2〜3語）を決める。
2. **Kurage App Store を調べる**: `curl -s https://kappstore.exbridge.jp/catalog.json` の `products` から、その業務の製品を **名前と summary を読んで** 探す（status が available のものだけ）。
   あるものだけ `kapp` に id・label・why（summary に書いてあることだけ）で入れる。無ければ `kapp` は空にして `kappNote` に「◯◯の専用の製品は、いまの店にはありません。」と書く。
   2026-12-22 に見つけた候補（使う前に必ず catalog.json で今も販売中か確かめる）:
   見積書 ab68ca1cf490658b（Kurage Order Desk）／発注書 88acc4be142bd444（Kurage Web Order）／経費精算 451bb918b086a41f（Kurage 経費精算）／点検表 5fa4d3eefd3be9c8（Kurage 点検）・72da437104c8ba49（法定点検台帳）／
   名刺管理 4679d4cf90699580（kaima）／日報 f6fab083d826739f（Kurage CRM Agent）／顧客管理 0931d2dfecffc022（テレアポCRM・SFA）・105556250f6cfa8d（NocoDB 導入キット）／
   案件管理 63000166082c7a26（Kurage Deal Desk）・b3654ce58ec539b3（Leantime キット）／備品管理 105556250f6cfa8d（NocoDB 導入キット）／勤怠管理 f0f56c6e4da881be（Kurage Kintai）／
   入金管理 15abb025dc2ee4f6（kbilling・入金の確認まで）／棚卸表 f5b6e025d5205bc7 は危険物の指定数量台帳なので、一般の棚卸には使わない。給与・有給・工程・生産・原価・工事台帳・売上・進捗・タスク・スケジュールは 2026-12-22 時点で該当なし（もう一度確かめる）。
   exbridge.jp の自社の LP（`own`）は、あるものだけ（例: seikyusho-system.html・kintai-kao-ninsho.html・web-order.html・fax-ai-ocr.html）。ファイルが exbridge_jp にあって本番 200 のものに限る。
3. **法令を確かめる**（法令が関わる業務だけ）: 条文は e-Gov 法令API で取って `materials/01_jobun.md` に足し、公的資料は本文を開いて `materials/02_koteki_shiryou.md` に抜き書きしてから書く。分からないことは書かない。
   ページの出典は `sources` のキーだけ（外部 URL は公的機関だけ。会計ソフトの会社や解説サイトは出典にしない）。新しい出典は `sources` に足す。
   すでに確かめてある要点（そのまま使ってよい）:
   - 有給管理: 年次有給休暇管理簿（時季・日数・基準日を労働者ごと）を作り、期間中と満了後5年間保存（労基則第24条の7）。附則第71条で当分の間は3年間。
   - 給与計算・勤怠: 賃金台帳（労基法第108条・労基則第54条の記入事項）。労働時間の記録の保存は第109条で5年・附則第143条で当分の間3年。起算日は労基則第56条。割増賃金は第37条。
   - 見積書・納品書・発注書: 適格請求書の記載事項は、書類の名前を問わず、そろえば納品書もインボイスになる（国税庁「インボイス制度について」）。
   - 工事台帳・原価計算・給与の税額・社会保険料率など、数字や様式が毎年変わるものは、表に固定の率を書き込まず、入力欄にして「最新の率は◯◯（公的機関）で確かめる」と書く。
4. **xlsx を作る**: `scripts/excel_books/<slug>.py` に `build()` と `CHECKS` を書く（見本は seikyusho.py）。
   - 決まり: openpyxl・マクロなし・`common.py` の色（入力＝薄い黄色 IN、数式＝薄い水色 CALC、見出し＝緑 HEAD）・`a4()` で印刷範囲と A4 1ページ・列幅・入力規則（一覧から選ぶ・範囲）・記入例の行・2枚目に `howto_sheet()` の「使い方」・最後に `finish()`。
   - 数式は Excel と LibreOffice の両方で同じ結果になるものだけ（TEXT の曜日書式のように言語設定で変わるものは避け、CHOOSE(WEEKDAY()) などにする）。
   - `CHECKS` に記入例から期待値を手で計算して書く（合計・税・時間・件数など、数式のある欄は全部の種類を1つ以上）。時刻・時間は日の割合（1時間＝1/24）。
   - `/usr/bin/python3 scripts/make_excel_files.py <slug>` → 「不一致 0」になるまで直す。エラー値（#VALUE! など）も失敗になる。`exbridge_jp/excel/img/<slug>.png` を目で見て、文字が切れていないか・1ページに収まっているかを確かめる。
5. **ページの文を書く**: `pages.json` の `pages` に1件足す。項目は公開済みの3つと同じ（`answer` 2〜3文で「何が入った表か・どう使うか」＋「下のボタンからダウンロードできます。」、`inside`、`columns`、`formulas`（シートの実際の式をそのまま）、`tips`、`law`（任意）、`pitfalls`、`switch`、`kapp`、`kappNote`（任意）、`own`（任意）、`faq`（2〜5問・画面と構造化データに同じものが出る）、`related`（26業務の slug。未公開は自動で外れる）、`ogChips`（3つ・数字は書かない））。
6. **組み立てと点検**: `npx tsx scripts/build-excel.ts` → `/usr/bin/python3 scripts/make_excel_ogp.py` → `/usr/bin/python3 scripts/check_excel.py`（問題あり 0）。
7. **配置**: `set -a; . /home/kojima/work/aixec/.env; set +a; bash scripts/deploy.sh excel` → `/usr/bin/python3 scripts/check_excel.py --live`（問題あり 0。xlsx の 200 と中身、リンク先の 200、360px も見る）。
8. **索引**: kindex の `kindex_push` に新しいページの URL と `/excel/`・`/excel/sitemap.xml` を送る（IndexNow）。サイトマップの登録は済んでいるので送り直さなくてよい（`kindex_sitemaps` で取得されているかだけ見る）。
9. **commit/push**: kpayload（pages.json・excel_books/<slug>.py・PLAN.md の状態）と exbridge_jp（excel/ と images/excel/ のその業務のファイルだけ。exbridge_jp には他の作業の未コミットが大量にあるので `git add` はパスを指定する）。

## 文の決まり（3つの見本と同じ）

- 事実だけ。効果の数字・事例を作らない（「◯時間短縮」「◯%削減」など書かない）。他社をけなさない。
- 「無料」を売り文句にしない（「ダウンロードできます」）。手書きの紹介文・題名・meta・OGP に変わる数（ページ数・件数・価格）を書かない。
- AI っぽい言い回し（短い断定の連打、同じことの言い換えの繰り返し）を避け、人が口で説明する長さで書く。
- 「システムに替える目安」は状況で書く（「〜しているとき」）。数字の閾値（「10人を超えたら」など）を作らない。
- 当社への入口は、Kurage App Store の実在する製品・自社 LP・業務システム開発・お問い合わせ（`contact.php?topic=system`）だけ。自社リンクの計測は `#ref=excel-<slug>-◯◯`（build が付ける）。
- ページは noindex にしない（製品・デモと同じく検索に載せる）。

## 一度だけやったこと（2026-12-22・やり直さない）

- `exbridge_jp/sitemap.xml`（サイトマップ索引）と `robots.txt` に `/excel/sitemap.xml` を追加。Search Console にサイトマップを送信（kindex_sitemap_submit）。
- `exbridge_jp/llms.txt` の Content Directories に1行。
- 入口のリンク: `gyomu-system-kaihatsu.html` の「あわせて読む」（生成元 `exbridge_jp/scripts/build_ordermade_lp.py` にも同じ行）。ページのフッターに「エクセル管理の限界」（/helpdesk/excel-genkai.html）と /vendor-qa/。


## 2026-12-22 残り23業務の公開
3つの作業で並行して作り、`data/excel/pending/<slug>.json` に置いたものを親が pages.json にまとめた（pending は削除）。出典の別名 egov_denchoho は egov_denchou にそろえた。`make_excel_files.py` は全業務を1回で流す（excel-check.json は実行のたびに上書きされるため。並行で動かすなら LibreOffice のプロファイルを分ける）。
気づいた点（直していない）: common.py の merge() は1セル（"A22" 等）を渡すとエラー／list_validation に「エラーを出さない」指定が無い。
