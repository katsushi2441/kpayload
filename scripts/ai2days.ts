/**
 * 「2日(8時間)でエンジニアと一緒につくる AI業務システム」（kappstore.exbridge.jp/ai-2days）への誘導枠（2026-12-04）。
 * ユーザー指示「/oss/ /saas/ /it-news/ とか、自社のコンテンツからリンクを増やして。２日でつくるシリーズへ。キャッチーなバナー画像も必要かも」。
 *
 * /oss/（build-static）・/saas/（build-saas）・/ai-system/（build-aisystem）で共用する。回の一覧と分野→回の対応はここ1か所。
 * バナーは kappstore/scripts/make_2days_banner.py で作る（横長 1200x400・スマホ 720x600）。回を足したら EPISODES とバナーの両方を直す。
 * 計測は #ref=<ref>（?ref= は Google が別URLとして拾うので使わない）。価格は画像の中だけ（見出しの文には書かない）。
 */
export type Ai2daysEpisode = { slug: string; label: string; product: string }

export const AI2DAYS_EPISODES: Ai2daysEpisode[] = [
  { slug: 'bi', label: 'BIツール・売上分析', product: 'Kurage BI Base' },
  { slug: 'weborder', label: '受発注システム', product: 'Kurage Web Order' },
  { slug: 'ocr', label: 'AI-OCR', product: 'Kurage OCR Work' },
  { slug: 'orderdesk', label: '見積管理システム', product: 'Kurage Order Desk' },
  { slug: 'aimom', label: 'AI議事録', product: 'Kurage AI MOM' },
  { slug: 'chatbot', label: 'AIチャットボット', product: 'Kurage Light ChatBot' },
  { slug: 'kintai', label: '勤怠管理システム', product: 'Kurage Kintai' },
  { slug: 'crm', label: '顧客管理システム', product: 'Kurage CRM Agent' },
  { slug: 'mail', label: 'AIタスク管理（メール）', product: 'Kurage AI Mail' },
  { slug: 'line', label: 'LINE CRM', product: 'Kurage LINE CRM' },
  { slug: 'pricebook', label: '価格管理・掛け率の点検', product: 'Kurage Price Book' },
  { slug: 'memo', label: '共有メモ', product: 'Kurage Memo' },
  { slug: 'vibecart', label: 'ECサイト構築', product: 'Kurage Vibe-Cart' },
  { slug: 'dbagent', label: '会員管理・台帳', product: 'Kurage DB Agent' },
  { slug: 'shoken', label: '商圏分析', product: 'Kurage 商圏分析' },
  { slug: 'groupware', label: 'グループウェア', product: 'Kurage Vibe Groupware' },
  { slug: 'fileshare', label: '大容量ファイル送信', product: 'Kurage ファイル共有' },
  { slug: 'reserve', label: '予約システム', product: 'Kurage 予約・受付' },
  { slug: 'teleapo', label: 'SFA・テレアポ', product: 'Kurage テレアポCRM・SFA' },
  { slug: 'dealdesk', label: '案件管理', product: 'Kurage Deal Desk' },
  { slug: 'hrpost', label: '引き継ぎ書', product: 'Kurage HR Post' },
  { slug: 'architect', label: '要件定義書', product: 'Kurage Architect' },
  { slug: 'mention', label: 'AIO対策', product: 'Kurage AI言及トラッカー' },
  { slug: 'track', label: 'SEO診断', product: 'Kurage Track & GEO & SEO' },
  { slug: 'survey', label: 'アンケート', product: 'Kurage お客様アンケート' },
  { slug: 'kirinuki', label: '切り抜き動画', product: 'Kurage 切り抜き' },
  { slug: 'callai', label: '電話のAI分析', product: 'Kurage 通話AI分析' },
  { slug: 'adsai', label: 'Google広告の日報', product: 'Kurage 広告AI分析' },
  { slug: 'seccheck', label: 'ホームページの守りの診断', product: 'Kurage Security Check' },
  { slug: 'secwatch', label: 'ホームページ改ざん検知', product: 'Kurage Security Watch' },
  { slug: 'torihiki', label: 'インボイス確認', product: 'Kurage 取引先チェック' },
  { slug: 'toriteki', label: '取適法', product: 'Kurage 取適法チェック' },
  { slug: 'chingin', label: '最低賃金', product: 'Kurage 最低賃金・賃上げ助成金チェック' },
  { slug: 'seido', label: '法改正', product: 'Kurage 経営者の制度カレンダー' },
  { slug: 'hojokin', label: '補助金', product: 'Kurage 補助金ナビ' },
  { slug: 'nyusatsu', label: '入札情報', product: 'Kurage 入札情報ナビ' },
  { slug: 'kensetsu', label: '建設業許可', product: 'Kurage 建設業許可 期限管理' },
  { slug: 'hourei', label: '法令チェック', product: 'Kurage 法令チェックシートAI' },
  { slug: 'adcheck', label: '広告表現', product: 'Kurage 広告表現チェック' },
  { slug: 'shinsei', label: '申請書', product: 'Kurage 申請書記入アシスト' },
  { slug: 'hoikuen', label: '保育園', product: 'Kurage 勤怠 保育園版' },
  { slug: 'jusetsu', label: '重説', product: 'Kurage 重説 災害項目チェック' },
  { slug: 'toshi', label: '用途地域', product: 'Kurage 都市計画ナビ' },
  { slug: 'bousai', label: '防災', product: 'Kurage 防災AIチャット' },
  { slug: 'aftercare', label: '死亡後の手続き', product: 'Kurage AfterCare Navi' },
  { slug: 'kaigo', label: '要介護認定', product: 'Kurage 要介護認定ナビ' },
  { slug: 'nisa', label: 'NISA', product: 'Kurage NISA 枠計算・試算' },
  { slug: 'shuro', label: '就労支援', product: 'Kurage 就労継続支援ナビ' },
  { slug: 'chinjo', label: '議員事務所', product: 'Kurage 陳情・名簿' },
  { slug: 'goui', label: '合意形成', product: 'Kurage 合意形成AI（合意点マップ）' },
]

