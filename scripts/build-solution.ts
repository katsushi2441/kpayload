/**
 * /solution/ — 業種・業務別ITソリューションの静的ページを生成する。
 * /saas/(サービス名から引く)・/oss/(OSSから引く)・/ai-system/(やりたいことから引く)に次ぐ
 * 4つ目の入り口。「その業種の有名SaaS」→「OSS・内製化での固定費削減」→
 * kappstore商品・Brain手順書・vibe-oss/vibe-prototype への導線を張る。
 *
 * データ: data/solution-list.json（saasSlugs は saas-list.json、ossPicks は payload DB を参照）
 * 出力:   dist/solution/<slug>.html + index.html + sitemap.xml
 * 方針は build-saas.ts と同じ: 金額の断定をしない・置き換え不能なものは不能と書く・商標明記。
 */
import 'dotenv/config'

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

import config from '../src/payload.config'
import { SITE, KURAGE, TRIAL } from './site'
import { DEMOS, PROTO, demoUrl } from './demos'
import { TODAY, h, attr, shell as baseShell, fitLength, hashRefLinks, type Project } from './page-shell'
import { prodById } from './kapp-related'
import { loadKm } from './komarigoto-render'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distRoot = path.join(root, 'dist', 'solution')
const BASE = `${SITE}/solution`
// 業務のシステムの困りごと（/solution/q/・build-komarigoto.ts が作る）。一覧から入れるようにする（2026-12-29）
const kms = await loadKm(root, 'solution')

const SHELL = {
  refPrefix: 'exbridge-solution',
  base: BASE,
  // ヘッダー右メニューは vibeblog・exbridge.jp の LP と同じ4つ（2026-11-01 ユーザー指示。LP 側は exbridge_jp/scripts/std_nav.py）
  topLinks: `<a href="${SITE}/ai-it-komon.html#ref=exbridge-solution-nav">AI-IT顧問</a><a href="${SITE}/ai-sns-komon.html#ref=exbridge-solution-nav">AI-SNS顧問</a><a href="${SITE}/sales-partner.html#ref=exbridge-solution-nav">代理店募集</a><a href="${KURAGE}/vibe-prototype.html#ref=exbridge-solution-nav">バイブプロトタイプ</a>`,
  footerLinks: `<a href="${SITE}/company">会社概要</a>　<a href="${SITE}/leaflet.html?ref=exbridge-solution-leaflet">会社案内リーフレット（PDF・印刷可）</a>　<a href="${SITE}/contact.php">無料相談</a>　<a href="${BASE}/">業種・業務別ソリューション</a>　<a href="${SITE}/saas/">SaaSとOSSの対応表</a>　<a href="${SITE}/ai-system/?ref=exbridge-solution">AIでできること</a>　<a href="${KURAGE}/oss/?ref=exbridge-solution">業務OSSカタログ</a>　<a href="${KURAGE}/khojokin.php/?ref=exbridge-solution">補助金ナビ（いま出せる補助金を条件で探す）</a>　<a href="${SITE}/outsourcing/">業務のAI自動化</a>　<a href="${SITE}/system-development-cost.html?ref=exbridge-solution-cost">業務システムの受託開発（名古屋・概算見積無料）</a>　<a href="${SITE}/gyomu-system-kaihatsu.html#ref=solution-foot-gyomu">業務システム開発（税別15〜20万円・最短4営業日）</a>`,
}
const shell = (t: string, d: string, u: string, b: string, l: unknown[], pvTags?: string[], ogImage?: string) =>
  baseShell(t, d, u, b, l, { ...SHELL, pvTags, ogImage: ogImage ?? SHELL.ogImage })

type SolutionPage = {
  slug: string; kind: 'industry' | 'gyomu' | 'aichat' | 'combo' | 'chatbot' | 'product'; name: string; kicker: string
  saasSlugs: string[]; extraSaas: string[]; ossPicks: string[]
  products: Array<{ name: string; url: string; price: string }>
  brain: Array<{ label: string; url: string }>
  lps: Array<{ label: string; url: string }>
  facts: string
  lead?: string; verdict?: string; faqs?: Array<{ q: string; a: string }>
  /** 「ITコストを下げる/SaaS代替」の型が合わないページ用の見出し上書き。
   *  例: 既存システムの機能拡張は受託開発の相談であってSaaS代替ではない(2026-09-05)。 */
  titleOverride?: string; h1Override?: string; descOverride?: string
  /** 商品の枠の説明文の上書き（導入キットが共有レンタルサーバー向けでない場合など）。 */
  productsNote?: string
  /** kind='aichat'（開発中のAI相談システム）だけが使う欄。2026-10-01 ユーザー決定:
   *  入口・着地ページだけ先に作り「開発中・要お問い合わせ」にして、アクセスと問い合わせを見てから開発する。 */
  asks?: Array<{ q: string; a: string }>
  sources?: Array<{ name: string; what: string }>
  how?: string
  users?: string[]
  related?: Array<{ label: string; url: string; what: string }>
  kapp?: { name: string; url: string }
  /** この業種・業務ページの下に「開発中のAI相談」として導線を出す（slug の配列） */
  linkFrom?: string[]
  /** kind='combo'（OSSと当社製品を組み合わせる構成例・2026-10-02）だけが使う欄 */
  steps?: string[]
  parts?: Array<{ name: string; role: string }>
  compare?: { head: string[]; rows: string[][]; note?: string }
  fit?: string[]
  notfit?: string[]
  flow?: string[]
  costs?: Array<{ name: string; what: string }>
  /** /ai-system/c/<key>/ に「構成例」として導線を出す（build-aisystem.ts が読む） */
  capLinks?: string[]
  /** combo/chatbot の締めの見出し・比較表の見出し（無ければ既定の文） */
  ctaTitle?: string
  compareTitle?: string
  /** kind='product'（公開中の業務システム・2026-10-07）だけが使う欄。無料で触れる画面と、載っていないもの */
  demo?: { name: string; url: string }
  price?: string
  notCovered?: string[]
  custom?: string
}
type Saas = { slug: string; name: string; vendor: string; what: string }

const pages = JSON.parse(await fs.readFile(path.join(root, 'data', 'solution-list.json'), 'utf8')) as SolutionPage[]
const saasList = JSON.parse(await fs.readFile(path.join(root, 'data', 'saas-list.json'), 'utf8')) as Saas[]
const saasBySlug = new Map(saasList.map((s) => [s.slug, s]))

const payload = await getPayload({ config })
const result = await payload.find({ collection: 'oss-projects', limit: 0, pagination: false, sort: 'name', depth: 0 })
const bySlug = new Map((result.docs as unknown as Project[]).map((p) => [p.slug, p]))

function licenseVerdict(p: Project): string {
  let tier = p.licenseTier
  if (!tier) {
    const l = (p.license || '').toUpperCase()
    if (/^(MIT|APACHE|BSD|ISC|MPL|ZLIB|UNLICENSE|CC0)/.test(l)) tier = 'osi'
    else if (/^AGPL/.test(l)) tier = 'osi-network-copyleft'
    else if (/^(GPL|LGPL|EPL|OSL|CDDL)/.test(l)) tier = 'osi-copyleft'
  }
  switch (tier) {
    case 'osi': return '制限なし'
    case 'osi-copyleft': return '可（配布時はソース公開の義務）'
    case 'osi-network-copyleft': return '可（社外公開時は改変部分の公開義務）'
    case 'source-available': return '自社利用のみ可・再販不可'
    case 'dual': return '一部の機能が別ライセンス'
    default: return '—'
  }
}

function ossCell(p: Project, slug: string): string {
  const links: string[] = []
  if (DEMOS[p.slug]) links.push(`<a href="${demoUrl(p.slug, `solution-${slug}`)}" target="_blank" rel="noopener">触れる</a>`)
  else if (p.demoUrl) links.push(`<a href="${attr(p.demoUrl)}?ref=solution-${attr(slug)}" target="_blank" rel="noopener">触れる</a>`)
  const buy = p.buyUrl || (p.lpUrl && p.lpUrl.includes('kappstore') ? p.lpUrl : '')
  if (buy) links.push(`<a href="${attr(buy)}${buy.includes('?') ? '&' : '?'}ref=solution-${attr(slug)}" target="_blank" rel="noopener">オンプレミス版</a>`)
  return links.join(' / ') || '—'
}

const KIND_LABEL = { industry: '業種', gyomu: '業務', aichat: 'AI相談', combo: '構成例', chatbot: '業務別AIチャットボット', product: '公開中の業務システム' } as const

