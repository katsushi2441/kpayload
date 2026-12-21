# システム外注の疑問Q&A（https://exbridge.jp/vendor-qa/）の作り

2026-12-22 利用者決定：パス `/vendor-qa/`・表示名「システム外注の疑問Q&A」（変えない）。疑問1つにつき1ページ。読み手は、外注先（システム開発会社・ソフトハウス・IT ベンダー）に不満や疑問を持つ中小企業のシステム担当者（ひとり情シス・総務の兼任など）。

- 中身：`data/vendor-qa/qa.json`（問い・短い答え・根拠・まずやること・送る文の例・関連・出典）
- 組み立て：`scripts/build-vendor-qa.ts` → `/home/kojima/work/exbridge_jp/vendor-qa/{index.html, q/<slug>.html, sitemap.xml}`
- 画像：`outputs/vendor-qa-ogp-specs.json` → `scripts/make_vendor_qa_ogp.py` → `exbridge_jp/images/vendor-qa/`
- 配置：`bash scripts/deploy.sh vendor-qa`（/vuln/ と同じ put_changed.py）
- 材料：`materials/01_jobun.md`（e-Gov で取った条文・厚労省の疑義応答集・IPA）、`materials/02_nayami.md`（問いの元にした公開の悩み）。判例・公取委の数字は本『ITベンダーへの不満と交渉術』の materials/02_saiban.md・01_theme.md にあるものだけを使う。

## 決まり
- 条文番号・判例・報告書は、上の材料か一次資料で確かめたものだけ。推測で番号を書かない。
- 判例は裁判所と日付で書き、会社名は出さない（特定の会社を悪く書かないため）。
- 「15%」など保守料率・相場の数字は書かない（公的な根拠がない）。
- 当社のお客様の事例は、本の原稿にある「Oracle に ODBC で参照するだけでも保守できないと言われた」件だけ。会社名・業種は書かない。
- FAQPage は、画面に出している問い（h1）と短い答えにだけ付ける。
- 紹介文・OGP・説明文に変わる数（問いの数・価格）を書かない。

## 30問（区分・問い・狙う検索語・その語の月の検索数＝googleads/outputs/vendor_fuman_kw_volume.json）

### 契約
1. ukeoi-junin-chigai｜請負と準委任の違いは？システム開発の契約はどちらで結ぶべきか｜請負 準委任 違い 1,900
2. ses-keiyaku｜SES契約とは？請負・派遣との違いと、発注側が気をつけること｜SES 契約 720
3. jutaku-kaihatsu-keiyakusho｜受託開発を頼むとき、契約書で必ず決めておくことは？｜受託開発 1,300／システム開発 契約書 70
4. keiyaku-futekigo-kenshu｜検収のあとに不具合が見つかった。契約不適合責任で直してもらえるか｜契約不適合責任 システム 10／瑕疵担保 システム 10
5. shiyou-henkou-tsuika-hiyou｜仕様変更の追加費用は払わなければならないか｜仕様変更 追加費用 10
6. kaihatsu-shippai-sekinin｜開発が遅れた・失敗した。責任はベンダーだけにあるのか｜システム開発 失敗 70／システム開発 訴訟 50

### 費用
7. kaihatsu-hiyou-souba｜システム開発の費用に相場はあるのか｜システム開発 費用 相場 110
8. mitsumori-kurabekata｜見積はどう比べればよいか。小さな改修に高い見積が来たら｜システム改修 費用 50
9. data-ikou-hiyou｜データ移行に高額な費用を求められた・移行を断られた｜基幹システム 入れ替え 30

### 保守
10. hoshu-ryou-kimarikata｜保守料はどう決まるのか。「開発費の15%」に根拠はあるか｜保守費用 相場 30／システム保守 相場 20
11. hoshu-keiyaku-kaiyaku｜保守契約は解約できるか。何も起きていないのに払い続けている｜保守契約 解約 10
12. hoshu-ryou-neage｜保守料の値上げを知らされた。どう返せばよいか｜保守料 相場 10
13. odbc-hoshu-taishougai｜「データベースに ODBC でつなぐと保守の対象外」と言われた｜ベンダーロックイン 対策 50（当社のお客様の事例）
14. eol-taiou｜サポート終了（EOL）の知らせが来た。何から手をつけるか｜EOL 対応 480
15. hoshu-kaiyaku-source｜保守契約を解約したら、ソースコードはもらえるか｜ソースコード 納品 10

### ソースコードと著作権
16. source-chosakuken｜外注で作ったシステムのソースコードの著作権は誰のものか｜ソースコード 開示 10
17. source-hikiwatashi｜ソースコードを渡してもらえない。「契約書にない」と言われた｜ソースコード 開示 10
18. jisha-kaishu｜著作権がベンダーにあるシステムを、自社や別の会社が直してよいか｜ソースコード 開示 10
19. escrow｜パッケージでソースコードがもらえない。ソフトウェア・エスクローとは｜ベンダーロックイン 対策 50
20. data-kenri｜基幹システムのデータは誰のものか。形式を「企業秘密」と言われた｜ベンダーロックイン 対策 50

### 引き継ぎ
21. vendor-lockin｜ベンダーロックインとは？中小企業が抜け出す順番｜ベンダーロックイン 2,900
22. tasha-hikitsugi｜開発会社を替えて、他社に引き継ぎたい。何を用意するか｜システム引き継ぎ 40／ベンダー変更 20
23. tousan-renraku-torenai｜開発会社と連絡が取れない・倒産した。システムはどうなるか｜システム引き継ぎ 40
24. domain-server-meigi｜ドメインやサーバーが制作会社の名義のまま。取り戻すには｜（0。悩みの声が多いので入れる）
25. access-excel-zokujinka｜Access や Excel マクロが属人化している。どう引き継ぐか｜Access 移行 30
26. shiyousho-nai｜設計書も仕様書もない古いシステムをどうするか｜レガシーシステム 移行 20／ドキュメントがない 10

### 体制
27. hitori-joushisu｜ひとり情シスは、外注先とどう付き合えばよいか｜ひとり情シス 590
28. joushisu-gaichuu｜情シスの仕事を外注するとき、何を任せて何を社内に残すか｜情シス 外注 170／内製化 メリット 110
29. youken-teigi-rfp｜要件定義書・RFP はどう書けばよいか｜要件定義 書き方 140／RFP 書き方 140
30. softhouse-jutaku-sier｜ソフトハウス・受託開発会社・SIer の違いは。中小企業はどこに頼むか｜ソフトハウス 720

「不満」「高い」を含む言い方は検索がほぼ0なので、題名・見出しは担当者が打つ用語（請負・準委任・SES・EOL・要件定義・RFP・ベンダーロックイン・ひとり情シス）に寄せた。
