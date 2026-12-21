/**
 * exbridge.jp/vendor-qa/ — システム外注の疑問Q&A（2026-12-22・利用者がパスと表示名を決めた。変えない）。
 *
 * 何のためか: 外注先（システム開発会社・ソフトハウス・IT ベンダー）に不満や疑問を持つ中小企業のシステム担当者
 * （ひとり情シス・総務の兼任など）が、「請負 準委任 違い」「ベンダーロックイン」「SES 契約」「EOL 対応」のような
 * 用語で調べたときにたどり着く、疑問1つにつき1ページの Q&A。
 * 中身は data/vendor-qa/qa.json（条文・判例・公的資料は data/vendor-qa/materials と本『ITベンダーへの不満と交渉術』の材料で確かめたものだけ）。
 * 特定の会社を悪く書かない（判例は裁判所と日付で書き、会社名を出さない）。保守料率・相場の数字は書かない。
 *
 * AI に引用されやすい作り（/vuln/・/agent/ と同じ）: h1 の直後に答えの2〜3文、見出しの下に出典・最終更新日、
 * 構造化データに dateModified・citation。FAQPage は画面に出している問い（h1）と短い答えにだけ付ける。
 * 共有・コピーのボタンは全ページの見出しの枠の直後。紹介文・説明文・OGP に変わる数（問いの数・価格）を書かない。
 *
 * 出力:   /home/kojima/work/exbridge_jp/vendor-qa/{index.html, q/<slug>.html, sitemap.xml}
 * 画像:   outputs/vendor-qa-ogp-specs.json → scripts/make_vendor_qa_ogp.py
 * 配置:   bash scripts/deploy.sh vendor-qa
 *   npx tsx scripts/build-vendor-qa.ts
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SITE } from './site'
import { TODAY, h, attr, fitLength, shell as baseShell } from './page-shell'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = '/home/kojima/work/exbridge_jp/vendor-qa'
const BASE = `${SITE}/vendor-qa`
const REF = 'vendor-qa'
const NAME = 'システム外注の疑問Q&A'

type Src = { name: string; url: string }
type Basis = { t: string; s: string[] }
type Item = { slug: string; cat: string; q: string; kw: [string, number][]; answer: string; case?: string; basis: Basis[]; todo: string[]; mail: { title: string; body: string }; related: string[] }
type Cat = { id: string; name: string; lead: string }
const data = JSON.parse(await fs.readFile(path.join(root, 'data', 'vendor-qa', 'qa.json'), 'utf8')) as { updated: string; cats: Cat[]; sources: Record<string, Src>; items: Item[] }
const items = data.items
const bySlug = new Map(items.map((x) => [x.slug, x]))
const catOf = new Map(data.cats.map((c) => [c.id, c]))
const UPDATED = data.updated
const ymd = (s: string) => s.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, (_m, y, m, d) => `${y}年${Number(m)}月${Number(d)}日`)

// ---------- 中身の点検（壊れたまま出さない）
for (const x of items) {
  if (!catOf.has(x.cat)) throw new Error(`区分が無い: ${x.slug} ${x.cat}`)
  for (const r of x.related) if (!bySlug.has(r)) throw new Error(`関連の問いが無い: ${x.slug} → ${r}`)
  for (const b of x.basis) for (const k of b.s) if (!data.sources[k]) throw new Error(`出典が無い: ${x.slug} → ${k}`)
  if (/無料/.test(JSON.stringify(x))) throw new Error(`「無料」を書かない: ${x.slug}`)
}
if (new Set(items.map((x) => x.slug)).size !== items.length) throw new Error('slug が重なっている')

const qUrl = (x: Item) => `${BASE}/q/${x.slug}.html`
/** 本文の中の [文字](https://…) だけをリンクにする（ほかは全部エスケープ）。 */
const md = (t: string) => h(t).replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, (_m, a: string, u: string) => `<a href="${u}">${a}</a>`)