/** 開発中のAI相談システムの着地ページ。SaaS代替の型（固定費・OSS表）は当てはまらないので別に組む。
 *  システムはまだ無い。できることは「こう答える予定」と書き、作り物の回答画面は載せない。 */
/** OSSと当社の製品を組み合わせる構成例の着地ページ（例: 全文検索×AIチャットボット）。
 *  組み合わせは構築して納めるもの。完成品のように書かない（「構築します」「この形で組みます」）。 */
function comboPage(p: SolutionPage): string {
  const url = `${BASE}/${p.slug}.html`
  const title = p.titleOverride || `${p.name} | 株式会社エクスブリッジ`
  const desc = p.descOverride || p.lead || p.facts
  const faqs = p.faqs || []
  const contact = `${SITE}/contact.php?ref=solution-${encodeURIComponent(p.slug)}&subject=${encodeURIComponent('「' + p.name + '」の構築について相談したい')}#form`
  const ul = (xs?: string[]) => `<ul>${(xs || []).map((x) => `<li>${h(x)}</li>`).join('')}</ul>`
  const body = `<section class="hero"><div class="wrap">
<p class="kicker">${KIND_LABEL[p.kind]}｜${h(p.kicker)}</p>
<h1>${p.h1Override ? h(p.h1Override).replaceAll('&lt;br&gt;', '<br>') : h(p.name)}</h1>
<p class="lead">${h(p.lead || '')}</p>
<p><a class="btn btn-main" href="${attr(contact)}">構築について相談する（Zoom可）</a>${p.kapp ? ` <a class="btn" href="${attr(p.kapp.url)}${p.kapp.url.includes('?') ? '&' : '?'}ref=solution-${attr(p.slug)}">${h(p.kapp.name)}を見る</a>` : ''}</p>
</div></section>
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">株式会社エクスブリッジ</a> / <a href="${BASE}/">業種・業務別ソリューション</a> / ${h(p.name)}</nav>

<section><div class="panel">
<h2>${h(p.name)}とは</h2>
<p><b>${h(p.name)}とは、</b>${h(p.facts)}</p>
${p.kapp ? (() => { const id = (p.kapp!.url.match(/id=([0-9a-f]{16})/) || [])[1] || ''; const pr = id ? prodById(id) : undefined; return `<p>当社では、${h(p.name)}の仕組みを<b>${h(p.kapp!.name)}</b>${pr ? `（${h(pr.price)}・オンプレミス・月額なし・ソースコード付き）` : '（オンプレミス・月額なし・ソースコード付き）'}として販売しています。Kurage App Store：<a href="${attr(p.kapp!.url)}${p.kapp!.url.includes('?') ? '&amp;' : '?'}ref=solution-lead-${attr(p.slug)}">${h(p.kapp!.url.replace(/[?&]ref=.*$/, ''))}</a></p>` })() : ''}
</div></section>

${(p.asks || []).length ? `<section><div class="panel">
<h2>こんな質問に答えます</h2>
${(p.asks || []).map((a) => `<div class="card" style="margin:0 0 10px"><h3>${h(a.q)}</h3><p>${h(a.a)}</p></div>`).join('')}
</div></section>` : ''}

${(p.steps || []).length ? `<section><div class="panel">
<h2>質問してから答えが出るまで</h2>
<ol>${(p.steps || []).map((x) => `<li>${h(x)}</li>`).join('')}</ol>
</div></section>` : ''}

${(p.parts || []).length ? `<section><div class="panel">
<h2>構成（使う部品と役割）</h2>
<div class="table-wrap"><table><thead><tr><th>部品</th><th>役割</th></tr></thead><tbody>
${(p.parts || []).map((x) => `<tr><th>${h(x.name)}</th><td>${h(x.role)}</td></tr>`).join('')}
</tbody></table></div>
</div></section>` : ''}

${p.compare ? `<section><div class="panel">
<h2>${h(p.compareTitle || '全文検索エンジンの比べ方')}</h2>
<div class="table-wrap"><table><thead><tr>${p.compare.head.map((x) => `<th>${h(x)}</th>`).join('')}</tr></thead><tbody>
${p.compare.rows.map((r) => `<tr><th>${h(r[0])}</th>${r.slice(1).map((c) => `<td>${h(c)}</td>`).join('')}</tr>`).join('')}
</tbody></table></div>
${p.compare.note ? `<p class="note">${h(p.compare.note)}</p>` : ''}
</div></section>` : ''}

${(p.fit || []).length || (p.notfit || []).length ? `<section><div class="panel">
<h2>向いている会社・向かない会社</h2>
${(p.fit || []).length ? `<h3>向いている</h3>${ul(p.fit)}` : ''}
${(p.notfit || []).length ? `<h3>向かない（別の方法をおすすめします）</h3>${ul(p.notfit)}` : ''}
</div></section>` : ''}

${(p.flow || []).length ? `<section><div class="panel">
<h2>導入の流れ</h2>
<ol>${(p.flow || []).map((x) => `<li>${h(x)}</li>`).join('')}</ol>
</div></section>` : ''}

${(p.costs || []).length ? `<section><div class="panel">
<h2>費用の目安</h2>
<div class="table-wrap"><table><tbody>
${(p.costs || []).map((x) => `<tr><th>${h(x.name)}</th><td>${h(x.what)}</td></tr>`).join('')}
</tbody></table></div>
<p class="note">文書の量・置き場所・権限の分け方で構築の手間が変わるため、最初に文書の一覧を見せていただいてから見積もります。</p>
</div></section>` : ''}

${(p.related || []).length ? `<section><div class="panel">
<h2>関連するページ</h2>
<div class="cat-grid">
${(p.related || []).map((r) => `<a class="cat-card" href="${attr(r.url)}${r.url.includes('?') ? '&' : '?'}ref=solution-${attr(p.slug)}"><b>${h(r.label)}</b><span>${h(r.what)}</span></a>`).join('')}
</div>
</div></section>` : ''}

<div class="cta">
<h2>${h(p.ctaTitle || '社内の文書から答えるAIチャットボットを、自社に置きたい方へ')}</h2>
<p>文書の置き場所（ファイルサーバー・共有フォルダ・社内サイト）と量を伺い、全文検索エンジンとAIの組み合わせを決めます。<strong>初回のご相談は無料</strong>です。Zoomでも対面（名古屋近郊）でも。</p>
<a class="btn btn-main" href="${attr(contact)}">構築について相談する</a>
<a class="btn" href="${SITE}/ai-it-komon.html?ref=solution-${attr(p.slug)}">AI-IT顧問契約（名古屋市内）</a>
<a class="btn" href="${SITE}/ai-sns-komon.html?ref=solution-${attr(p.slug)}">AI-SNS顧問（X運用×HP×Webシステム）</a>
</div>

${faqs.length ? `<section><div class="panel"><h2>よくあるご質問</h2>
${faqs.map((f) => `<div class="card" style="margin:0 0 10px"><h3>${h(f.q)}</h3><p>${h(f.a)}</p></div>`).join('')}
</div></section>` : ''}

<section><div class="panel">
<p class="note">記載の製品名・サービス名は各社・各プロジェクトの商標または登録商標です。オープンソースのライセンスと最新版は、各プロジェクトの公式情報をご確認ください。</p>
</div></section>
</main>`
  const ld = [
    ...(faqs.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
    { '@context': 'https://schema.org', '@type': 'Service', name: p.name, description: desc, url,
      serviceType: 'AIチャットボットと全文検索の構築・導入',
      areaServed: [{ '@type': 'City', name: '名古屋市' }, { '@type': 'Country', name: '日本' }],
      provider: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url, description: desc, inLanguage: 'ja',
      dateModified: TODAY, isPartOf: { '@type': 'WebSite', name: '株式会社エクスブリッジ', url: `${SITE}/` },
      publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: '業種・業務別ソリューション', item: `${BASE}/` },
      { '@type': 'ListItem', position: 3, name: p.name, item: url }] },
  ]
  return shell(title, desc, url, body, ld, [p.slug], `${SITE}/images/ogp/sol-${p.slug}.png`)
}

