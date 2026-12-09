/**
 * 「2日(8時間)でエンジニアと一緒につくる AI業務システム」（kappstore.exbridge.jp/ai-2days）への誘導枠（2026-12-04）。
 * ユーザー指示「/oss/ /saas/ /it-news/ とか、自社のコンテンツからリンクを増やして。２日でつくるシリーズへ。キャッチーなバナー画像も必要かも」。
 *
 * /oss/（build-static）・/saas/（build-saas）・/ai-system/（build-aisystem）で共用する。回の一覧と分野→回の対応はここ1か所。
 * バナーは kappstore/scripts/make_2days_banner.py で作る（横長 1200x400・スマホ 720x600）。回を足したら EPISODES とバナーの両方を直す。
 * 計測は #ref=<ref>（?ref= は Google が別URLとして拾うので使わない）。価格は画像の中だけ（見出しの文には書かない）。
 */
import { execFileSync } from 'node:child_process'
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
  { slug: 'leantime', label: 'Leantime（プロジェクト管理）', product: 'Leantime' },
  { slug: 'zammad', label: 'Zammad（問い合わせ管理）', product: 'Zammad' },
  { slug: 'vikunja', label: 'Vikunja（タスク管理）', product: 'Vikunja' },
  { slug: 'planka', label: 'Planka（カンバン）', product: 'Planka' },
  { slug: 'docmost', label: 'Docmost（社内Wiki）', product: 'Docmost' },
  { slug: 'krayin', label: 'Krayin CRM（営業の案件管理）', product: 'Krayin CRM' },
  { slug: 'docuseal', label: 'DocuSeal（電子契約）', product: 'DocuSeal' },
  { slug: 'nocodb', label: 'NocoDB（Excel台帳のWebデータベース化）', product: 'NocoDB' },
  { slug: 'baserow', label: 'Baserow（Excel台帳のWebデータベース化）', product: 'Baserow' },
  { slug: 'budibase', label: 'Budibase（申請・承認の社内アプリ）', product: 'Budibase' },
  { slug: 'docspell', label: 'Docspell（書類管理）', product: 'Docspell' },
  { slug: 'listmonk', label: 'listmonk（メール配信）', product: 'listmonk' },
  { slug: 'anythingllm', label: 'AnythingLLM（社内文書AI）', product: 'AnythingLLM' },
  { slug: 'vaultwarden', label: 'Vaultwarden（パスワード管理）', product: 'Vaultwarden' },
  { slug: 'rustdesk', label: 'RustDesk（リモートデスクトップ）', product: 'RustDesk' },
  { slug: 'guacamole', label: 'Apache Guacamole（ブラウザからのリモート接続）', product: 'Apache Guacamole' },
  { slug: 'penpot', label: 'Penpot（デザインの共有）', product: 'Penpot' },
  { slug: 'excalidraw', label: 'Excalidraw（ホワイトボード）', product: 'Excalidraw' },
  { slug: 'pdfmathtranslate', label: 'PDFMathTranslate（英語PDFの日本語化）', product: 'PDFMathTranslate' },
  { slug: 'openvpm', label: 'OpenVPM（動物病院の電子カルテ）', product: 'OpenVPM' },
  { slug: 'ohif', label: 'OHIF Viewer（DICOM ビューア）', product: 'OHIF Viewer' },
  { slug: 'fixmystreet', label: 'FixMyStreet（地域の困りごと通報）', product: 'FixMyStreet' },
  { slug: 'alaveteli', label: 'Alaveteli（情報公開請求の公開）', product: 'Alaveteli' },
  { slug: 'theyworkforyou', label: 'TheyWorkForYou（国会会議録の検索）', product: 'TheyWorkForYou' },
  { slug: 'kouchou-ai', label: '広聴AI（意見の分析）', product: '広聴AI' },
  { slug: 'paperless-ngx', label: 'paperless-ngx（書類の保管・検索）', product: 'paperless-ngx' },
  { slug: 'espocrm', label: 'EspoCRM（営業・テレアポの顧客管理）', product: 'EspoCRM' },
  { slug: 'libredesk', label: 'LibreDesk（問い合わせ窓口）', product: 'LibreDesk' },
  { slug: 'decap', label: 'Decap CMS（サイトの更新画面）', product: 'Decap CMS' },
  { slug: 'ocrmypdf', label: 'OCRmyPDF（検索できるPDF）', product: 'OCRmyPDF' },
  { slug: 'freescout', label: 'FreeScout（問い合わせメールの共有）', product: 'FreeScout' },
  { slug: 'tenken', label: 'QRコードのスマホアプリ・設備点検', product: 'Kurage 点検' },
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
  // 分野の語に無くても、回の slug そのもの（goui・chinjo など後から足した回）ならその回（2026-12-06）
  const slug = category ? (CATEGORY_TO_EPISODE[category] || (AI2DAYS_EPISODES.some((e) => e.slug === category) ? category : undefined)) : undefined
  return slug ? AI2DAYS_EPISODES.find((e) => e.slug === slug) : undefined
}