/** 分野（/oss/ のカテゴリ・/saas/ の分類の言葉）→ いちばん近い回。無ければ一覧へ */
const CATEGORY_TO_EPISODE: Record<string, string> = {
  analytics: 'bi', finance: 'bi', accounting: 'bi', database: 'bi', bi: 'bi',
  inventory: 'weborder', commerce: 'weborder', pos: 'weborder', lowcode: 'weborder', ec: 'weborder',
  dms: 'ocr', office: 'ocr', ocr: 'ocr',
  project: 'mail', notes: 'mail', groupware: 'groupware', mail: 'mail',
  meeting: 'aimom',
  knowledge: 'chatbot', support: 'chatbot', helpdesk: 'chatbot', chat: 'chatbot',
  hr: 'kintai', kintai: 'kintai',
  crm: 'crm', sales: 'crm',
  pricing: 'pricebook', price: 'pricebook', pricebook: 'pricebook',
  marketing: 'line', booking: 'reserve', forum: 'line', survey: 'line', line: 'line',
  aimom: 'aimom', chatbot: 'chatbot', weborder: 'weborder', orderdesk: 'orderdesk',
  esign: 'orderdesk', quote: 'orderdesk', contract: 'orderdesk', construction: 'orderdesk',
  // /saas/ の分類
  attendance: 'kintai', childcare: 'kintai', care: 'kintai', expense: 'ocr', beauty: 'line', telephony: 'line', realestate: 'crm',
}

const BASE = 'https://kappstore.exbridge.jp'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function ai2daysEpisodeFor(category?: string): Ai2daysEpisode | undefined {
  const slug = category ? CATEGORY_TO_EPISODE[category] : undefined
  return slug ? AI2DAYS_EPISODES.find((e) => e.slug === slug) : undefined
}

/**
 * バナー＋（分野に合う回があれば）その回へのボタン＋全回のリンク。
 * ref は #ref= に入れる（例: oss-2days-<slug>）。外側の見た目は各サイトの CSS に頼らない（どのサイトでも崩れないよう style を直書き）。
 */