function aichatPage(p: SolutionPage): string {
  const url = `${BASE}/${p.slug}.html`
  const title = p.titleOverride || `${p.name}（開発中） | 株式会社エクスブリッジ`
  const desc = p.descOverride || p.lead || p.facts
  const faqs = p.faqs || []
  const contact = `${SITE}/contact.php?ref=solution-${encodeURIComponent(p.slug)}&subject=${encodeURIComponent('「' + p.name + '」の導入について相談したい')}#form`
  const body = `<section class="hero"><div class="wrap">
<p class="kicker">開発中のAI相談システム｜${h(p.kicker)}</p>
<h1>${p.h1Override ? h(p.h1Override).replaceAll('&lt;br&gt;', '<br>') : h(p.name)}</h1>
<p class="lead">${h(p.lead || '')}</p>
<p><a class="btn btn-main" href="${attr(contact)}">導入について問い合わせる</a>${p.kapp ? ` <a class="btn" href="${attr(p.kapp.url)}&ref=solution-${attr(p.slug)}">Kurage App Store の掲載を見る</a>` : ''}</p>
<p class="note" style="margin-top:10px">このシステムは<b>開発中</b>です。使いたい自治体・会社・事務所のご要望を伺って、開発の順番と仕様を決めます。</p>
</div></section>
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">株式会社エクスブリッジ</a> / <a href="${BASE}/">業種・業務別ソリューション</a> / ${h(p.name)}</nav>

<section><div class="panel">
<h2>${h(p.name)}とは</h2>
<p><b>${h(p.name)}とは、</b>${h(p.facts)}</p>
${p.kapp ? (() => { const id = (p.kapp!.url.match(/id=([0-9a-f]{16})/) || [])[1] || ''; const pr = id ? prodById(id) : undefined; return `<p>当社では、${h(p.name)}の仕組みを<b>${h(p.kapp!.name)}</b>${pr ? `（${h(pr.price)}・オンプレミス・月額なし・ソースコード付き）` : '（オンプレミス・月額なし・ソースコード付き）'}として販売しています。Kurage App Store：<a href="${attr(p.kapp!.url)}${p.kapp!.url.includes('?') ? '&amp;' : '?'}ref=solution-lead-${attr(p.slug)}">${h(p.kapp!.url.replace(/[?&]ref=.*$/, ''))}</a></p>` })() : ''}
</div></section>

${(p.asks || []).length ? `<section><div class="panel">
<h2>こんな質問に、こう答える予定です</h2>
${(p.asks || []).map((a) => `<div class="card" style="margin:0 0 10px"><h3>${h(a.q)}</h3><p>${h(a.a)}</p></div>`).join('')}
</div></section>` : ''}

${p.how ? `<section><div class="panel">
<h2>答えの決め方（AIに結論を作らせない）</h2>
<p>${h(p.how)}</p>
</div></section>` : ''}

${(p.sources || []).length ? `<section><div class="panel">
<h2>使う公開データ</h2>
<div class="table-wrap"><table><thead><tr><th>データ</th><th>答えに使うこと</th></tr></thead><tbody>
${(p.sources || []).map((s) => `<tr><th>${h(s.name)}</th><td>${h(s.what)}</td></tr>`).join('')}
</tbody></table></div>
<p class="note">データの利用条件（出典の表示・商用利用の可否）は、取り込む前にデータごとに確認します。</p>
</div></section>` : ''}

${(p.users || []).length ? `<section><div class="panel">
<h2>使う人・置く場所</h2>
<ul>${(p.users || []).map((u) => `<li>${h(u)}</li>`).join('')}</ul>
</div></section>` : ''}

${(p.related || []).length ? `<section><div class="panel">
<h2>いま使える当社のシステム（このAI相談の土台）</h2>
<p>開発中のAI相談は、すでに公開している次のシステムを組み合わせて作ります。それぞれは単体でいま使えます。</p>
<div class="cat-grid">
${(p.related || []).map((r) => `<a class="cat-card" href="${attr(r.url)}${r.url.includes('?') ? '&' : '?'}ref=solution-${attr(p.slug)}" target="_blank" rel="noopener"><b>${h(r.label)}</b><span>${h(r.what)}</span></a>`).join('')}
</div>
</div></section>` : ''}

<div class="cta">
<h2>${h(p.name)}を使いたい方へ</h2>
<p>開発中のため、<strong>対象の地域・必要な項目・置き方（自社サイトに埋め込む／自社サーバーに置く／AIエージェントから呼ぶ）</strong>を伺って仕様を決めます。お問い合わせは無料です。Zoomでも対面（名古屋近郊）でも。</p>
<a class="btn btn-main" href="${attr(contact)}">導入について問い合わせる</a>
<a class="btn" href="${SITE}/ai-it-komon.html?ref=solution-${attr(p.slug)}">AI-IT顧問契約（名古屋市内）</a>
<a class="btn" href="${SITE}/ai-sns-komon.html?ref=solution-${attr(p.slug)}">AI-SNS顧問（X運用×HP×Webシステム）</a>
</div>

${faqs.length ? `<section><div class="panel"><h2>よくあるご質問</h2>
${faqs.map((f) => `<div class="card" style="margin:0 0 10px"><h3>${h(f.q)}</h3><p>${h(f.a)}</p></div>`).join('')}
</div></section>` : ''}
</main>`
  const ld = [
    ...(faqs.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
    { '@context': 'https://schema.org', '@type': 'Service', name: p.name, description: desc, url,
      serviceType: 'AI相談システムの開発・導入（開発中）',
      areaServed: { '@type': 'Country', name: '日本' },
      provider: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url, description: desc, inLanguage: 'ja',
      dateModified: TODAY, isPartOf: { '@type': 'WebSite', name: '株式会社エクスブリッジ', url: `${SITE}/` },
      publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: '業種・業務別ソリューション', item: `${BASE}/` },
      { '@type': 'ListItem', position: 3, name: p.name, item: url }] },
  ]
  return shell(title, desc, url, body, ld, [p.slug], `${SITE}/images/ogp/sol-${p.slug}.png`)
}

/** 公開中の業務システムの着地ページ（2026-10-07）。aichat から本番に切り替えた製品用。
 *  無料で触れる画面と導入版（kappstore）を並べ、「開発中」とは書かない。載っていないものは明記する。 */
