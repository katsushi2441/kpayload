/**
 * 3つの入口（/ai-system/・/oss/・/saas/）で共通のページ枠。
 *
 * なぜ切り出すか（2026-08-24）:
 *   相談ボタンを各所にコピーしていたら、片方だけ直してズレる事故が起きた。
 *   入口が3つになるので、会社情報・計測タグ・相談ボタン・枠は1か所に置く。
 *
 * サイト固有の値（footerの並び、計測用のref接頭辞）は呼び出し側から渡す。
 */
import { companyPr } from './company-pr'
import { SITE, KURAGE, TRIAL, GA } from './site'
import { DEMO_CSS } from './demos'

/**
 * 自社ページへのリンクの計測 ref を ?ref= から #ref= に置き換える（2026-11-19）。
 *
 * なぜ: ?ref= だと Google・Bing が ref ごとに別のURLとして拾う。Bing Webmaster から
 * 「多数のページが同じ canonical を指している」と警告（ai-it-komon.html?ref=… など 2,584 URL）。
 * simpletrack は location.href ごと記録するので #ref= でも数えられる。
 * - chat.php はサーバー側で ?ref= を読むので替えない。simpletrack.php は計測そのものなので替えない。
 * - ほかのクエリ（?subject=… 等）は残し、ref だけを抜いて #ref= を後ろに付ける。
 * - すでに目印（#form 等）があるときは、目印を残して ref を捨てる（# を2つにしない）。
 * - 対象は exbridge.jp・kurage.exbridge.jp・kappstore.exbridge.jp と相対リンク。外部サイトは触らない。
 * 同じ処理の Python 版: scripts/hash_ref_links.py（生成済みの手置きページ用）。
 */