export function ai2daysPanel(ref: string, category?: string, topic?: string): string {
  const ep = ai2daysEpisodeFor(category)
  const r = esc(ref)
  const href = ep ? `${BASE}/ai-2days-${ep.slug}#ref=${r}` : `${BASE}/ai-2days#ref=${r}`
  const lead = ep
    ? `${topic ? esc(topic) + 'のような' : ''}${esc(ep.label)}を、御社のデータで。当社の ${esc(ep.product)} のソースコードを土台に、エンジニアが AI に指示を出しながら、1日4時間×2日で目の前でつくります。`
    : `${topic ? esc(topic) + 'を調べている方へ。' : ''}BIツール・受発注・AI-OCR・顧客管理・LINE CRM など、作るものが決まった${AI2DAYS_EPISODES.length}種類から選び、当社の業務システムのソースコードを土台に、エンジニアと一緒に2日でつくります。`
  // 回が増えても枠が長くならないよう、チップは合う回＋最初の10回まで（残りは一覧で）
  const chipEps = [...(ep ? [ep] : []), ...AI2DAYS_EPISODES.filter((e) => e !== ep)].slice(0, 11)
  const chips = chipEps.map((e) => `<a href="${BASE}/ai-2days-${e.slug}#ref=${r}" style="display:inline-block;margin:0 6px 6px 0;padding:4px 11px;border:1px solid #bfe4de;border-radius:999px;background:#fff;color:#0a5f58;font-size:13px;font-weight:700;text-decoration:none">${esc(e.label)}</a>`).join('')
  return `<section class="ai2days-panel" style="margin:18px 0;padding:14px;border:2px solid #0a8f85;border-radius:14px;background:#f2fbf9;overflow-wrap:anywhere">`
    + `<a href="${href}" style="display:block;border-radius:10px;overflow:hidden;margin:0 0 12px"><picture><source media="(max-width:640px)" srcset="${BASE}/assets/og/ai-2days-banner-sp.png" width="720" height="600"><img src="${BASE}/assets/og/ai-2days-banner.png" alt="AI業務システムを、2日で。エンジニアと一緒に目の前でつくる（2日(8時間)でエンジニアと一緒につくる AI業務システム）" width="1200" height="400" loading="lazy" style="display:block;width:100%;height:auto"></picture></a>`
    + `<p style="margin:0 0 4px;font-size:12px;font-weight:800;letter-spacing:.06em;color:#0a8f85">経営者向け・愛知県内</p>`
    + `<h2 style="margin:0 0 8px;font-size:20px;line-height:1.5">${ep ? `${esc(ep.label)}を、エンジニアと一緒に2日でつくる` : '2日(8時間)でエンジニアと一緒につくる AI業務システム'}</h2>`
    + `<p style="margin:0 0 12px;line-height:1.8">${lead}ソースコードは御社に残ります。</p>`
    + `<p style="margin:0 0 12px"><a href="${href}" style="display:inline-block;padding:10px 16px;border-radius:10px;background:#0a8f85;color:#fff;font-weight:800;text-decoration:none">${ep ? `${esc(ep.label)}を2日でつくる（第${AI2DAYS_EPISODES.indexOf(ep) + 1}弾）` : `${AI2DAYS_EPISODES.length}種類の一覧を見る`}</a>${ep ? ` <a href="${BASE}/ai-2days#ref=${r}" style="display:inline-block;margin-left:6px;padding:8px 14px;border:2px solid #0a8f85;border-radius:10px;color:#0a8f85;background:#fff;font-weight:800;text-decoration:none">${AI2DAYS_EPISODES.length}種類の一覧</a>` : ''}</p>`
    + `<div>${chips}${AI2DAYS_EPISODES.length > chipEps.length ? `<a href="${BASE}/ai-2days#ref=${r}" style="display:inline-block;margin:0 6px 6px 0;padding:4px 11px;color:#0a5f58;font-size:13px;font-weight:700">ほか${AI2DAYS_EPISODES.length - chipEps.length}種類 →</a>` : ''}</div></section>`
}