// ---------- OGP 画像の注文（make_vendor_qa_ogp.py が描く）
const ogSpecs: Record<string, unknown>[] = []
function og(spec: Record<string, unknown>): string {
  ogSpecs.push(spec)
  const v = crypto.createHash('sha1').update(JSON.stringify(spec)).digest('hex').slice(0, 8)
  return `${SITE}/images/vendor-qa/${spec.name}.png?v=${v}`
}

// ---------- 共有・コピー（見出しの枠の直後。/agent/ と同じ作り。URL だけにしない）
const xw = (t: string) => [...t].reduce((a, c) => a + (c.charCodeAt(0) < 0x1100 ? 1 : 2), 0)
function shareBox(text: string, url: string, kind: string): string {
  let t = text
  while (xw(t) + 24 > 280 && t.length > 20) t = t.slice(0, -2)
  if (t !== text) t = t.replace(/[、。]?$/, '…')
  const x = `https://x.com/intent/post?text=${encodeURIComponent(t)}&url=${encodeURIComponent(`${url}#ref=x-share-${REF}-${kind}`)}`
  const copy = `${t}\n${url}#ref=copy-${REF}-${kind}`
  return `<div class="wrap"><div class="vq-share"><b>このページを共有</b><a class="vq-x" href="${attr(x)}" target="_blank" rel="noopener">Xで共有</a>`
    + `<button type="button" class="vq-copy" data-copy="${attr(copy)}">概要とURLをコピー</button><span class="vq-done" hidden>コピーしました</span></div></div>`
}
const COPY_JS = `<script>document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.vq-copy');if(!b)return;var t=b.getAttribute('data-copy');function ok(){var d=b.parentNode.querySelector('.vq-done');if(d){d.hidden=false;setTimeout(function(){d.hidden=true},2500)}}if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(t).then(ok)}else{var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}});</script>`

const FOOT = `<a href="${SITE}/profile.html">会社概要</a>　<a href="${BASE}/">${NAME}</a>　<a href="${SITE}/helpdesk/#ref=${REF}-foot">IT担当を外に持つ方法</a>　<a href="https://kappstore.exbridge.jp/#ref=${REF}-foot">Kurage App Store</a>　<a href="${SITE}/contact.php">お問い合わせ</a>`
const splitHero = (b: string) => { const i = b.indexOf('</section>'); return i < 0 ? [b, ''] : [b.slice(0, i + 10), b.slice(i + 10)] }
const shell = (t: string, d: string, u: string, b: string, l: unknown[], ogImage: string, share: string) => {
  const [hero, rest] = splitHero(b)
  return baseShell(t, d, u, hero + share + rest + COPY_JS, l, { refPrefix: REF, base: BASE, footerLinks: FOOT, ogImage })
}