const REF_OWN_HOST = /^(?:https?:)?\/\/(?:www\.)?(?:exbridge\.jp|kurage\.exbridge\.jp|kappstore\.exbridge\.jp)(?=[/?#]|$)/i
export function hashRefUrl(u: string): string {
  const relative = !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(u)
  if (!relative && !REF_OWN_HOST.test(u)) return u
  if (/(?:^|\/)(?:chat|simpletrack)\.php(?:[/?#]|$)/i.test(u)) return u
  const hi = u.indexOf('#')
  const pre = hi < 0 ? u : u.slice(0, hi)
  const frag = hi < 0 ? '' : u.slice(hi + 1)
  const qi = pre.indexOf('?')
  if (qi < 0) return u
  const query = pre.slice(qi + 1)
  const sep = query.includes('&amp;') ? '&amp;' : '&'
  const keep: string[] = []
  let ref: string | null = null
  for (const p of query.split(/&(?:amp;)?/)) {
    if (ref === null && p.startsWith('ref=')) ref = p.slice(4)
    else if (p !== '') keep.push(p)
  }
  if (ref === null) return u
  const base = pre.slice(0, qi) + (keep.length ? '?' + keep.join(sep) : '')
  return frag ? `${base}#${frag}` : `${base}#ref=${ref}`
}
export function hashRefLinks(html: string): string {
  return html.replace(/(\shref=)(["'])([^"']*?(?:[?&]|&amp;)ref=[^"']*)\2/gi, (_m, a: string, q: string, u: string) => `${a}${q}${hashRefUrl(u)}${q}`)
}

type TextItem = { text?: string | null }
export type Project = {
  name: string; slug: string; category: string; summary: string; description: string
  license: string; licenseTier?: string | null; licenseNote?: string | null
  japaneseStatus: string; officialUrl: string; githubUrl?: string | null
  stars?: number | null; language?: string | null; funnel?: string | null
  jaFileCount?: number | null; githubPushedAt?: string | null; githubCreatedAt?: string | null
  featured?: boolean | null
  useCases?: TextItem[] | null; keywords?: TextItem[] | null
}

/**
 * 会社の実体情報。exbridge.jp/index.html の Organization と同じ内容を使う
 * （所在地・法人番号・sameAs を発明しない）。
 * AI検索側は発信元が誰かを確認できないページを引用しにくいので、全ページに入れる。
 */
export const ORG = {
  '@type': 'Organization',
  '@id': `${SITE}/#organization`,
  name: '株式会社エクスブリッジ',
  alternateName: 'EXBRIDGE, Inc.',
  url: `${SITE}/`,
  logo: { '@type': 'ImageObject', url: `${SITE}/images/logo.svg` },
  foundingDate: '2004-04-01',
  identifier: { '@type': 'PropertyValue', propertyID: '法人番号', value: '4180001056508' },
  address: { '@type': 'PostalAddress', postalCode: '467-0853', addressRegion: '愛知県',
    addressLocality: '名古屋市瑞穂区', streetAddress: '内浜町34-9 305', addressCountry: 'JP' },
  areaServed: [{ '@type': 'AdministrativeArea', name: '愛知県' }, { '@type': 'Country', name: '日本' }],
  contactPoint: { '@type': 'ContactPoint', contactType: 'business inquiries',
    url: `${SITE}/contact.php`, availableLanguage: 'Japanese' },
  sameAs: ['https://x.com/xb_bittensor', 'https://github.com/katsushi2441'],
}
export const orgLd = () => ({ '@context': 'https://schema.org', ...ORG })

/**
 * 検索結果での見た目の文字数。全角1文字・半角0.5文字で数えて切り上げる。
 * 自社のkseo（app/audit_rules.py の visible_length）と同じ数え方にしてある。
 * title 全角32・description 全角120 を超えると末尾が切れる。
 */
export const visibleLength = (s: string): number => {
  let n = 0
  for (const ch of s) n += /[\x00-\xff\uff61-\uff9f]/.test(ch) ? 0.5 : 1
  return Math.ceil(n)
}

/** 候補を長いほうから順に試して、上限に収まった最初のものを返す */
export const fitLength = (limit: number, ...cands: string[]): string =>
  cands.find((c) => visibleLength(c) <= limit) ?? cands[cands.length - 1]
// 日付は日本時間で出す。UTCのままだと 09:00 JST より前に生成したページが
// 前日の日付になり、「最終更新日」が1日ずれる（2026-08-24 に実際にずれた）。
export const TODAY = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)
export const TODAY_JA = TODAY.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$1年$2月$3日')

export const h = (v: unknown) => String(v ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#039;')
export const attr = h
export const json = (v: unknown) => JSON.stringify(v).replaceAll('<', '\\u003c')
export const items = (list?: TextItem[] | null) => (list || []).map((x) => x.text || '').filter(Boolean)

export function jaVerdict(p: Project): string {
  const n = typeof p.jaFileCount === 'number' ? p.jaFileCount : null
  if (p.japaneseStatus === '日本語ファイルあり') return `${p.name}には日本語のファイルが${n ?? 0}件あり、日本語で使える見込みがあります。`
  if (p.japaneseStatus === '日本語ファイルが一部のみ') return `${p.name}の日本語ファイルは${n ?? 0}件です。ファイルの数だけでは訳の網羅率は分からないので、実際の画面で日本語の範囲を確かめます。`
  if (p.japaneseStatus === '日本語ファイルなし') return `${p.name}には日本語のファイルがありません。日本語化から始める必要があります。`
  // 手作り掲載は実測の文（例:「本家同梱の日本語は実測91%…」）をそのまま持つ。未調査と誤表示しない(2026-09-04)。
  if (p.japaneseStatus && p.japaneseStatus !== '未調査') return `${p.name}の日本語対応は当社が実際に立てて確かめました。${p.japaneseStatus}`
  return `${p.name}の日本語対応は未調査です。`
}

export function styles(): string {
  return `<style>
${DEMO_CSS}
:root{--ink:#132329;--muted:#5a6a72;--paper:#f4f7f7;--line:#dbe5e8;--blue:#007f96;--dark:#10242b;--amber:#c17a00}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);line-height:1.85;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans JP",sans-serif}
a{color:var(--blue)}.wrap{width:min(1080px,calc(100% - 34px));margin:auto}.relnews{width:min(1080px,calc(100% - 34px));margin:22px auto 0;background:#fff;border:1px solid var(--line);border-left:4px solid var(--amber);border-radius:12px;padding:16px 20px}.relnews h2{font-size:15px;margin:0 0 8px}.relnews .news-list{margin:0;padding:0;list-style:none;font-size:13.5px}.relnews .news-list li{padding:5px 0;border-bottom:1px dotted var(--line);display:flex;gap:10px;justify-content:space-between}.relnews .news-list li:last-child{border-bottom:0}.relnews .news-date{color:var(--muted);font-size:11.5px;white-space:nowrap}
.topbar{position:sticky;top:0;z-index:10;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:13px 26px;background:rgba(255,255,255,.95);border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:10px;color:var(--ink);font-weight:800;text-decoration:none;font-size:16px}
.brand-logo{width:32px;height:32px;display:block;border-radius:7px}
.toplinks{display:flex;gap:13px;flex-wrap:wrap;font-size:13px;font-weight:700}.toplinks.all a{text-decoration:none}
.hero{background:linear-gradient(120deg,var(--dark),#14343d);color:#fff;padding:52px 0 40px}
.hero .kicker{color:#7fe3d6;font-size:13px;font-weight:800;letter-spacing:.06em;margin:0 0 10px}
.hero h1{font-size:clamp(25px,4.4vw,42px);line-height:1.4;margin:0 0 14px}
.hero .lead{font-size:16px;color:#cfe2e4;max-width:820px;margin:0}
.crumb{font-size:13px;color:var(--muted);padding:16px 0 0}
section{padding:24px 0}h2{font-size:23px;line-height:1.45;margin:0 0 10px}h3{font-size:17px;margin:0 0 6px}
.panel{background:#fff;border:1px solid var(--line);border-radius:13px;padding:20px 22px;margin:0 0 16px}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
.card{background:#fff;border:1px solid var(--line);border-radius:11px;padding:15px 17px}
.card p{margin:0;font-size:14px;color:var(--muted)}
ul.checks{margin:8px 0 0;padding-left:20px}ul.checks li{margin:5px 0}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{border-bottom:1px solid var(--line);padding:9px 10px;text-align:left;vertical-align:top}
th{width:32%;color:var(--muted);font-weight:800;font-size:12px}
.table-wrap{overflow-x:auto}
.cta{background:linear-gradient(135deg,#e8faf6,#fff8e5);border:1px solid #bddfd9;border-radius:13px;padding:22px;margin:22px 0}
.btn{display:inline-flex;align-items:center;min-height:44px;padding:10px 20px;border-radius:11px;font-weight:800;text-decoration:none;font-size:14px;border:1px solid var(--line);background:#fff;margin:6px 8px 0 0}
.kit-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}.btn-main{background:var(--blue);color:#fff;border-color:var(--blue)}
.cat-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:11px}
.cat-card{display:block;background:#fff;border:1px solid var(--line);border-radius:11px;padding:13px 15px;text-decoration:none;color:var(--ink)}
.cat-card b{display:block;font-size:14px}.cat-card span{font-size:12px;color:var(--muted)}
.note{font-size:12px;color:var(--muted)}
.demo-tag{display:inline-block;font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:var(--blue);color:#fff;text-decoration:none;white-space:nowrap;margin-left:4px}
footer{margin-top:34px;border-top:1px solid var(--line);padding:26px 0 44px;color:var(--muted);font-size:13px}
@media(max-width:820px){.grid,.cat-grid{grid-template-columns:1fr}}
@media(max-width:600px){
.stack-table thead{display:none}
.stack-table tr{display:block;padding:12px 0;border-bottom:1px solid var(--line)}
.stack-table tr:last-child{border-bottom:0}
.stack-table th,.stack-table td{display:block;width:auto;border:0;padding:1px 0}
.stack-table th{font-size:15px;color:var(--ink)}
.stack-table td{font-size:14px}
.stack-table td::before{content:attr(data-label);display:block;margin-top:6px;font-size:11px;font-weight:800;color:var(--muted)}
}
@media(max-width:680px){.topbar{padding:10px 14px;gap:10px}.brand{font-size:14.5px;gap:8px}.brand-logo{width:28px;height:28px}.toplinks{gap:10px;font-size:12.5px}.toplinks a:not(:last-child){display:none}.toplinks a:last-child{background:var(--blue);color:#fff;border-radius:999px;padding:7px 14px;text-decoration:none}.topbar:has(.toplinks.all){flex-wrap:wrap;row-gap:8px}.toplinks.all{width:100%;gap:14px}.toplinks.all a:not(:last-child){display:inline}.toplinks.all a:last-child{background:none;color:var(--blue);border-radius:0;padding:0}}
</style>`
}

/**
 * Kurage.AI 相談ボタン。
 * 正典は exbridge_jp/partials/kurage-ai-fab.html。片方だけ直すと見た目がずれるので、
 * 変えるときは exbridge_jp/scripts/add_kurage_ai_fab.py も合わせて実行する。
 * ref= は、どのページから相談に来たかを後で見るために付ける。
 */
export function kurageAiFab(canonical: string, refPrefix: string, base: string): string {
  const slug = canonical.replace(`${base}/`, '').replace(/\/$/, '') || 'index'
  const ref = `${refPrefix}-${slug.replace(/\//g, '-') || 'index'}`
  return `<a href="${KURAGE}/chat.php?ref=${attr(ref)}" id="kai-fab" aria-label="Kurage.AIに相談"><img src="${KURAGE}/kurage-face-384.webp" alt="Kurage.AI" width="44" height="44"><span class="kai-txt"><b>Kurage.AI に相談</b><i>AIが何でも答えます</i></span></a>
<style>#kai-fab{position:fixed;right:16px;bottom:16px;z-index:99999;display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#12a99f,#0a726b);color:#fff;text-decoration:none;border-radius:999px;padding:8px 18px 8px 8px;box-shadow:0 12px 30px rgba(10,80,75,.35);font-family:"Hiragino Sans","Noto Sans JP",sans-serif;animation:kaiPulse 2.6s ease-in-out infinite}#kai-fab img{width:44px;height:44px;border-radius:50%;object-fit:cover;object-position:50% 12%;border:2px solid rgba(255,255,255,.85);background:#fff;flex:none}#kai-fab .kai-txt{display:flex;flex-direction:column;line-height:1.2}#kai-fab .kai-txt b{font-size:14px;font-weight:900}#kai-fab .kai-txt i{font-size:10.5px;font-style:normal;opacity:.92}#kai-fab:hover{transform:translateY(-2px)}@keyframes kaiPulse{0%,100%{box-shadow:0 12px 30px rgba(10,80,75,.35)}50%{box-shadow:0 14px 44px rgba(18,169,159,.6)}}@media(max-width:520px){#kai-fab .kai-txt i{display:none}#kai-fab{padding:7px 15px 7px 7px}#kai-fab img{width:40px;height:40px}}</style>`
}

export type ShellOpts = { refPrefix: string; base: string; footerLinks: string; ogImage?: string; pvTags?: string[]; topLinks?: string; companyPr?: boolean }

/**
 * Kurage の解説動画レールの差し込み口。中身は kurage.exbridge.jp/kpv_rail.js が
 * kpv.php?manifest=1 を読んで描画する。
 *
 * なぜHTMLに埋め込まないか: 対象が3,400ページ以上あり、PVを1本足すたびに
 * 再生成とFTP配置が要る。マニフェスト1本の差し替えなら kpv.php の登録だけで済む
 * （関連ニュースと同じ考え方）。タグに一致する動画が0本なら、JS側が枠ごと消す。
 */
export function pvRail(tags: string[] | undefined, title?: string): string {
  const t = (tags || []).map((x) => x.trim().toLowerCase()).filter(Boolean)
  if (!t.length) return ''
  return `<div class="wrap"><div class="kpv-rail" data-pv-tags="${attr(t.join(','))}"`
    + (title ? ` data-pv-title="${attr(title)}"` : '')
    + `></div></div>\n<script src="${KURAGE}/kpv_rail.js" defer></script>`
}
/**
 * 関連ニュースの差し込み口。中身は exbridge.jp/ai-it-news/ の news-widget.js が
 * news-index.json を読んで描画する。
 *
 * なぜHTMLに埋め込まないか: 対象が1,700ページ以上あり、毎朝埋め込むと
 * 再生成とFTP配置に15〜20分かかるうえ、全ページのlastmodが毎日動く。
 * JSON1本の差し替えなら数秒で終わる。
 */
export function relatedNews(kind: 'saas' | 'oss', key: string): string {
  return `<section id="related-news" data-kind="${kind}" data-key="${attr(key)}" class="relnews" style="display:none"></section>`
}

export const NEWS_SCRIPT = '<script defer src="https://exbridge.jp/ai-it-news/news-widget.js"></script>'

/** 「エクスブリッジについて」の欄（2026-11-03 ユーザー指示: 流入の多いページのフッターに会社概要と資本金）。
 *  正本は /home/kojima/work/kurage_web/exbridge-about.html。文言を変えるときは正本を直してからここに写す。
 *  shell() のフッターには会社の行（社名・法人番号・所在地・設立・資本金）があるので、shell() では使わない（二重になる。2026-11-03 ユーザー） */
export function exbAbout(ref: string): string {
  return `<section class="exb-about" style="max-width:1080px;margin:32px auto 0;padding:18px 16px 8px;border-top:1px solid #d6dde3;font-size:13.5px;line-height:1.75;color:#33414d;background:transparent;box-sizing:border-box;text-align:left"><h2 style="font-size:15px;line-height:1.5;margin:0 0 6px;color:#1f2d38;font-weight:700">エクスブリッジについて</h2><p style="margin:0 0 8px">このページは、名古屋のシステム開発会社・株式会社エクスブリッジが運営しています。AIを使って中小企業の業務システムを作り、保守契約・月額のシステム利用料・要件定義なしで使える買い切りの業務システムを <a href="https://kappstore.exbridge.jp/#ref=${ref}">Kurage App Store</a> で販売しています。</p><dl style="display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:0 0 8px"><dt style="font-weight:700">会社名</dt><dd style="margin:0">株式会社エクスブリッジ（EXBRIDGE, Inc.）</dd><dt style="font-weight:700">所在地</dt><dd style="margin:0">愛知県名古屋市瑞穂区内浜町34-9 305</dd><dt style="font-weight:700">設立</dt><dd style="margin:0">2004年4月</dd><dt style="font-weight:700">資本金</dt><dd style="margin:0">1億250万円</dd><dt style="font-weight:700">代表取締役</dt><dd style="margin:0">小嶋 篤</dd><dt style="font-weight:700">法人番号</dt><dd style="margin:0">4180001056508</dd><dt style="font-weight:700">事業</dt><dd style="margin:0">AIを使った業務システムの開発、Kurage App Store の運営、AI-IT顧問</dd></dl><p style="margin:0"><a href="https://exbridge.jp/profile.html#ref=${ref}">会社概要</a>　<a href="https://exbridge.jp/vibeblog/2026-11-03-exbridge-yameta-3tsu-hoshu-getsugaku-youken.html#ref=${ref}">エクスブリッジがやめた3つ</a>　<a href="https://exbridge.jp/system-kaihatsu-nagoya.html#ref=${ref}">システム開発 名古屋</a>　<a href="https://exbridge.jp/homepage-seisaku-nagoya.html#ref=${ref}">ホームページ制作 名古屋</a>　<a href="https://exbridge.jp/ai-it-komon.html#ref=${ref}">AI-IT顧問</a>　<a href="https://exbridge.jp/contact.php#ref=${ref}">お問い合わせ</a></p></section>`
}

export function shell(title: string, desc: string, canonical: string, body: string, ld: unknown[], opts: ShellOpts): string {
  // 計測の ref は #ref= に（hashRefLinks の説明を参照）
  return hashRefLinks(shellRaw(title, desc, canonical, body, ld, opts))
}

function shellRaw(title: string, desc: string, canonical: string, body: string, ld: unknown[], opts: ShellOpts): string {
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(title)}</title><meta name="description" content="${attr(desc)}"><link rel="canonical" href="${attr(canonical)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:site_name" content="株式会社エクスブリッジ">
<meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(desc)}">
<meta property="og:url" content="${attr(canonical)}"><meta property="og:image" content="${attr(opts.ogImage || `${SITE}/images/ai-development-ogp.png`)}">
<meta name="twitter:card" content="summary_large_image">
${[...ld, orgLd()].map((x) => `<script type="application/ld+json">${json(x)}</script>`).join('\n')}
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA}');</script>
<script>(function(){var s=document.createElement('script');s.src='${SITE}/simpletrack.php?url='+encodeURIComponent(location.href)+'&ref='+encodeURIComponent(document.referrer);s.async=true;document.head.appendChild(s)})();</script>
${NEWS_SCRIPT}
${styles()}</head><body>
<header class="topbar"><a class="brand" href="${SITE}/"><img class="brand-logo" src="${SITE}/images/logo-mark-64.png" alt="" width="32" height="32" loading="eager"><span>株式会社エクスブリッジ</span></a>
<nav class="toplinks${opts.topLinks ? ' all' : ''}">${opts.topLinks ?? `<a href="${SITE}/ai-development.html">AI開発・活用支援</a><a href="${TRIAL}">AI導入お試し</a><a href="${SITE}/ai-it-komon.html#ref=${opts.refPrefix}-nav">AI-IT顧問</a><a href="${SITE}/ai-sns-komon.html#ref=${opts.refPrefix}-nav">AI-SNS顧問</a><a href="${SITE}/contact.php">相談する</a>`}</nav></header>
${body}
${opts.companyPr ? `<div class="wrap">${companyPr(opts.refPrefix, canonical.replace(/^https?:\/\/[^/]+\//, '').replace(/\.html$/, '').replace(/\/$/, '').replace(/\//g, '-') || 'index')}</div>` : ''}
${pvRail(opts.pvTags)}
<img src="${SITE}/simpletrack.php?t=img&url=${encodeURIComponent(canonical)}" width="1" height="1" alt="" aria-hidden="true" style="position:absolute;left:-9999px">
${kurageAiFab(canonical, opts.refPrefix, opts.base)}
<footer><div class="wrap">
<p><strong>株式会社エクスブリッジ</strong>（EXBRIDGE, Inc.／法人番号 4180001056508）　愛知県名古屋市瑞穂区内浜町34-9 305　2004年4月設立　資本金1億250万円</p>
<p>${opts.footerLinks}</p>
<p>名古屋で頼む：<a href="https://exbridge.jp/system-kaihatsu-nagoya.html#ref=${opts.refPrefix}-foot-nagoya">システム開発 名古屋</a>　<a href="https://exbridge.jp/homepage-seisaku-nagoya.html#ref=${opts.refPrefix}-foot-nagoya">ホームページ制作 名古屋</a></p>
<p class="note">このページの最終更新日: <time datetime="${TODAY}">${TODAY_JA}</time>／文責: 株式会社エクスブリッジ 代表取締役 小嶋 篤</p>
</div></footer>
<script>/* ChatGPT などのAI検索から来た人の、App Store への移動を数える印（via=ai）。2026-11-07 */(function(){try{var r=document.referrer||'',q=location.search||'';if(!/chatgpt\.com|chat\.openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai/.test(r)&&q.indexOf('utm_source=chatgpt.com')<0)return;document.querySelectorAll('a[href*="kappstore.exbridge.jp"]').forEach(function(a){var h=a.getAttribute('href');if(h.indexOf('via=ai')>=0)return;var i=h.indexOf('#'),b=i<0?h:h.slice(0,i),f=i<0?'':h.slice(i);a.setAttribute('href',b+(b.indexOf('?')<0?'?':'&')+'via=ai'+f);});}catch(e){}})();</script>
</body></html>`
}

/** subject を渡すと見出しの主語を差し替える（index では分類名ではなく「AI導入」にする）。 */