function productPage(p: SolutionPage): string {
  const url = `${BASE}/${p.slug}.html`
  const title = p.titleOverride || `${p.name} | 株式会社エクスブリッジ`
  const desc = p.descOverride || p.lead || p.facts
  const faqs = p.faqs || []
  const contact = `${SITE}/contact.php?ref=solution-${encodeURIComponent(p.slug)}&subject=${encodeURIComponent('「' + p.name + '」の導入について相談したい')}#form`
  const q = (u: string) => `${attr(u)}${u.includes('?') ? '&' : '?'}ref=solution-${attr(p.slug)}`
  const body = `<section class="hero"><div class="wrap">
<p class="kicker">${KIND_LABEL[p.kind]}｜${h(p.kicker)}</p>
<h1>${p.h1Override ? h(p.h1Override).replaceAll('&lt;br&gt;', '<br>') : h(p.name)}</h1>
<p class="lead">${h(p.lead || '')}</p>
<p>${p.demo ? `<a class="btn btn-main" href="${q(p.demo.url)}" target="_blank" rel="noopener">${h(p.demo.name)}を無料で使う</a> ` : ''}${p.kapp ? `<a class="btn" href="${q(p.kapp.url)}">導入版（${h(p.price || '')}）を見る</a>` : ''}</p>
</div></section>
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">株式会社エクスブリッジ</a> / <a href="${BASE}/">業種・業務別ソリューション</a> / ${h(p.name)}</nav>

<section><div class="panel">
<h2>${h(p.name)}とは</h2>
<p><b>${h(p.name)}とは、</b>${h(p.facts)}</p>
${p.kapp ? (() => { const id = (p.kapp!.url.match(/id=([0-9a-f]{16})/) || [])[1] || ''; const pr = id ? prodById(id) : undefined; return `<p>当社では、${h(p.name)}の仕組みを<b>${h(p.kapp!.name)}</b>${pr ? `（${h(pr.price)}・オンプレミス・月額なし・ソースコード付き）` : '（オンプレミス・月額なし・ソースコード付き）'}として販売しています。Kurage App Store：<a href="${attr(p.kapp!.url)}${p.kapp!.url.includes('?') ? '&amp;' : '?'}ref=solution-lead-${attr(p.slug)}">${h(p.kapp!.url.replace(/[?&]ref=.*$/, ''))}</a></p>` })() : ''}
</div></section>

${(p.asks || []).length ? `<section><div class="panel">
<h2>できること</h2>
${(p.asks || []).map((a) => `<div class="card" style="margin:0 0 10px"><h3>${h(a.q)}</h3><p>${h(a.a)}</p></div>`).join('')}
</div></section>` : ''}

${(p.notCovered || []).length ? `<section><div class="panel">
<h2>載っていないもの</h2>
<ul>${(p.notCovered || []).map((x) => `<li>${h(x)}</li>`).join('')}</ul>
</div></section>` : ''}

${(p.sources || []).length ? `<section><div class="panel">
<h2>使っている公開データ</h2>
<div class="table-wrap"><table><thead><tr><th>データ</th><th>使っているところ</th></tr></thead><tbody>
${(p.sources || []).map((s) => `<tr><th>${h(s.name)}</th><td>${h(s.what)}</td></tr>`).join('')}
</tbody></table></div>
${p.how ? `<p class="note">${h(p.how)}</p>` : ''}
</div></section>` : ''}

${(p.users || []).length ? `<section><div class="panel">
<h2>使う人</h2>
<ul>${(p.users || []).map((u) => `<li>${h(u)}</li>`).join('')}</ul>
</div></section>` : ''}

${(p.related || []).length ? `<section><div class="panel">
<h2>関連する当社のシステム</h2>
<div class="cat-grid">
${(p.related || []).map((r) => `<a class="cat-card" href="${q(r.url)}" target="_blank" rel="noopener"><b>${h(r.label)}</b><span>${h(r.what)}</span></a>`).join('')}
</div>
</div></section>` : ''}

<div class="cta">
<h2>${h(p.name)}を自社に置きたい方へ</h2>
<p>${h(p.custom || '')}<strong>導入版は${h(p.price || '')}</strong>（Kurage App Store）。Zoomでも対面（名古屋近郊）でもご相談ください。</p>
${p.kapp ? `<a class="btn btn-main" href="${q(p.kapp.url)}">導入版の商品ページ</a>` : ''}
<a class="btn" href="${attr(contact)}">導入について問い合わせる</a>
<a class="btn" href="${SITE}/ai-it-komon.html?ref=solution-${attr(p.slug)}">AI-IT顧問契約（名古屋市内）</a>
<a class="btn" href="${SITE}/ai-sns-komon.html?ref=solution-${attr(p.slug)}">AI-SNS顧問（X運用×HP×Webシステム）</a>
</div>

${faqs.length ? `<section><div class="panel"><h2>よくあるご質問</h2>
${faqs.map((f) => `<div class="card" style="margin:0 0 10px"><h3>${h(f.q)}</h3><p>${h(f.a)}</p></div>`).join('')}
</div></section>` : ''}
</main>`
  const ld = [
    ...(faqs.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
    { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: p.name, description: desc, url: p.demo?.url || url,
      applicationCategory: 'BusinessApplication', operatingSystem: 'Web',
      ...(p.price ? { offers: { '@type': 'Offer', price: p.price.replace(/[^0-9]/g, ''), priceCurrency: 'JPY', url: p.kapp?.url } } : {}),
      provider: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url, description: desc, inLanguage: 'ja',
      dateModified: TODAY, isPartOf: { '@type': 'WebSite', name: '株式会社エクスブリッジ', url: `${SITE}/` },
      publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: '業種・業務別ソリューション', item: `${BASE}/` },
      { '@type': 'ListItem', position: 3, name: p.name, item: url }] },
  ]
  return shell(title, desc, url, body, ld, [p.slug], `${SITE}/images/ogp/sol-${p.slug}.png`)
}