const CSS = `<style>
.hero .kicker::before{content:"";display:inline-block;width:26px;height:30px;margin-right:7px;vertical-align:-9px;background:url(https://kurage.exbridge.jp/images/kurage-mascot-cutout-300.webp) center/contain no-repeat}
.hero h1{overflow-wrap:anywhere}.hero .vq-meta{margin:10px 0 0;font-size:12.5px;line-height:1.8;opacity:.9;overflow-wrap:anywhere}.hero .vq-meta a{color:inherit}
.vq-share{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:14px 0 0;padding:12px 14px;background:#e6f7f3;border:1px solid #bcecd3;border-radius:12px}.vq-share b{font-size:14px;margin-right:4px}
.vq-x,.vq-copy{display:inline-flex;align-items:center;min-height:40px;padding:8px 16px;border-radius:999px;font-weight:800;font-size:14px;text-decoration:none;cursor:pointer;border:1px solid #0a726b}.vq-x{background:#12202f;border-color:#12202f;color:#fff}.vq-copy{background:#fff;color:#0a726b;font-family:inherit}.vq-done{font-size:13px;color:#0a726b;font-weight:700}
.vq-sec{padding:24px 0 6px}.vq-sec>h2{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.vq-sec>h2 small{font-size:13px;color:var(--muted);font-weight:700}
.vq-lead{margin:0 0 12px;color:var(--muted);font-size:14.5px;line-height:1.8}
.vq-box{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:0 0 12px;min-width:0}
.vq-box p{margin:6px 0;font-size:15px;line-height:1.9;overflow-wrap:anywhere}.vq-box ol,.vq-box ul{margin:0;padding-left:1.4em}.vq-box li{font-size:15px;line-height:1.85;margin:6px 0;overflow-wrap:anywhere}
.vq-box .src{font-size:12.5px;color:var(--muted);margin:2px 0 10px}.vq-box .src a{color:var(--muted)}
.vq-box.case{border-left:5px solid #c17a00;background:#fffaf0}.vq-box.ok{border-left:5px solid #0a9a8f}
.vq-mail{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;font-family:inherit;font-size:14.5px;line-height:1.85;background:#f7fafb;border:1px dashed #b8cdd2;border-radius:10px;padding:14px 16px;margin:8px 0 10px}
.vq-mail-h{font-weight:800;font-size:14.5px;margin:0}
.vq-list{list-style:none;margin:0;padding:0}.vq-list li{border-top:1px solid var(--line);padding:11px 2px;font-size:15px;line-height:1.7}.vq-list li:first-child{border-top:0}
.vq-list a{font-weight:800;overflow-wrap:anywhere}.vq-list small{display:block;color:var(--muted);font-size:13px;margin-top:2px}
.vq-cta{background:#12202f;color:#e8f1f2;border-radius:14px;padding:18px 20px;font-size:14.5px;line-height:1.85}.vq-cta a{color:#7fe0d4;font-weight:800}.vq-cta p{margin:6px 0}
.vq-note{font-size:13px;color:var(--muted);line-height:1.8;border-top:1px dotted var(--line);padding-top:12px}
.vq-cats{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}.vq-cats a{display:inline-block;background:#fff;border:1px solid var(--line);border-radius:999px;padding:4px 14px;font-size:14px;font-weight:800;text-decoration:none}
</style>`

const srcLinks = (keys: string[]) => keys.map((k) => { const s = data.sources[k]; return s.url ? `<a href="${attr(s.url)}" rel="noopener">${h(s.name)}</a>` : h(s.name) }).join('／')
const META = (keys: string[], extra: string) => {
  const official = keys.filter((k) => data.sources[k].url).slice(0, 3)
  return `<p class="vq-meta">${official.length ? `出典: ${official.map((k) => `<a href="${attr(data.sources[k].url)}" rel="noopener">${h(data.sources[k].name.replace(/（[^）]*）$/, ''))}</a>`).join('・')}ほか／` : ''}最終更新日: <time datetime="${UPDATED}">${ymd(UPDATED)}</time>／${extra}</p>`
}
const NOTE = `<p class="vq-note">このページは、外注のシステム開発・保守について一般的な情報をまとめたものです。個別の契約や争いごとの判断は、弁護士などの専門家に相談してください。当社（株式会社エクスブリッジ）はシステム開発会社で、法律の専門家ではありません。条文は e-Gov 法令検索、判例は公開されている解説と報道、数字は公的機関・業界団体の公表資料によります。</p>`
const guide = (ref: string) => `<section class="vq-sec"><h2>もっと詳しく知りたいとき</h2><div class="vq-cta">
<p>この区分は、当社の本『<a href="https://www.exdirect.net/mind/it-vendor-fuman#ref=${REF}-${ref}">ITベンダーへの不満と交渉術</a>』と『<a href="https://www.exdirect.net/mind/hoshu-cost-down#ref=${REF}-${ref}">高いシステム保守料金を下げる方法</a>』のために調べた材料をもとに作っています。契約の前に確かめること、決まり文句への返し方、保守料の中身の分け方は本にまとめました。</p>
<p>当社は、作ったシステムにソースコードを付けて納め、何もしないで毎年払う年間保守契約は結んでいません。他社が作ったシステムでもソースコードがあれば、使った時間の分だけ買うシステム保守（<a href="https://kappstore.exbridge.jp/helpdesk/#ref=${REF}-${ref}">X-Direct Kurage 保守サービス</a>）で直します。相談は <a href="${SITE}/contact.php#ref=${REF}-${ref}">お問い合わせ</a> から。</p></div></section>`