/** 主なシステム（一覧の代表として出す回と、その呼び名）。ユーザー指示 2026-12-06「題材という言葉は使わない・主なシステム」「議事録・補助金検索はそんなに推してない」「BIはBIツール」「営業支援(SFA)・商圏GISを入れたい」 */
export const AI2DAYS_MAIN: [string, string][] = [['bi', 'BIツール'], ['weborder', '受発注'], ['ocr', 'AI-OCR'], ['line', 'LINE CRM'], ['teleapo', '営業支援（SFA）'], ['shoken', '商圏GIS']]

/**
 * バナー＋（分野に合う回があれば）その回へのボタン＋全回のリンク。
 * ref は #ref= に入れる（例: oss-2days-<slug>）。外側の見た目は各サイトの CSS に頼らない（どのサイトでも崩れないよう style を直書き）。
 */
export function ai2daysPanel(ref: string, category?: string, topic?: string): string {
  // OSS の名前が回の slug と同じ（第51弾 leantime など OSS をカスタマイズする回）なら、分野より先にその回（2026-12-06）
  const ep = AI2DAYS_EPISODES.find((e) => topic && e.slug === topic.toLowerCase()) || ai2daysEpisodeFor(category)
  const r = esc(ref)
  const href = ep ? `${BASE}/ai-2days-${ep.slug}#ref=${r}` : `${BASE}/ai-2days#ref=${r}`
  const lead = ep
    ? `${topic ? esc(topic) + 'のような' : ''}${esc(ep.label)}を、御社のデータで。当社の ${esc(ep.product)} のソースコードを土台に、エンジニアが AI に指示を出しながら、1日4時間×2日で目の前でつくります。`
    : `${topic ? esc(topic) + 'を調べている方へ。' : ''}主なシステムは、${AI2DAYS_MAIN.map(([, l]) => l).join('・')}など（全${AI2DAYS_EPISODES.length}種類）。当社の業務システムのソースコードを土台に、エンジニアと一緒に2日でつくります。`
  // チップは合う回＋主なシステム（AI2DAYS_MAIN）だけ（残りは一覧で）
  const mainEps = AI2DAYS_MAIN.map(([slug, l]) => [AI2DAYS_EPISODES.find((e) => e.slug === slug)!, l] as const)
  const chipEps: (readonly [Ai2daysEpisode, string])[] = [...(ep ? [[ep, ep.label] as const] : []), ...mainEps.filter(([e]) => e !== ep)]
  const chips = chipEps.map(([e, l]) => `<a href="${BASE}/ai-2days-${e.slug}#ref=${r}" style="display:inline-block;margin:0 6px 6px 0;padding:4px 11px;border:1px solid #bfe4de;border-radius:999px;background:#fff;color:#0a5f58;font-size:13px;font-weight:700;text-decoration:none">${esc(l)}</a>`).join('')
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
  [/設備点検|点検表|点検アプリ|QRコード|スマホアプリ|業務アプリ|(?<![A-Za-z])getusermedia(?![A-Za-z])|(?<![A-Za-z])zxing(?![A-Za-z])/iu, 'tenken'],
  [/(?<![A-Za-z])freescout(?![A-Za-z])/iu, 'freescout'],
  [/(?<![A-Za-z])ocrmypdf(?![A-Za-z])/iu, 'ocrmypdf'],
  [/(?<![A-Za-z])decap(?![A-Za-z])/iu, 'decap'],
  [/(?<![A-Za-z])libredesk(?![A-Za-z])/iu, 'libredesk'],
  [/(?<![A-Za-z])espocrm(?![A-Za-z])|(?<![A-Za-z])espo(?![A-Za-z])/iu, 'espocrm'],
  [/(?<![A-Za-z])paperless(?![A-Za-z])/iu, 'paperless-ngx'],
  [/広聴AI|(?<![A-Za-z])kouchou(?![A-Za-z])/iu, 'kouchou-ai'],
  [/(?<![A-Za-z])theyworkforyou(?![A-Za-z])|(?<![A-Za-z])they work for you(?![A-Za-z])/iu, 'theyworkforyou'],
  [/(?<![A-Za-z])alaveteli(?![A-Za-z])|(?<![A-Za-z])whatdotheyknow(?![A-Za-z])|情報公開請求/iu, 'alaveteli'],
  [/(?<![A-Za-z])fixmystreet(?![A-Za-z])|ちばレポ|(?<![A-Za-z])mysociety(?![A-Za-z])/iu, 'fixmystreet'],
  [/(?<![A-Za-z])ohif(?![A-Za-z])|(?<![A-Za-z])orthanc(?![A-Za-z])|(?<![A-Za-z])dicom(?![A-Za-z])/iu, 'ohif'],
  [/(?<![A-Za-z])openvpm(?![A-Za-z])|動物病院の電子カルテ/iu, 'openvpm'],
  [/(?<![A-Za-z])pdf ?math ?translate(?![A-Za-z])|(?<![A-Za-z])pdf2zh(?![A-Za-z])/iu, 'pdfmathtranslate'],
  [/(?<![A-Za-z])excalidraw(?![A-Za-z])|(?<![A-Za-z])excalifont(?![A-Za-z])/iu, 'excalidraw'],
  [/(?<![A-Za-z])penpot(?![A-Za-z])/iu, 'penpot'],
  [/(?<![A-Za-z])guacamole(?![A-Za-z])/iu, 'guacamole'],
  [/(?<![A-Za-z])rustdesk(?![A-Za-z])|(?<![A-Za-z])teamviewer(?![A-Za-z])|(?<![A-Za-z])anydesk(?![A-Za-z])/iu, 'rustdesk'],
  [/(?<![A-Za-z])vaultwarden(?![A-Za-z])|(?<![A-Za-z])bitwarden(?![A-Za-z])/iu, 'vaultwarden'],
  [/(?<![A-Za-z])anythingllm(?![A-Za-z])|(?<![A-Za-z])anything llm(?![A-Za-z])/iu, 'anythingllm'],
  [/(?<![A-Za-z])listmonk(?![A-Za-z])/iu, 'listmonk'],
  [/(?<![A-Za-z])docspell(?![A-Za-z])/iu, 'docspell'],
  [/(?<![A-Za-z])budibase(?![A-Za-z])/iu, 'budibase'],
  [/(?<![A-Za-z])baserow(?![A-Za-z])/iu, 'baserow'],
  [/(?<![A-Za-z])nocodb(?![A-Za-z])/iu, 'nocodb'],
  [/(?<![A-Za-z])docuseal(?![A-Za-z])/iu, 'docuseal'],
  [/(?<![A-Za-z])krayin(?![A-Za-z])/iu, 'krayin'],
  [/(?<![A-Za-z])docmost(?![A-Za-z])/iu, 'docmost'],
  [/(?<![A-Za-z])planka(?![A-Za-z])|プランカ/iu, 'planka'],
  [/(?<![A-Za-z])vikunja(?![A-Za-z])|(?<![A-Za-z])todoist(?![A-Za-z])|(?<![A-Za-z])trello(?![A-Za-z])/iu, 'vikunja'],
  [/(?<![A-Za-z])zammad(?![A-Za-z])|問い合わせ管理|ヘルプデスク/iu, 'zammad'],
  [/(?<![A-Za-z])leantime(?![A-Za-z])|プロジェクト管理|工程表|ガントチャート/iu, 'leantime'],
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

/**
 * 時事のニュース・省庁の発表の1件ごとのページに、話題が合う回を1つだけ案内する（2026-12-06 ユーザー指示
 * 「時事のニュースから /it-news/ みたいにコンテンツ作って投稿する仕組みがたくさんあるけど、そのニュースに関連するものに
 * ２日でつくるシリーズのリンクをうまくつなげていれてよ」）。
 * ニュースの見出しは「受注」「電話」「分析」のような一般の語で上の TEXT_TO_EPISODE に誤って当たるので、
 * ニュース向けに語を絞った別の表を使う。当たらなければ何も出さない（関係のない回を押し付けない）。
 */
const NEWS_TO_EPISODE: Array<[RegExp, string]> = [
  [/最低賃金|賃上げ|業務改善助成金|ベースアップ/u, 'chingin'],
  [/取適法|下請法|下請け|価格転嫁|買いたたき|約束手形/u, 'toriteki'],
  [/インボイス|適格請求書/u, 'torihiki'],
  [/景品表示法|景表法|不当表示|優良誤認|有利誤認|ステマ|ステルスマーケティング/u, 'adcheck'],
  [/(?:ホームページ|ウェブサイト|Webサイト|サイト)[^。]{0,8}改ざん|改ざん[^。]{0,8}(?:ホームページ|ウェブサイト|サイト)/u, 'secwatch'],
  [/脆弱性|不正アクセス|サイバー攻撃|ランサム|情報(?:漏え?い|漏洩|流出)|フィッシング|個人情報[^。]{0,6}流出/u, 'seccheck'],
  [/建設業許可|建設業法|経営事項審査/u, 'kensetsu'],
  [/^(?![\s\S]*(?:債入札|国債|債券|利回り|金利|談合))[\s\S]*(?:入札公告|入札参加|一般競争入札|官公需|公共調達|入札情報)/u, 'nyusatsu'],   // 国債の入札・談合事件には付けない
  [/^(?![\s\S]*(?:ガソリン|燃料|電気・ガス|電気代|ガス代|灯油|消費税))[\s\S]*(?:補助金|Jグランツ|jGrants)/u, 'hojokin'],   // ガソリン・電気ガスの補助金には付けない
  [/重要事項説明|宅建業|ハザードマップ/u, 'jusetsu'],
  [/用途地域|建ぺい率|容積率|都市計画法|都市計画税|都市計画道路/u, 'toshi'],
  [/保育士|保育園|保育所|待機児童|こども園/u, 'hoikuen'],
  [/要介護|介護認定|介護保険|ケアマネ|介護報酬/u, 'kaigo'],
  [/相続登記|相続放棄|死亡届|遺族年金|終活|おひとりさま/u, 'aftercare'],
  [/NISA|ニーサ|つみたて投資枠|成長投資枠|iDeCo|イデコ/u, 'nisa'],
  [/就労継続支援|就労移行支援|障害者雇用|障害福祉/u, 'shuro'],
  [/防災|避難(?:指示|情報|所)|線状降水帯|キキクル|大雨(?:警報|特別警報)|土砂災害|津波警報|南海トラフ/u, 'bousai'],
  [/パブリックコメント|パブコメ|住民投票|合意形成/u, 'goui'],
  [/陳情|後援会|議員事務所/u, 'chinjo'],
  [/カスハラ|カスタマーハラスメント|ストレスチェック|年収の壁|106万円|130万円|適用拡大|法改正|改正法(?:が|の)?(?:成立|施行)|義務化/u, 'seido'],
  [/残業|長時間労働|労働時間|勤務間インターバル|過労死/u, 'kintai'],
  [/個人情報保護法|プライバシーマーク|(?<![A-Za-z])(?:ISMS|HACCP)(?![A-Za-z])/u, 'hourei'],
  [/AI検索|(?<![A-Za-z])(?:AIO|LLMO)(?![A-Za-z])|AIによる検索|AIモード/u, 'mention'],
  [/Google広告|リスティング広告|ネット広告|運用型広告/u, 'adsai'],
  [/コールセンター|電話応対|問い合わせ窓口/u, 'callai'],
  [/ネット通販|ネットショップ|EC市場|越境EC|EC事業/u, 'vibecart'],
  [/出店|商圏|閉店ラッシュ/u, 'shoken'],
  [/(?<![A-Za-z])OCR(?![A-Za-z])|ＯＣＲ|紙の書類|ファクス|(?<![A-Za-z])FAX(?![A-Za-z])/u, 'ocr'],
  [/AI議事録|ＡＩ議事録|議事録(?:の)?(?:作成|自動)|文字起こし/u, 'aimom'],   // 省庁の「会議の議事録を掲載」には付けない
  [/切り抜き|ショート動画/u, 'kirinuki'],
  [/人手不足|属人化|引き継ぎ|後継者/u, 'hrpost'],
  [/生成AI|生成ＡＩ|ChatGPT|チャットGPT|AIエージェント|ＡＩエージェント|チャットボット/u, 'chatbot'],
]

/** 回の正式な短い名前（kappstore の回の定義 'short'。例「賃上げ助成金と最低賃金の計算」）。読めなければ label */
let shortNames: Record<string, string> | null = null
function epShort(ep: Ai2daysEpisode): string {
  if (!shortNames) {
    shortNames = {}
    try {
      const out = execFileSync('/usr/bin/php', ['-r', 'foreach ((require "/home/kojima/work/kappstore/public/kapp_2days_episodes.php") as $k => $x) { $o[$k] = $x["short"]; } echo json_encode($o);'], { encoding: 'utf8', timeout: 20000 })
      shortNames = JSON.parse(out)
    } catch { /* 読めなければ label のまま */ }
  }
  return (shortNames && shortNames[ep.slug]) || ep.label
}

/** ニュースの見出しなどから、合う回（無ければ undefined） */
export function ai2daysForNews(text: string): Ai2daysEpisode | undefined {
  const hit = NEWS_TO_EPISODE.find(([re]) => re.test(text))
  return hit ? AI2DAYS_EPISODES.find((e) => e.slug === hit[1]) : undefined
}

/** 合う回があれば小さな案内の枠（HTML）。lead は「このニュース」「この発表」など。当たらなければ '' */
export function ai2daysNewsBox(text: string, ref: string, lead = 'このニュース'): string {
  const ep = ai2daysForNews(text)
  if (!ep) return ''
  const r = esc(ref)
  const no = AI2DAYS_EPISODES.indexOf(ep) + 1
  const href = `${BASE}/ai-2days-${ep.slug}#ref=${r}-${ep.slug}`
  return `<aside class="ai2days-news" style="margin:18px 0;padding:13px 15px;border:2px solid #0a8f85;border-radius:12px;background:#f2fbf9;overflow-wrap:anywhere">`
    + `<p style="margin:0 0 4px;font-size:12px;font-weight:800;letter-spacing:.04em;color:#0a8f85">${esc(lead)}に関係する仕事を、自社の仕組みにするなら</p>`
    + `<p style="margin:0 0 6px;font-size:17px;font-weight:800;line-height:1.5"><a href="${href}" style="color:#0a5f58">${esc(epShort(ep))}を、エンジニアと一緒に2日でつくる（第${no}弾）</a></p>`
    + `<p style="margin:0;font-size:14px;line-height:1.75">当社の ${esc(ep.product)} のソースコードを土台に、1日4時間×2日で御社のデータと業務に合わせます。ソースコードは御社に残ります。経営者向け・愛知県内。`
    + `<a href="${BASE}/ai-2days#ref=${r}" style="margin-left:4px;color:#0a8f85;font-weight:700">ほかの${AI2DAYS_EPISODES.length - 1}種類 →</a></p></aside>`
}

/** PHP 側（kappstore の /news）で同じ表を使うための書き出し（[正規表現, slug, 回の番号, 短い名前]）。scripts/export-ai2days-news-rules.ts から呼ぶ */
export function ai2daysNewsRulesForPhp(): Array<[string, string, number, string]> {
  return NEWS_TO_EPISODE.map(([re, slug]) => { const ep = AI2DAYS_EPISODES.find((e) => e.slug === slug)!; return [re.source, slug, AI2DAYS_EPISODES.indexOf(ep) + 1, epShort(ep)] })
}