function detailPage(p: SolutionPage): string {
  const url = `${BASE}/${p.slug}.html`
  const saas = p.saasSlugs.map((s) => saasBySlug.get(s)).filter(Boolean) as Saas[]
  const oss = p.ossPicks.map((s) => bySlug.get(s)).filter(Boolean) as Project[]
  const title = p.titleOverride || `${p.name}のITコストを下げる｜有名SaaSとオープンソース代替・内製化の選択肢 | 株式会社エクスブリッジ`
  const desc = p.descOverride || `${p.name}で使われる${[...saas.map((s) => s.name), ...p.extraSaas].slice(0, 4).join('、')}などのITサービスは、人数×月額の固定費が積み上がります。置き換えられる業務と置き換えられない業務を正直に仕分けし、オープンソースと内製化で固定費を減らす道筋を、名古屋のシステム開発会社がまとめました。`
  const faqs = p.faqs || []

  const body = `<section class="hero"><div class="wrap">
<p class="kicker">${KIND_LABEL[p.kind]}別ソリューション｜${h(p.kicker)}</p>
<h1>${p.h1Override ? h(p.h1Override).replaceAll('&lt;br&gt;', '<br>') : `${h(p.name)}のITコストを、<br>オープンソースと内製化で見直す。`}</h1>
<p class="lead">${h(p.lead || p.facts)}</p>
<p><a class="btn btn-main" href="${SITE}/contact.php?subject=${encodeURIComponent(p.name + 'のIT費用の相談')}">無料で相談する（Zoom可）</a> <a class="btn" href="${SITE}/gyomu-system-kaihatsu.html#ref=solution-gyomu-${attr(p.slug)}">業務システム開発（税別15〜20万円・最短4営業日）</a> <a class="btn" href="${KURAGE}/vibe-oss.html?ref=solution-${attr(p.slug)}">OSSカスタマイズ（110,000円〜）</a></p>
</div></section>
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">株式会社エクスブリッジ</a> / <a href="${BASE}/">業種・業務別ソリューション</a> / ${h(p.name)}</nav>

${saas.length || p.extraSaas.length ? `<section><div class="panel">
<h2>${h(p.name)}でよく使われているサービス</h2>
<p>まず現状の定番から。以下は${h(p.name)}で広く使われているサービスです。名前をクリックすると、そのサービスの費用の仕組みとオープンソース代替の詳細ページに移ります。</p>
<div class="table-wrap"><table><thead><tr><th>サービス</th><th>提供元</th><th>どんなもの？</th></tr></thead><tbody>
${saas.map((s) => `<tr><th><a href="${SITE}/saas/${attr(s.slug)}.html">${h(s.name)}</a></th><td>${h(s.vendor)}</td><td>${h(s.what)}</td></tr>`).join('')}
${p.extraSaas.map((n) => `<tr><th>${h(n)}</th><td>—</td><td>（対応表ページは準備中）</td></tr>`).join('')}
</tbody></table></div>
<p class="note">これらは便利なサービスであり、当社は「全部やめましょう」とは言いません。下の仕分けをご覧ください。</p>
</div></section>` : ''}

<section><div class="panel">
<h2>置き換えられる業務・置き換えられない業務（正直な仕分け）</h2>
<p>${h(p.verdict || p.facts)}</p>
</div></section>

${oss.length ? `<section><div class="panel">
<h2>${h(p.name)}で使えるオープンソースと内製化の選択肢</h2>
<p>以下は、上の「分離できる業務」に充てられるオープンソースです。ライセンスと日本語対応は当社がGitHubの公開情報から実測しています。</p>
<div class="table-wrap"><table><thead><tr><th>名前</th><th>できること</th><th>ライセンス</th><th>受託での構築・納品</th><th>日本語</th><th>デモ・購入</th></tr></thead><tbody>
${oss.map((o) => `<tr><th><a href="${SITE}/ai-system/${attr(o.slug)}/?ref=solution-${attr(p.slug)}">${h(o.name)}</a></th><td>${h(o.summary)}</td><td>${h(o.license)}</td><td>${h(licenseVerdict(o))}</td><td>${h(o.japaneseStatus)}</td><td>${ossCell(o, p.slug)}</td></tr>`).join('')}
</tbody></table></div>
</div></section>` : ''}

${p.products.length ? `<section><div class="panel">
<h2>すぐ導入できるオンプレミスの商品（Kurage App Store）</h2>
<p>${p.productsNote ? h(p.productsNote) : '当社が販売しているオンプレミスの商品です。月額はかかりません。<b>業務アプリ</b>はソースコード込み（MITライセンス）で自社改造OK、<b>日本語導入キット</b>は無料のオープンソース本体を共有レンタルサーバーに日本語で立てるための実測手順書＋ツール一式です。'}</p>
<div class="cat-grid">
${p.products.map((pr) => `<a class="cat-card" href="${attr(pr.url)}#ref=solution-${attr(p.slug)}" target="_blank" rel="noopener"><b>${h(pr.name)}</b><span>オンプレミス ${h(pr.price)}${/円$/.test(pr.price) ? '（税込）' : ''}・Kurage App Store</span></a>`).join('')}
</div>
${p.brain.length ? `<p style="margin-top:12px">構築手順を自分で読みたい方へ: ${p.brain.map((b) => `<a href="${attr(b.url)}?ref=solution-${attr(p.slug)}" target="_blank" rel="noopener">${h(b.label)}</a>`).join('　')}</p>` : ''}
${p.lps.length ? `<p class="note">${p.lps.map((l) => `<a href="${attr(l.url)}?ref=solution-${attr(p.slug)}">${h(l.label)}</a>`).join('　')}</p>` : ''}
</div></section>` : ''}

<div class="cta">
<h2>${h(p.name)}のIT費用、いくら減らせるか一緒に数えます</h2>
<p><strong>初日のヒアリングと提案は無料</strong>です。いまの月額の一覧を見せていただければ、「残すもの・やめるもの・置き換えるもの」を仕分けしてお返しします。Zoomでも対面（名古屋近郊）でも。</p>
<a class="btn btn-main" href="${SITE}/contact.php?subject=${encodeURIComponent(p.name + 'のIT費用の相談')}">無料で相談する</a>
<a class="btn" href="${KURAGE}/vibe-oss.html?ref=solution-${attr(p.slug)}">OSSカスタマイズ（110,000円〜）</a>
<a class="btn" href="${KURAGE}/vibe-prototype.html?ref=solution-${attr(p.slug)}">動くデモを先に見る</a>
<a class="btn" href="${TRIAL}?ref=solution-${attr(p.slug)}">AI導入お試し実験</a>
</div>

${faqs.length ? `<section><div class="panel"><h2>よくあるご質問</h2>
${faqs.map((f) => `<div class="card" style="margin:0 0 10px"><h3>${h(f.q)}</h3><p>${h(f.a)}</p></div>`).join('')}
</div></section>` : ''}

<section><div class="panel">
<p class="note">記載のサービス名・製品名は各社の商標または登録商標です。本ページは当社が独自にまとめた比較情報であり、各提供元が提供・監修するものではありません。料金や機能は変更される場合があるため、最新の情報は各公式サイトをご確認ください。</p>
</div></section>
</main>`

  const ld = [
    ...(faqs.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
    { '@context': 'https://schema.org', '@type': 'Service', name: `${p.name}向けIT費用削減・OSS導入支援`,
      description: desc, url, serviceType: 'OSS導入・日本語化・カスタマイズ・オンプレミスの業務システム',
      areaServed: [{ '@type': 'City', name: '名古屋市' }, { '@type': 'Country', name: '日本' }],
      provider: { '@id': `${SITE}/#organization` },
      offers: { '@type': 'Offer', priceCurrency: 'JPY', price: '110000', url: `${KURAGE}/vibe-oss.html`,
        description: '土台にするOSSが決まっている場合。合計10時間以内・税込110,000円から。' } },
    ...(oss.length ? [{ '@context': 'https://schema.org', '@type': 'ItemList', name: `${p.name}で使えるオープンソース`,
      numberOfItems: oss.length,
      itemListElement: oss.map((o, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/ai-system/${o.slug}/`, name: o.name })) }] : []),
    { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url, description: desc, inLanguage: 'ja',
      dateModified: TODAY, isPartOf: { '@type': 'WebSite', name: '株式会社エクスブリッジ', url: `${SITE}/` },
      publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: '業種・業務別ソリューション', item: `${BASE}/` },
      { '@type': 'ListItem', position: 3, name: p.name, item: url }] },
  ]
  return shell(title, desc, url, body, ld, [p.slug], `${SITE}/images/ogp/sol-${p.slug}.png`)
}

function indexPage(): string {
  const title = '業種・業務別ITソリューション｜SaaSの固定費をOSSと内製化で減らす | 株式会社エクスブリッジ'
  const desc = `介護・保育・美容・飲食・宿泊・建設・医療・不動産などの業種別と、問い合わせ管理・議事録・CRM・人事・経理・予約などの業務別に、有名SaaSとオープンソース代替をまとめました。置き換えられない業務は「できない」と明記。名古屋のシステム開発会社が導入まで行います。`
  const ind = pages.filter((p) => p.kind === 'industry')
  const gyo = pages.filter((p) => p.kind === 'gyomu')
  const ai = pages.filter((p) => p.kind === 'aichat')
  const combo = pages.filter((p) => p.kind === 'combo')
  const bots = pages.filter((p) => p.kind === 'chatbot')
  const prods = pages.filter((p) => p.kind === 'product')
  const card = (p: SolutionPage) => `<a class="cat-card" href="${BASE}/${attr(p.slug)}.html"><b>${h(p.name)}</b><span>${h(p.kicker)}</span></a>`
  const body = `<section class="hero"><div class="wrap">
<p class="kicker">業種・業務別ソリューション</p>
<h1>あなたの業種のIT費用、<br>「本体は残して、まわりを内製化に」。</h1>
<p class="lead">業種特化SaaSの本体（制度対応・集客網・取引網）は簡単には置き換えられません。当社は無理に「全部やめましょう」とは言いません。<strong>分離できる業務だけをオープンソースと内製化に移して、人数×月額の固定費を減らす</strong>——その仕分けを業種別・業務別にまとめました。</p>
<p><a class="btn btn-main" href="${SITE}/contact.php?subject=${encodeURIComponent('IT費用の見直し相談')}">無料で相談する（Zoom可）</a> <a class="btn" href="${SITE}/saas/">サービス名から探す</a></p>
</div></section>
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">株式会社エクスブリッジ</a> / 業種・業務別ソリューション</nav>
<section><div class="panel">
<h2>業種から探す</h2>
<div class="cat-grid">${ind.map(card).join('')}</div>
</div></section>
<section><div class="panel">
<h2>業務から探す</h2>
<div class="cat-grid">${gyo.map(card).join('')}</div>
</div></section>
${kms.length ? `<section><div class="panel">
<h2>困りごとから探す</h2>
<p>「PDFの表をエクセルにしたい」「マクロを作った人が辞めた」など、よく相談される困りごとに、やり方の比べ方と始める前に確かめることをまとめました。<a href="${BASE}/q/">困りごとの一覧</a></p>
<div class="cat-grid">${kms.map((k) => `<a class="cat-card" href="${BASE}/q/${attr(k.slug)}.html"><b>${h(k.title)}</b><span>${h(k.subtitle)}</span></a>`).join('')}</div>
</div></section>` : ''}
${bots.length ? `<section><div class="panel">
<h2>業務別AIチャットボット</h2>
<p>防災・自治体・社内・ヘルプデスク・FAQ・LINEなど、業務ごとのAIチャットボットの作り方です。答えの根拠（公開データ・社内の文書）を決め、AIは言い換えるだけにします。</p>
<div class="cat-grid">${bots.map(card).join('')}</div>
</div></section>` : ''}
${combo.length ? `<section><div class="panel">
<h2>構成例（オープンソース×AI）</h2>
<p>オープンソースと当社の製品を組み合わせて、自社に置く構成の例です。</p>
<div class="cat-grid">${combo.map(card).join('')}</div>
</div></section>` : ''}
${prods.length ? `<section><div class="panel">
<h2>公開中の業務システム</h2>
<p>国の公開データを毎日取り込んで、無料で使える画面として公開しているシステムです。自社に置く導入版もあります。</p>
<div class="cat-grid">${prods.map(card).join('')}</div>
</div></section>` : ''}
${ai.length ? `<section><div class="panel">
<h2>開発中のAI相談システム</h2>
<p>国や自治体の公開データを使い、結論は規則で決めてAIは言い換えるだけ、という作りのAI相談です。導入のご相談を受け付けています。</p>
<div class="cat-grid">${ai.map(card).join('')}</div>
</div></section>` : ''}
<section><div class="panel">
<h2>4つの入り口</h2>
<p>目的に合わせてどうぞ。<a href="${SITE}/saas/">サービス名から探す（SaaSとOSSの対応表）</a>／<a href="${SITE}/ai-system/?ref=solution-index">やりたいことから探す（AIでできること）</a>／<a href="${KURAGE}/oss/?ref=solution-index">OSSカタログから探す</a>／このページ（業種・業務から探す）。</p>
</div></section>
<section><div class="panel">
<p class="note">記載のサービス名・製品名は各社の商標または登録商標です。本ページは当社が独自にまとめた比較情報であり、各提供元が監修するものではありません。</p>
</div></section>
</main>`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: `${BASE}/`, description: desc,
      inLanguage: 'ja', dateModified: TODAY,
      isPartOf: { '@type': 'WebSite', name: '株式会社エクスブリッジ', url: `${SITE}/` },
      publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'ItemList', name: '業種・業務別ITソリューション', numberOfItems: pages.length,
      itemListElement: pages.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${BASE}/${p.slug}.html`, name: p.name })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: '業種・業務別ソリューション', item: `${BASE}/` }] },
  ]
  return shell(title, desc, `${BASE}/`, body, ld)
}


// ===================== 業種×業務マトリクス (2026-09-01) =====================
// 24ページの平面構造では粒度が粗い、という指摘を受けての拡張。
// 業種36×業務15(除外つき)=476ページを、業務ごとのOSS実測表(カタログ2,800件から抽出)と
// 自社製品(kappstore)を差し込んで生成する。文章は業種context×業務painの合成+固有FAQ。
type MG = { slug: string; name: string; cats: string[]; rx: string; pain: string
  products: Array<{ name: string; url: string; price: string; only?: string[] }> }
type MI = { slug: string; name: string; kicker: string; context: string; skip: string[] }
const matrix = JSON.parse(await fs.readFile(path.join(root, 'data', 'solution-matrix.json'), 'utf8')) as { gyomu: MG[]; industries: MI[] }
// 業種×業務ページに載せる画面の見本（exbridge_jp/solution/img/ に置いた PNG）。無ければ節ごと出さない（2026-11-04）
type Shot = { file: string; alt: string; caption: string }
const SHOTS: Record<string, Shot[]> = await fs.readFile(path.join(root, 'data', 'solution-shots.json'), 'utf8').then((s) => JSON.parse(s) as Record<string, Shot[]>).catch(() => ({}))
const allProjects = result.docs as unknown as Project[]

// ページごとの本文（2026-10-09）。テンプレートの差し替えだけでは2枚の89%が同じ行で、
// 量産ページ扱いされて90日10クリックだった。scripts/gen_solution_content.py が
// data/solution-content/<業種>/<業務>.json（業種トップは _hub.json）に作る。
type Sec = { h: string; p: string }
type PairC = { title: string; description: string; lead: string; points: Sec[]; features: string[]
  split: Sec[]; steps: string[]; faqs: Array<{ q: string; a: string }>; _generated: string
  // そのまま使える見本（マニュアルの目次・日報の記入欄など）。競争の低い業種×業務の言葉で、
  // ひな形の量産ページより中身のあるページにするため（2026-11-27）
  sample?: { h: string; intro: string; groups: Array<{ h: string; items: string[] }>; note?: string } }
type HubC = { title: string; description: string; lead: string; sections: Sec[]; faqs: Array<{ q: string; a: string }>; _generated: string }
async function readContent<T>(ind: string, key: string): Promise<T | null> {
  try { return JSON.parse(await fs.readFile(path.join(root, 'data', 'solution-content', ind, `${key}.json`), 'utf8')) as T } catch { return null }
}
const pairContent = new Map<string, PairC>()
const hubContent = new Map<string, HubC>()
for (const ind of matrix.industries) {
  const hc = await readContent<HubC>(ind.slug, '_hub')
  if (hc) hubContent.set(ind.slug, hc)
  for (const g of matrix.gyomu) {
    const c = await readContent<PairC>(ind.slug, g.slug)
    if (c) pairContent.set(`${ind.slug}/${g.slug}`, c)
  }
}
const lastmodOf = new Map<string, string>()

function pickOss(g: MG): Project[] {
  const rx = g.rx ? new RegExp(g.rx, 'i') : null
  // rx一致は開発者向けカテゴリを除外する。「transcri」等が学習用リポジトリに
  // 誤爆して、業務ページの表にECチュートリアルが並んだ(2026-09-01実測)。
  const RX_EXCLUDE = new Set(['aidev', 'devtools', 'devsupport', 'media', 'sitegen'])
  // 自社製品はfeaturedフラグが立っていないものがある(kaima等)ので、リポジトリで判定
  const own = (p: Project) => (p.githubUrl || '').includes('katsushi2441')
  const hit = allProjects.filter((p) => {
    if (g.cats.includes(p.category)) return true
    if (!rx || RX_EXCLUDE.has(p.category)) return false
    if (!p.featured && !own(p) && Number(p.stars || 0) < 50) return false
    // 説明文まで対象にすると無関係な語の混入で誤爆する(EC教材が議事録表に出た)
    return rx.test(`${p.name} ${p.summary || ''}`)
  })
  const score = (p: Project) =>
    (p.featured || own(p) ? 1e9 : 0) + (DEMOS[p.slug] ? 1e8 : 0) +
    ((p.japaneseStatus || '').includes('日本語') && !(p.japaneseStatus || '').includes('なし') ? 1e7 : 0) +
    Number(p.stars || 0)
  return hit.sort((a, b) => score(b) - score(a)).slice(0, 6)
}
const ossByGyomu = new Map(matrix.gyomu.map((g) => [g.slug, pickOss(g)]))

// 業種×業務ページの題名の前半を、検索で使われる呼び名にそろえる（2026-11-07）。
// 564本のうち28日で検索に出たのは68本だけ。索引には約75%入っている（抜き取り40本中30本）のに表示されないのは、
// 題名が「保育園 勤怠管理」のように業務名だけで、人が検索する「保育園 勤怠管理システム」の形になっていないから。
// クリックが出ていたのは「電子契約システム 派遣（4）」「電子契約システム 保育園（2）」で、どちらも題名の業務名が検索語とほぼ一致していた。
// 検索需要の実測（Keyword Planner 2026-09）でも、検索されるのは「業種×業務×システム/ソフト/アプリ」の形。
const SEARCH_NOUN: Record<string, string> = {
  kintai: '勤怠管理システム', yoyaku: '予約システム', gijiroku: '議事録作成ツール', toiawase: '問い合わせ管理システム',
  kokyaku: '顧客管理システム', seikyu: '請求書発行システム', meishi: '名刺管理アプリ', groupware: 'グループウェア',
  bunsho: '文書管理システム', keiyaku: '電子契約システム', wiki: 'マニュアル作成ツール', anken: '案件・工程管理システム',
  zaiko: '在庫管理システム', hikitsugi: '引き継ぎ・ナレッジ共有ツール', shoken: '商圏分析ツール', 'genba-kiroku': '作業報告アプリ',
}
const TITLE_RENAMED = '2026-11-07'
function searchTitle(t: string, gslug: string): string {
  const noun = SEARCH_NOUN[gslug]
  const i = t.indexOf('｜')
  if (!noun || i < 0) return t
  const head = t.slice(0, i), tail = t.slice(i)
  const sp = head.search(/[ 　]/)
  if (sp < 0) return t   // 「業種 業務」の形でない題名（手で書いたもの）は変えない
  return `${head.slice(0, sp)} ${noun}${tail}`
}

function pairPage(ind: MI, g0: MG): string {
  // 業種を限った製品（only）はその業種のページにだけ出す（保育園版の勤怠 2026-11-05）
  const g: MG = { ...g0, products: g0.products.filter((pr) => !pr.only || pr.only.includes(ind.slug)) }
  const url = `${BASE}/${ind.slug}/${g.slug}.html`
  const oss = ossByGyomu.get(g.slug) || []
  const c = pairContent.get(`${ind.slug}/${g.slug}`)
  // 題名を検索の呼び名にそろえた日（2026-11-07）より古ければ、その日を更新日にする（題名が実際に変わったので）
  if (c) lastmodOf.set(url, c._generated > TITLE_RENAMED ? c._generated : TITLE_RENAMED)
  const title = c ? searchTitle(c.title, g.slug) : fitLength(32,
    `${ind.name}の${g.name}を安くする｜OSSと内製化`,
    `${ind.name}の${g.name}｜OSSと内製化`,
    `${ind.name}の${g.name}を安くする`)
  const desc = c ? c.description : `${ind.name}の${g.name}——${g.pain}。有名サービスの月額を払い続けなくても、オープンソースと内製化で持てる範囲を、実測（ライセンス・日本語対応）つきでまとめました。名古屋のシステム開発会社が導入まで行います。初日の相談は無料です。`
  const faqs = c ? c.faqs : [
    { q: `${ind.name}でも${g.name}のシステムを自前で持てますか？`,
      a: `持てます。${ind.context}${g.name}はその中でも分離しやすい業務で、下に挙げたオープンソースや当社のオンプレミスの商品を土台にすれば、月額課金なしで運用できます。` },
    { q: `いま使っているサービスからの乗り換えは大変ではないですか？`,
      a: `既存データの持ち出しと移行が主な作業です。当社は初日のヒアリング（無料）で、いまのやり方を見せていただいてから、移行の範囲と費用をお出しします。無理に全部を置き換える提案はしません。` },
    { q: `費用はどのくらいかかりますか？`,
      a: `オンプレミスの商品はソースコード込みで表示価格のみ、月額はありません。オープンソースを御社仕様に直す場合は税込110,000円からのカスタマイズ、名古屋市内なら計16時間・税別16万円のお試し導入もあります。` },
  ]
  const others = matrix.gyomu.filter((x) => x.slug !== g.slug && !ind.skip.includes(x.slug)).slice(0, 6)
  const otherInds = matrix.industries.filter((x) => x.slug !== ind.slug && !x.skip.includes(g.slug)).slice(0, 8)
  const body = `<section class="hero"><div class="wrap">
<p class="kicker">${h(ind.name)}｜${h(ind.kicker)}</p>
<h1>${h(ind.name)}の${h(g.name)}を、<br>内製化とオープンソースで。</h1>
<p class="lead">${c ? h(c.lead) : `${h(g.pain)}——${h(ind.name)}の現場からよく伺う悩みです。${h(ind.context)}`}</p>
<p><a class="btn btn-main" href="${SITE}/contact.php?topic=system&amp;kw=${encodeURIComponent(`${ind.name}の${g.name}`)}&amp;ref=solution-pair-cta-${attr(ind.slug)}-${attr(g.slug)}#form">${h(ind.name)}の${h(g.name)}のシステム選びを相談する（Zoom可）</a> <a class="btn" href="${SITE}/gyomu-system-kaihatsu.html#ref=solution-gyomu-${attr(ind.slug)}-${attr(g.slug)}">業務システム開発（税別15〜20万円・最短4営業日）</a></p>
</div></section>
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">株式会社エクスブリッジ</a> / <a href="${BASE}/">業種・業務別</a> / <a href="${BASE}/${attr(ind.slug)}/">${h(ind.name)}</a> / ${h(g.name)}</nav>
${g.products.length ? `<section><div class="panel">
<h2>すぐ導入できるオンプレミス製品（Kurage App Store）</h2>
<p>当社が販売している${h(g.name)}向けのオンプレミスの商品です。月額はかかりません。デモを触ってから判断できます。</p>
<div class="cat-grid">
${g.products.map((pr) => `<a class="cat-card" href="${attr(pr.url)}#ref=solution-${attr(ind.slug)}-${attr(g.slug)}" target="_blank" rel="noopener"><b>${h(pr.name)}</b><span>オンプレミス ${h(pr.price)}${/円$/.test(pr.price) ? '（税込）' : ''}</span></a>`).join('')}
</div></div></section>` : ''}
${(SHOTS[`${ind.slug}/${g.slug}`] || []).length ? `<section><div class="panel">
<h2>${h(g.name)}の画面の見本</h2>
<div class="grid">${(SHOTS[`${ind.slug}/${g.slug}`] || []).map((s) => `<figure class="card" style="margin:0"><img src="${SITE}/solution/img/${attr(s.file)}" alt="${attr(s.alt)}" loading="lazy" style="width:100%;max-width:100%;height:auto;border:1px solid #e5e7eb;border-radius:8px"><figcaption style="font-size:.92em;color:#444;margin-top:8px">${h(s.caption)}</figcaption></figure>`).join('')}</div>
</div></section>` : ''}
${c ? `<section><div class="panel"><h2>${h(ind.name)}の${h(g.name)}で押さえること</h2>
<div class="grid">${c.points.map((x) => `<div class="card"><h3>${h(x.h)}</h3><p>${h(x.p)}</p></div>`).join('')}</div>
</div></section>
${c.sample ? `<section><div class="panel"><h2>${h(c.sample.h)}</h2>
<p>${h(c.sample.intro)}</p>
<div class="grid">${c.sample.groups.map((gr) => `<div class="card"><h3>${h(gr.h)}</h3><ul class="checks">${gr.items.map((x) => `<li>${h(x)}</li>`).join('')}</ul></div>`).join('')}</div>
${c.sample.note ? `<p class="note">${h(c.sample.note)}</p>` : ''}
</div></section>` : ''}
<section><div class="panel"><h2>${h(g.name)}のシステムに要る機能</h2>
<ul class="checks">${c.features.map((x) => `<li>${h(x)}</li>`).join('')}</ul>
</div></section>
<section><div class="panel"><h2>どこを何で持つか</h2>
${c.split.map((x) => `<div class="card" style="margin:0 0 10px"><h3>${h(x.h)}</h3><p>${h(x.p)}</p></div>`).join('')}
</div></section>` : ''}
${oss.length ? `<section><div class="panel">
<h2>${h(g.name)}に使えるオープンソース</h2>
<p>カタログ${allProjects.length.toLocaleString('en-US')}件から、${h(g.name)}に当てはまるものを実測値（規模・日本語対応・デモの有無）で並べています。ライセンスの範囲で無料で使えます。</p>
<div class="table-wrap"><table><thead><tr><th>名前</th><th>できること</th><th>ライセンス</th><th>日本語</th><th>デモ・購入</th></tr></thead><tbody>
${oss.map((o) => `<tr><th><a href="${SITE}/ai-system/${attr(o.slug)}/?ref=solution-${attr(ind.slug)}-${attr(g.slug)}">${h(o.name)}</a></th><td>${h(o.summary)}</td><td>${h(o.license)}</td><td>${h(o.japaneseStatus)}</td><td>${ossCell(o, `${ind.slug}-${g.slug}`)}</td></tr>`).join('')}
</tbody></table></div></div></section>` : ''}
${c ? `<section><div class="panel"><h2>導入の進め方</h2>
<ol>${c.steps.map((x) => `<li>${h(x)}</li>`).join('')}</ol>
</div></section>` : ''}
<div class="cta">
<h2>${h(ind.name)}の${h(g.name)}、何から手を付けるか一緒に決めます</h2>
<p><strong>初日のヒアリングと提案は無料</strong>です。いまのやり方（紙・Excel・使用中のサービス）を見せていただければ、残すもの・置き換えるものを仕分けしてお返しします。</p>
<a class="btn btn-main" href="${SITE}/contact.php?subject=${encodeURIComponent(`${ind.name}の${g.name}の相談`)}">無料で相談する</a>
<a class="btn" href="${SITE}/gyomu-system-kaihatsu.html#ref=solution-gyomu-${attr(ind.slug)}-${attr(g.slug)}">業務システム開発（税別15〜20万円・最短4営業日）</a>
<a class="btn" href="${KURAGE}/vibe-oss.html?ref=solution-${attr(ind.slug)}-${attr(g.slug)}">OSSカスタマイズ（110,000円〜）</a>
<a class="btn" href="${KURAGE}/vibe-prototype.html?ref=solution-${attr(ind.slug)}-${attr(g.slug)}">動くデモを先に見る</a>
</div>
<section><div class="panel"><h2>よくあるご質問</h2>
${faqs.map((f) => `<div class="card" style="margin:0 0 10px"><h3>${h(f.q)}</h3><p>${h(f.a)}</p></div>`).join('')}
</div></section>
<section><div class="panel"><h2>${h(ind.name)}の他の業務</h2>
<div class="cat-grid">${others.map((x) => `<a class="cat-card" href="${BASE}/${attr(ind.slug)}/${attr(x.slug)}.html"><b>${h(x.name)}</b><span>${h(x.pain)}</span></a>`).join('')}</div>
<p class="note">他の業種で${h(g.name)}を見る: ${otherInds.map((x) => `<a href="${BASE}/${attr(x.slug)}/${attr(g.slug)}.html">${h(x.name)}</a>`).join('　')}</p>
</div></section>
<section><div class="panel"><p class="note">記載のサービス名・製品名は各社の商標または登録商標です。本ページは当社が独自にまとめた情報であり、各提供元が監修するものではありません。</p></div></section>
</main>`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    { '@context': 'https://schema.org', '@type': 'Service', name: `${ind.name}向け${g.name}システムの導入`, description: desc, url,
      serviceType: `${g.name}システム導入・OSSカスタマイズ`, areaServed: [{ '@type': 'City', name: '名古屋市' }, { '@type': 'Country', name: '日本' }],
      provider: { '@id': `${SITE}/#organization` },
      offers: { '@type': 'Offer', priceCurrency: 'JPY', price: '110000', url: `${KURAGE}/vibe-oss.html` } },
    { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url, description: desc, inLanguage: 'ja', dateModified: c ? c._generated : TODAY,
      isPartOf: { '@type': 'WebSite', name: '株式会社エクスブリッジ', url: `${SITE}/` }, publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: '業種・業務別ソリューション', item: `${BASE}/` },
      { '@type': 'ListItem', position: 3, name: ind.name, item: `${BASE}/${ind.slug}/` },
      { '@type': 'ListItem', position: 4, name: g.name, item: url }] },
  ]
  return shell(title, desc, url, body, ld, [ind.slug, g.slug], `${SITE}/images/ogp/sol-${ind.slug}.png`)
}