async function write(rel: string, html: string) {
  const f = path.join(outDir, rel)
  await fs.mkdir(path.dirname(f), { recursive: true })
  await fs.writeFile(f, html)
}
const urls: string[] = []
const INDEX_LD_REF = { '@type': 'CollectionPage', '@id': `${BASE}/#collection`, name: NAME, url: `${BASE}/` }

// ---------- 問いごと
for (const x of items) {
  const url = qUrl(x)
  const cat = catOf.get(x.cat)!
  const keys = [...new Set(x.basis.flatMap((b) => b.s))]
  const title = fitLength(32, `${x.q}｜${NAME}`, x.q)
  const sent = x.answer.match(/[^。]+。/g) || [x.answer]
  const desc = fitLength(120, sent.join(''), sent.slice(0, 2).join(''), sent[0])
  const ogi = og({ name: `q-${x.slug}`, title: x.q, chips: [cat.name, ...x.kw.map((k) => k[0])], badge: cat.name })
  const related = x.related.map((r) => bySlug.get(r)!)
  const sameCat = items.filter((y) => y.cat === x.cat && y.slug !== x.slug && !x.related.includes(y.slug))
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}｜${h(cat.name)}</p><h1>${h(x.q)}</h1><p class="lead">${h(x.answer)}</p>${META(keys, `区分: <a href="${BASE}/#${x.cat}">${h(cat.name)}</a>`)}</div></section>
<div class="wrap"><p class="crumb"><a href="${BASE}/">${NAME}</a> › <a href="${BASE}/#${x.cat}">${h(cat.name)}</a> › ${h(x.q)}</p>
<section class="vq-sec"><h2>根拠</h2>
${x.case ? `<div class="vq-box case"><p><b>当社のお客様の事例</b>（会社名は伏せています）</p><p>${md(x.case)}</p></div>` : ''}
<div class="vq-box">${x.basis.map((b) => `<p>${md(b.t)}</p>${b.s.length ? `<p class="src">出典: ${srcLinks(b.s)}</p>` : ''}`).join('\n')}</div></section>
<section class="vq-sec"><h2>担当者がまずやること</h2><div class="vq-box ok"><ol>${x.todo.map((t) => `<li>${md(t)}</li>`).join('')}</ol></div></section>
<section class="vq-sec"><h2>ベンダーへ送る文の例</h2><p class="vq-lead">〇〇の所を自社の内容に直して使ってください。相手を責める書き方にせず、理由と内訳を書面でもらうことを目的にしています。</p><div class="vq-box"><p class="vq-mail-h">件名：${h(x.mail.title)}</p><pre class="vq-mail">${h(x.mail.body)}</pre><button type="button" class="vq-copy" data-copy="${attr(`件名：${x.mail.title}\n\n${x.mail.body}`)}">件名と本文をコピー</button><span class="vq-done" hidden>コピーしました</span></div></section>
<section class="vq-sec"><h2>関連する問い</h2><div class="vq-box"><ul class="vq-list">${related.map((y) => `<li><a href="${qUrl(y)}#ref=${REF}-rel-${x.slug}">${h(y.q)}</a><small>${h(catOf.get(y.cat)!.name)}</small></li>`).join('')}${sameCat.map((y) => `<li><a href="${qUrl(y)}#ref=${REF}-cat-${x.slug}">${h(y.q)}</a><small>${h(cat.name)}</small></li>`).join('')}</ul><p class="src" style="margin-top:8px"><a href="${BASE}/#ref=${REF}-back-${x.slug}">${NAME}の一覧へ</a></p></div></section>
${guide(`q-${x.slug}`)}
<section class="vq-sec">${NOTE}<p class="vq-note" style="border-top:0;padding-top:0">このページの更新日: <time datetime="${UPDATED}">${ymd(UPDATED)}</time></p></section></div>`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: x.q, url, description: desc, inLanguage: 'ja', datePublished: UPDATED, dateModified: UPDATED, isPartOf: INDEX_LD_REF, about: x.kw.map((k) => k[0]), citation: keys.filter((k) => data.sources[k].url).map((k) => ({ '@type': 'CreativeWork', name: data.sources[k].name, url: data.sources[k].url })), publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.answer } }] },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: NAME, item: `${BASE}/` }, { '@type': 'ListItem', position: 2, name: cat.name, item: `${BASE}/#${x.cat}` }, { '@type': 'ListItem', position: 3, name: x.q, item: url }] },
  ]
  await write(`q/${x.slug}.html`, shell(title, desc, url, body, ld, ogi, shareBox(`【${NAME}】${x.q} — ${sent[0]}`, url, `q-${x.slug}`)))
  urls.push(url)
}