/** 記事の題名・タグの語から近い回を選ぶ（ainews/theme/php/ai2days.php の ai2d_pick と同じ規則）。無ければ undefined */
const TEXT_TO_EPISODE: Array<[RegExp, string]> = [
  [/合意形成|合意点|意見募集|パブリックコメント/iu, 'goui'],
  [/後援会|陳情|議員事務所|支持者名簿/iu, 'chinjo'],
  [/就労継続支援|就労移行|就労定着|障害福祉/iu, 'shuro'],
  [/NISA|ニーサ|つみたて投資枠|成長投資枠/iu, 'nisa'],
  [/要介護認定|認定調査|ケアマネ|居宅介護支援/iu, 'kaigo'],
  [/亡くなった後|死亡後の手続き|葬儀社|相続登記|相続放棄/iu, 'aftercare'],
  [/防災|避難情報|警戒レベル|キキクル/iu, 'bousai'],
  [/用途地域|都市計画|建ぺい率|容積率/iu, 'toshi'],
  [/重要事項説明|重説|宅建業/iu, 'jusetsu'],
  [/保育士|保育園|保育所|配置基準|こども園/iu, 'hoikuen'],
  [/申請書|書類の記入|記入例/iu, 'shinsei'],
  [/広告表現|景品表示法|景表法|不当表示|優良誤認|有利誤認/iu, 'adcheck'],
  [/法令チェック|法令の洗い出し|プライバシーマーク|(?<![A-Za-z])(?:ISMS|HACCP)(?![A-Za-z])/iu, 'hourei'],
  [/建設業許可|決算変更届|建設業法|経営事項審査/iu, 'kensetsu'],
  [/入札|官公需|公共調達|発注機関/iu, 'nyusatsu'],
  [/補助金|Jグランツ|jGrants/iu, 'hojokin'],
  [/法改正|制度改正|義務化|施行日|適用拡大|カスハラ|ストレスチェック/iu, 'seido'],
  [/最低賃金|賃上げ|業務改善助成金|人件費/iu, 'chingin'],
  [/取適法|下請法|下請け|中小受託|手形/iu, 'toriteki'],
  [/インボイス|適格請求書|登録番号|取引先チェック|法人番号/iu, 'torihiki'],
  [/改ざん|セキュリティ|監視/iu, 'secwatch'],
  [/セキュリティ|脆弱性|診断/iu, 'seccheck'],
  [/Google広告|広告運用|リスティング/iu, 'adsai'],
  [/電話|通話|コールセンター/iu, 'callai'],
  [/切り抜き|ショート動画|動画編集/iu, 'kirinuki'],
  [/アンケート|口コミ|顧客満足|来店|Googleマップ/iu, 'survey'],
  [/SEO|(?<![A-Za-z])GEO(?![A-Za-z])|検索順位|クローラー|構造化データ/iu, 'track'],
  [/AIO|LLMO|GEO|AI検索|生成AI検索|ChatGPT.{0,6}(推薦|勧め|おすすめ)/iu, 'mention'],
  [/要件定義|設計書|仕様書|仕様駆動/iu, 'architect'],
  [/引き継ぎ|引継ぎ|属人化|職務|後任|欠員/iu, 'hrpost'],
  [/案件管理|商談管理|商談の記録|パイプライン|営業日報/iu, 'dealdesk'],
  [/テレアポ|架電|(?<![A-Za-z])sfa(?![A-Za-z])|営業リスト|インサイドセールス|コールセンター/iu, 'teleapo'],
  [/予約システム|予約管理|予約受付|ネット予約|予約サイト|ホットペッパー|リザーブ|サロン|クリニック/iu, 'reserve'],
  [/大容量ファイル|ファイル転送|ファイル共有|ギガファイル|firestorage|宅ふぁいる|データ便/iu, 'fileshare'],
  [/グループウェア|サイボウズ|desknet|施設予約|会議室の?予約|稟議|社内ポータル/iu, 'groupware'],
  [/商圏|出店|立地|エリアマーケティング|候補地/iu, 'shoken'],
  [/会員管理|顧客台帳|台帳管理|顧客名簿|phpmyadmin|adminer/iu, 'dbagent'],
  [/ecサイト|ネットショップ|通販サイト|ショッピングカート|shopify|(?<![A-Za-z])base(?![A-Za-z])|カラーミー|おちゃのこ/iu, 'vibecart'],
  [/共有メモ|メモアプリ|社内メモ|simplenote|evernote|付箋/iu, 'memo'],
  [/(?<![A-Za-z])line(?![A-Za-z])|ライン公式|LINE公式/iu, 'line'],
  [/議事録|文字起こし|会議の録音|whisper/iu, 'aimom'],
  [/(?<![A-Za-z])ocr(?![A-Za-z])|手書き|帳票|請求書の読み取り|fax/iu, 'ocr'],
  [/勤怠|打刻|タイムカード|シフト/iu, 'kintai'],
  [/チャットボット|chatbot|(?<![A-Za-z])rag(?![A-Za-z])|社内問い?合わせ|ヘルプデスク/iu, 'chatbot'],
  [/価格表|掛け?率|値付け|価格改定|売価/iu, 'pricebook'],
  [/見積|案件管理|受注残/iu, 'orderdesk'],
  [/受発注|発注|受注|在庫|(?<![A-Za-z])ec(?![A-Za-z])|ネットショップ|shopify|(?<![A-Za-z])erp(?![A-Za-z])|基幹/iu, 'weborder'],
  [/(?<![A-Za-z])crm(?![A-Za-z])|顧客管理|salesforce|hubspot|(?<![A-Za-z])sfa(?![A-Za-z])|営業/iu, 'crm'],
  [/タスク管理|メール|gmail|outlook|todo|プロジェクト管理|notion|asana|slack/iu, 'mail'],
  [/(?<![A-Za-z])bi(?![A-Za-z])|ダッシュボード|分析|売上|tableau|power ?bi|looker|metabase/iu, 'bi'],
]
export function ai2daysCategoryForText(text: string): string | undefined {
  const hit = TEXT_TO_EPISODE.find(([re]) => re.test(text))
  return hit ? hit[1] : undefined   // CATEGORY_TO_EPISODE に回の slug と同じ名前のキーがあるので、そのまま ai2daysPanel に渡せる
}

/** 看板（ヒーロー）のボタン用。分野に近い回があればその回、無ければ一覧。ラベルも返す */
export function ai2daysHeroLink(ref: string, category?: string): { href: string; label: string } {
  const ep = ai2daysEpisodeFor(category)
  return ep
    ? { href: `${BASE}/ai-2days-${ep.slug}#ref=${esc(ref)}`, label: `${ep.label}を2日でつくる` }
    : { href: `${BASE}/ai-2days#ref=${esc(ref)}`, label: 'AI業務システムを2日でつくる' }
}