function industryHub(ind: MI): string {
  const url = `${BASE}/${ind.slug}/`
  const gy = matrix.gyomu.filter((g) => !ind.skip.includes(g.slug))
  const flat = pages.find((p) => p.slug === ind.slug)
  const c = hubContent.get(ind.slug)
  if (c) lastmodOf.set(url, c._generated)
  const title = c ? c.title : fitLength(32, `${ind.name}のIT費用を安くする｜業務別の道具箱`, `${ind.name}のITを安くする｜業務別`)
  const desc = c ? c.description : `${ind.context} ${ind.name}の${gy.slice(0, 5).map((g) => g.name).join('・')}などを、オープンソースと内製化で安く持つ方法を業務別にまとめました。`
  const body = `<section class="hero"><div class="wrap">
<p class="kicker">業種別ソリューション｜${h(ind.kicker)}</p>
<h1>${h(ind.name)}のITを、<br>業務ごとに安くする。</h1>
<p class="lead">${h(c ? c.lead : ind.context)}</p>
<p><a class="btn btn-main" href="${SITE}/contact.php?subject=${encodeURIComponent(ind.name + 'のIT費用の相談')}">無料で相談する（Zoom可）</a> <a class="btn" href="${SITE}/gyomu-system-kaihatsu.html#ref=solution-gyomu-${attr(ind.slug)}">業務システム開発（税別15〜20万円・最短4営業日）</a></p>
</div></section>
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">株式会社エクスブリッジ</a> / <a href="${BASE}/">業種・業務別</a> / ${h(ind.name)}</nav>
${c ? c.sections.map((x) => `<section><div class="panel"><h2>${h(x.h)}</h2><p>${h(x.p)}</p></div></section>`).join('\n') : ''}
<section><div class="panel"><h2>${h(ind.name)}の業務から選ぶ</h2>
<div class="cat-grid">${gy.map((g) => `<a class="cat-card" href="${BASE}/${attr(ind.slug)}/${attr(g.slug)}.html"><b>${h(g.name)}</b><span>${h(g.pain)}</span></a>`).join('')}</div>
${flat ? `<p class="note" style="margin-top:10px"><a href="${BASE}/${attr(ind.slug)}.html">${h(ind.name)}の全体像（有名SaaSとの仕分け）はこちら</a></p>` : ''}
</div></section>
${c ? `<section><div class="panel"><h2>よくあるご質問</h2>
${c.faqs.map((f) => `<div class="card" style="margin:0 0 10px"><h3>${h(f.q)}</h3><p>${h(f.a)}</p></div>`).join('')}
</div></section>` : ''}
<section><div class="panel"><p class="note">記載のサービス名・製品名は各社の商標または登録商標です。</p></div></section>
</main>`
  const ld: object[] = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url, description: desc, inLanguage: 'ja',
      dateModified: c ? c._generated : TODAY, isPartOf: { '@type': 'WebSite', name: '株式会社エクスブリッジ', url: `${SITE}/` },
      publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: '業種・業務別ソリューション', item: `${BASE}/` },
      { '@type': 'ListItem', position: 3, name: ind.name, item: url }] },
  ]
  if (c) ld.unshift({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })
  return shell(title, desc, url, body, ld, [ind.slug], `${SITE}/images/ogp/sol-${ind.slug}.png`)
}