// ---------- 一覧
{
  const url = `${BASE}/`
  const desc = '外注のシステム開発会社・ソフトハウス・IT ベンダーへの疑問を、1問1ページで答えます。請負と準委任、偽装請負、取適法、ベンダーロックイン、保守料と SLA、ソースコードの著作権、EOL 対応、脆弱性診断、個人情報の委託を、法律・判例・公的資料の根拠と、ベンダーへ送る文の例つきで。'
  const lead = '外注先に不満や疑問があっても、技術や契約の言葉が分からないと、言われるままになりやすいものです。ここでは中小企業のシステム担当者が調べる疑問を1問1ページにし、短い答え、法律や判例・公的資料の根拠、まずやること、ベンダーへそのまま送れる文の例をまとめました。'
  const ogi = og({ name: 'index', title: NAME, chips: data.cats.map((c) => c.name), badge: '1問1ページ' })
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">外注先への不満・疑問を、根拠つきで</p><h1>${NAME}</h1><p class="lead">${h(lead)}</p>${META(['minpo', 'chosaku', 'jftc2022'], `問い ${items.length}件・${data.cats.length}区分`)}</div></section>
<div class="wrap">
<section class="vq-sec"><div class="vq-cats">${data.cats.map((c) => `<a href="#${c.id}">${h(c.name)}</a>`).join('')}</div></section>
${data.cats.map((c) => { const list = items.filter((x) => x.cat === c.id); return `<section class="vq-sec" id="${c.id}"><h2>${h(c.name)} <small>${list.length}問</small></h2><p class="vq-lead">${h(c.lead)}</p><div class="vq-box"><ul class="vq-list">${list.map((x) => `<li><a href="${qUrl(x)}#ref=${REF}-index">${h(x.q)}</a><small>${h((x.answer.match(/[^。]+。/) || [x.answer])[0])}</small></li>`).join('')}</ul></div></section>` }).join('\n')}
${guide('index')}
<section class="vq-sec">${NOTE}</section></div>`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': `${BASE}/#collection`, name: NAME, url, description: desc, inLanguage: 'ja', dateModified: UPDATED, publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'ItemList', name: NAME, itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.q, url: qUrl(x) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: NAME, item: url }] },
  ]
  await write('index.html', shell(`${NAME}｜外注先への不満・疑問を根拠つきで`, desc, url, body, ld, ogi, shareBox(`【${NAME}】外注のシステム開発会社・ソフトハウス・IT ベンダーへの疑問を、法律と公的資料の根拠、ベンダーへ送る文の例つきで1問1ページに。`, url, 'index')))
  urls.unshift(url)
}

await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc><lastmod>${UPDATED}</lastmod></url>`).join('\n')}\n</urlset>\n`)
await fs.writeFile(path.join(root, 'outputs', 'vendor-qa-ogp-specs.json'), JSON.stringify(ogSpecs, null, 1))
console.log(`vendor-qa: 問い ${items.length}・区分 ${data.cats.length}・計 ${urls.length} ページ → ${outDir}（TODAY ${TODAY}）`)
