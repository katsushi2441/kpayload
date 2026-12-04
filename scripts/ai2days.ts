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
]

/** 分野（/oss/ のカテゴリ・/saas/ の分類の言葉）→ いちばん近い回。無ければ一覧へ */
const CATEGORY_TO_EPISODE: Record<string, string> = {
  analytics: 'bi', finance: 'bi', accounting: 'bi', database: 'bi', bi: 'bi',
  inventory: 'weborder', commerce: 'weborder', pos: 'weborder', lowcode: 'weborder', ec: 'weborder',
  dms: 'ocr', office: 'ocr', ocr: 'ocr',
  project: 'mail', notes: 'mail', groupware: 'mail', mail: 'mail',
  meeting: 'aimom',
  knowledge: 'chatbot', support: 'chatbot', helpdesk: 'chatbot', chat: 'chatbot',
  hr: 'kintai', kintai: 'kintai',
  crm: 'crm', sales: 'crm',
  marketing: 'line', booking: 'line', forum: 'line', survey: 'line', line: 'line',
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
    : `${topic ? esc(topic) + 'を調べている方へ。' : ''}BIツール・受発注・AI-OCR・顧客管理・LINE CRM など、作るものが決まった10種類から選び、当社の業務システムのソースコードを土台に、エンジニアと一緒に2日でつくります。`
  const chips = AI2DAYS_EPISODES.map((e) => `<a href="${BASE}/ai-2days-${e.slug}#ref=${r}" style="display:inline-block;margin:0 6px 6px 0;padding:4px 11px;border:1px solid #bfe4de;border-radius:999px;background:#fff;color:#0a5f58;font-size:13px;font-weight:700;text-decoration:none">${esc(e.label)}</a>`).join('')
  return `<section class="ai2days-panel" style="margin:18px 0;padding:14px;border:2px solid #0a8f85;border-radius:14px;background:#f2fbf9;overflow-wrap:anywhere">`
    + `<a href="${href}" style="display:block;border-radius:10px;overflow:hidden;margin:0 0 12px"><picture><source media="(max-width:640px)" srcset="${BASE}/assets/og/ai-2days-banner-sp.png" width="720" height="600"><img src="${BASE}/assets/og/ai-2days-banner.png" alt="AI業務システムを、2日で。エンジニアと一緒に目の前でつくる（2日(8時間)でエンジニアと一緒につくる AI業務システム）" width="1200" height="400" loading="lazy" style="display:block;width:100%;height:auto"></picture></a>`
    + `<p style="margin:0 0 4px;font-size:12px;font-weight:800;letter-spacing:.06em;color:#0a8f85">経営者向け・愛知県内</p>`
    + `<h2 style="margin:0 0 8px;font-size:20px;line-height:1.5">${ep ? `${esc(ep.label)}を、エンジニアと一緒に2日でつくる` : '2日(8時間)でエンジニアと一緒につくる AI業務システム'}</h2>`
    + `<p style="margin:0 0 12px;line-height:1.8">${lead}ソースコードは御社に残ります。</p>`
    + `<p style="margin:0 0 12px"><a href="${href}" style="display:inline-block;padding:10px 16px;border-radius:10px;background:#0a8f85;color:#fff;font-weight:800;text-decoration:none">${ep ? `${esc(ep.label)}を2日でつくる（第${AI2DAYS_EPISODES.indexOf(ep) + 1}弾）` : '10種類の一覧を見る'}</a>${ep ? ` <a href="${BASE}/ai-2days#ref=${r}" style="display:inline-block;margin-left:6px;padding:8px 14px;border:2px solid #0a8f85;border-radius:10px;color:#0a8f85;background:#fff;font-weight:800;text-decoration:none">10種類の一覧</a>` : ''}</p>`
    + `<div>${chips}</div></section>`
}