await fs.rm(distRoot, { recursive: true, force: true })
await fs.mkdir(distRoot, { recursive: true })
for (const p of pages) {
  let html = p.kind === 'product' ? productPage(p) : p.kind === 'aichat' ? aichatPage(p) : (p.kind === 'combo' || p.kind === 'chatbot') ? comboPage(p) : detailPage(p)
  // 既存の業種ページに、マトリクス(業務別ページ)への導線を差し込む
  const ind = matrix.industries.find((i) => i.slug === p.slug)
  if (ind) {
    const gy = matrix.gyomu.filter((g) => !ind.skip.includes(g.slug))
    const block = `<section><div class="panel"><h2>${h(ind.name)}の業務別に見る</h2>
<div class="cat-grid">${gy.map((g) => `<a class="cat-card" href="${BASE}/${attr(ind.slug)}/${attr(g.slug)}.html"><b>${h(g.name)}</b><span>${h(g.pain)}</span></a>`).join('')}</div>
</div></section>\n</main>`
    html = html.replace('</main>', block)
  }
  // 開発中のAI相談システム（kind=aichat）のうち、このページを linkFrom に挙げたものへの導線
  const ais = pages.filter((a) => a.kind === 'aichat' && (a.linkFrom || []).includes(p.slug))
  const combos = pages.filter((a) => (a.kind === 'combo' || a.kind === 'chatbot') && (a.linkFrom || []).includes(p.slug))
  const prods = pages.filter((a) => a.kind === 'product' && (a.linkFrom || []).includes(p.slug))
  if (prods.length) {
    html = html.replace('</main>', `<section><div class="panel"><h2>公開中の業務システム</h2>
<div class="cat-grid">${prods.map((a) => `<a class="cat-card" href="${BASE}/${attr(a.slug)}.html?ref=solution-${attr(p.slug)}"><b>${h(a.name)}</b><span>${h(a.kicker)}</span></a>`).join('')}</div>
</div></section>\n</main>`)
  }
  if (combos.length) {
    html = html.replace('</main>', `<section><div class="panel"><h2>関連するAIチャットボットの構成</h2>
<div class="cat-grid">${combos.map((a) => `<a class="cat-card" href="${BASE}/${attr(a.slug)}.html?ref=solution-${attr(p.slug)}"><b>${h(a.name)}</b><span>${h(a.kicker)}</span></a>`).join('')}</div>
</div></section>\n</main>`)
  }
  if (ais.length) {
    html = html.replace('</main>', `<section><div class="panel"><h2>開発中のAI相談システム</h2>
<p>公開データを使い、結論は規則で決めてAIは言い換えるだけ、という作りのAI相談です。導入のご相談を受け付けています。</p>
<div class="cat-grid">${ais.map((a) => `<a class="cat-card" href="${BASE}/${attr(a.slug)}.html?ref=solution-${attr(p.slug)}"><b>${h(a.name)}（開発中）</b><span>${h(a.kicker)}</span></a>`).join('')}</div>
</div></section>\n</main>`)
  }
  // shell() のあとで足した欄にも計測の ref があるので、書く直前にもう一度 #ref= にそろえる（2026-11-19）
  await fs.writeFile(path.join(distRoot, `${p.slug}.html`), hashRefLinks(html))
}
let pairCount = 0
for (const ind of matrix.industries) {
  const dir = path.join(distRoot, ind.slug)
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(path.join(dir, 'index.html'), industryHub(ind))
  for (const g of matrix.gyomu) {
    if (ind.skip.includes(g.slug)) continue
    await fs.writeFile(path.join(dir, `${g.slug}.html`), pairPage(ind, g))
    pairCount++
  }
}
await fs.writeFile(path.join(distRoot, 'index.html'), indexPage())
const urls = [`${BASE}/`,
  ...pages.map((p) => `${BASE}/${p.slug}.html`),
  ...matrix.industries.map((i) => `${BASE}/${i.slug}/`),
  ...matrix.industries.flatMap((i) => matrix.gyomu.filter((g) => !i.skip.includes(g.slug)).map((g) => `${BASE}/${i.slug}/${g.slug}.html`))]
await fs.writeFile(path.join(distRoot, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url><loc>${h(u)}</loc><lastmod>${lastmodOf.get(u) || TODAY}</lastmod><changefreq>weekly</changefreq><priority>${u.endsWith('/solution/') ? '0.9' : u.endsWith('/') ? '0.8' : '0.7'}</priority></url>`).join('\n') +
  `\n</urlset>\n`)
payload.logger.info(`solution: 既存${pages.length} + 業種ハブ${matrix.industries.length} + ペア${pairCount} + index/sitemap = ${urls.length}URL`)

// Payloadの接続が残りプロセスが終わらない(build-aisystemと同じ。2026-09-04に10分ハングを実測)。書き出し後に明示終了する。
process.exit(0)
