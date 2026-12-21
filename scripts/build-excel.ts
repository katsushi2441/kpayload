/**
 * exbridge.jp/excel/ — 業務のエクセル表（テンプレートと作り方）（2026-12-22・利用者がパスと表示名を決めた。変えない）。
 *
 * 何のためか: 「◯◯ エクセル」「◯◯表 テンプレート」で調べる中小企業の担当者に、実際に使える xlsx と作り方（列の決め方・数式・
 * 法令で決まっていること）を渡し、エクセルの限界に当たった人を Kurage App Store の業務アプリと業務システム開発の相談につなぐ。
 * 1業務1ページ。決まりと残りの業務の足し方は data/excel/PLAN.md。
 *
 * 中身:   data/excel/pages.json（ページの文・検索語・出典・FAQ・関連）
 * xlsx:   scripts/excel_books/<slug>.py → scripts/make_excel_files.py（LibreOffice で再計算して検算・表の画像）
 *         xlsx と画像が無い業務はページを作らない（壊れたダウンロードを出さない）
 * 出力:   /home/kojima/work/exbridge_jp/excel/{index.html, <slug>.html, sitemap.xml}
 * 画像:   outputs/excel-ogp-specs.json → scripts/make_excel_ogp.py → exbridge_jp/images/excel/
 * 配置:   bash scripts/deploy.sh excel
 *   npx tsx scripts/build-excel.ts
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SITE } from './site'
import { TODAY, h, attr, fitLength, shell as baseShell } from './page-shell'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = '/home/kojima/work/exbridge_jp/excel'
const BASE = `${SITE}/excel`
const REF = 'excel'
const NAME = '業務のエクセル表（テンプレートと作り方）'
const SHORT = '業務のエクセル表'
const GYOMU = `${SITE}/gyomu-system-kaihatsu.html`
const CONTACT = `${SITE}/contact.php?topic=system`
const KAPP = 'https://kappstore.exbridge.jp'

type Src = { name: string; url: string }
type Law = { t: string; s: string[] }
type Kapp = { id: string; label: string; why: string }
type Page = {
  slug: string; gyomu: string; h1: string; title: string; ogTitle: string; ogChips: string[]; kw: [string, number][]
  answer: string; inside: string; columns: [string, string][]; formulas: [string, string, string][]; tips: string[]
  law?: Law[]; pitfalls: string[]; switch: string[]; kapp: Kapp[]; kappNote?: string; own?: [string, string][]
  faq: [string, string][]; related: string[]
}
type Group = { id: string; name: string; slugs: string[] }
const data = JSON.parse(await fs.readFile(path.join(root, 'data', 'excel', 'pages.json'), 'utf8')) as {
  updated: string; list: [string, string][]; groups: Group[]; sources: Record<string, Src>; pages: Page[]
}
const UPDATED = data.updated
const ymd = (s: string) => s.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, (_m, y, m, d) => `${y}年${Number(m)}月${Number(d)}日`)
const gyomuOf = new Map(data.list)

// ---------- 中身の点検（壊れたまま出さない）
const pages = data.pages.filter((p) => {
  const ok = existsSync(path.join(outDir, 'files', `${p.slug}.xlsx`)) && existsSync(path.join(outDir, 'img', `${p.slug}.png`))
  if (!ok) console.warn(`xlsx か画像が無いので出さない: ${p.slug}（先に make_excel_files.py ${p.slug}）`)
  return ok
})
for (const p of data.pages) {
  if (!gyomuOf.has(p.slug)) throw new Error(`26業務の一覧に無い slug: ${p.slug}`)
  for (const r of p.related) if (!gyomuOf.has(r)) throw new Error(`関連の slug が一覧に無い: ${p.slug} → ${r}`)
  for (const l of p.law || []) for (const k of l.s) if (!data.sources[k]) throw new Error(`出典が無い: ${p.slug} → ${k}`)
  if (/無料/.test(JSON.stringify(p))) throw new Error(`「無料」を書かない: ${p.slug}`)
  if (p.faq.length < 2) throw new Error(`よくある質問が少ない: ${p.slug}`)
}
for (const g of data.groups) for (const s of g.slugs) if (!gyomuOf.has(s)) throw new Error(`区分の slug が一覧に無い: ${g.id} → ${s}`)
if (new Set(data.pages.map((x) => x.slug)).size !== data.pages.length) throw new Error('slug が重なっている')
const published = new Map(pages.map((p) => [p.slug, p]))

const pUrl = (slug: string) => `${BASE}/${slug}.html`
const fileUrl = (slug: string) => `${BASE}/files/${slug}.xlsx`
const imgUrl = (slug: string) => `${BASE}/img/${slug}.png`

// ---------- OGP 画像の注文（make_excel_ogp.py が描く）
const ogSpecs: Record<string, unknown>[] = []
function og(spec: Record<string, unknown>): string {
  ogSpecs.push(spec)
  const v = crypto.createHash('sha1').update(JSON.stringify(spec)).digest('hex').slice(0, 8)
  return `${SITE}/images/excel/${spec.name}.png?v=${v}`
}

// ---------- 共有・コピー（見出しの枠の直後。vendor-qa と同じ作り。URL だけにしない）
const xw = (t: string) => [...t].reduce((a, c) => a + (c.charCodeAt(0) < 0x1100 ? 1 : 2), 0)
function shareBox(text: string, url: string, kind: string): string {
  let t = text
  while (xw(t) + 24 > 280 && t.length > 20) t = t.slice(0, -2)
  if (t !== text) t = t.replace(/[、。]?$/, '…')
  const x = `https://x.com/intent/post?text=${encodeURIComponent(t)}&url=${encodeURIComponent(`${url}#ref=x-share-${REF}-${kind}`)}`
  const copy = `${t}\n${url}#ref=copy-${REF}-${kind}`
  return `<div class="wrap"><div class="xl-share"><b>このページを共有</b><a class="xl-x" href="${attr(x)}" target="_blank" rel="noopener">Xで共有</a>`
    + `<button type="button" class="xl-copy" data-copy="${attr(copy)}">概要とURLをコピー</button><span class="xl-done" hidden>コピーしました</span></div></div>`
}
const COPY_JS = `<script>document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.xl-copy');if(!b)return;var t=b.getAttribute('data-copy');function ok(){var d=b.parentNode.querySelector('.xl-done');if(d){d.hidden=false;setTimeout(function(){d.hidden=true},2500)}}if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(t).then(ok)}else{var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}});</script>`

const FOOT = `<a href="${SITE}/profile.html">会社概要</a>　<a href="${BASE}/">${SHORT}</a>　<a href="${GYOMU}#ref=${REF}-foot">業務システム開発</a>　<a href="${SITE}/helpdesk/excel-genkai.html#ref=${REF}-foot">エクセル管理の限界</a>　<a href="${SITE}/vendor-qa/#ref=${REF}-foot">システム外注の疑問Q&amp;A</a>　<a href="${KAPP}/#ref=${REF}-foot">Kurage App Store</a>　<a href="${SITE}/contact.php">お問い合わせ</a>`
const splitHero = (b: string) => { const i = b.indexOf('</section>'); return i < 0 ? [b, ''] : [b.slice(0, i + 10), b.slice(i + 10)] }
const shell = (t: string, d: string, u: string, b: string, l: unknown[], ogImage: string, share: string) => {
  const [hero, rest] = splitHero(b)
  return baseShell(t, d, u, hero + share + rest + COPY_JS, l, { refPrefix: REF, base: BASE, footerLinks: FOOT, ogImage })
}

const CSS = `<style>
.hero .kicker::before{content:"";display:inline-block;width:26px;height:30px;margin-right:7px;vertical-align:-9px;background:url(https://kurage.exbridge.jp/images/kurage-mascot-cutout-300.webp) center/contain no-repeat}
.hero h1{overflow-wrap:anywhere}.hero .xl-meta{margin:10px 0 0;font-size:12.5px;line-height:1.8;opacity:.9;overflow-wrap:anywhere}.hero .xl-meta a{color:inherit}
.xl-dl{display:inline-flex;align-items:center;gap:8px;min-height:48px;margin:16px 0 0;padding:10px 22px;border-radius:12px;background:#1d7a45;color:#fff;font-weight:800;font-size:16px;text-decoration:none;border:1px solid #155c34}
.xl-dl::before{content:"";width:18px;height:18px;background:linear-gradient(#fff,#fff) center 2px/3px 10px no-repeat,linear-gradient(135deg,transparent 45%,#fff 45%,#fff 60%,transparent 60%) 2px 6px/8px 8px no-repeat,linear-gradient(225deg,transparent 45%,#fff 45%,#fff 60%,transparent 60%) 8px 6px/8px 8px no-repeat,linear-gradient(#fff,#fff) center bottom/16px 2px no-repeat}
.xl-dl small{font-weight:700;font-size:12px;opacity:.9}
.xl-share{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:14px 0 0;padding:12px 14px;background:#e6f7f3;border:1px solid #bcecd3;border-radius:12px}.xl-share b{font-size:14px;margin-right:4px}
.xl-x,.xl-copy{display:inline-flex;align-items:center;min-height:40px;padding:8px 16px;border-radius:999px;font-weight:800;font-size:14px;text-decoration:none;cursor:pointer;border:1px solid #0a726b}.xl-x{background:#12202f;border-color:#12202f;color:#fff}.xl-copy{background:#fff;color:#0a726b;font-family:inherit}.xl-done{font-size:13px;color:#0a726b;font-weight:700}
.xl-sec{padding:24px 0 6px}.xl-sec>h2{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.xl-sec>h2 small{font-size:13px;color:var(--muted);font-weight:700}.xl-sec h3{margin:14px 0 8px;font-size:17px}
.xl-lead{margin:0 0 12px;color:var(--muted);font-size:14.5px;line-height:1.8}
.xl-box{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:0 0 12px;min-width:0}
.xl-box p{margin:6px 0;font-size:15px;line-height:1.9;overflow-wrap:anywhere}.xl-box ol,.xl-box ul{margin:0;padding-left:1.4em}.xl-box li{font-size:15px;line-height:1.85;margin:6px 0;overflow-wrap:anywhere}
.xl-box .src{font-size:12.5px;color:var(--muted);margin:2px 0 10px}.xl-box .src a{color:var(--muted)}
.xl-box.law{border-left:5px solid #c17a00;background:#fffaf0}.xl-box.ok{border-left:5px solid #0a9a8f}
.xl-shot{display:block;max-width:100%;height:auto;border:1px solid var(--line);border-radius:8px;background:#fff}
.xl-shotwrap{overflow-x:auto}
.xl-cols{margin:0}.xl-cols dt{font-weight:800;font-size:15px;margin:12px 0 2px}.xl-cols dt:first-child{margin-top:0}.xl-cols dd{margin:0;font-size:15px;line-height:1.85;overflow-wrap:anywhere}
.xl-f{list-style:none;margin:0;padding:0}.xl-f li{border-top:1px solid var(--line);padding:12px 0;margin:0}.xl-f li:first-child{border-top:0;padding-top:0}
.xl-f b{display:block;font-size:14.5px}.xl-f code{display:block;margin:6px 0;padding:8px 10px;background:#f3f7f8;border:1px solid #dbe5e8;border-radius:8px;font-size:13.5px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-all;font-family:ui-monospace,Menlo,Consolas,monospace}
.xl-f span{display:block;font-size:14.5px;color:#33414d;line-height:1.8}
.xl-list{list-style:none;margin:0;padding:0}.xl-list li{border-top:1px solid var(--line);padding:11px 2px;font-size:15px;line-height:1.7}.xl-list li:first-child{border-top:0}
.xl-list a{font-weight:800;overflow-wrap:anywhere}.xl-list small{display:block;color:var(--muted);font-size:13px;margin-top:2px}
.xl-cta{background:#12202f;color:#e8f1f2;border-radius:14px;padding:18px 20px;font-size:14.5px;line-height:1.85}.xl-cta a{color:#7fe0d4;font-weight:800}.xl-cta p{margin:6px 0}.xl-cta ul{margin:6px 0;padding-left:1.3em}.xl-cta li{margin:6px 0}
.xl-faq details{border-top:1px solid var(--line);padding:10px 2px}.xl-faq details:first-child{border-top:0}.xl-faq summary{font-weight:800;font-size:15px;cursor:pointer;line-height:1.7}.xl-faq details p{margin:8px 0 2px;font-size:15px;line-height:1.85}
.xl-note{font-size:13px;color:var(--muted);line-height:1.8;border-top:1px dotted var(--line);padding-top:12px}
.xl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.xl-card{display:block;background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 16px;text-decoration:none;color:var(--ink)}
.xl-card b{display:block;font-size:16px;color:var(--blue)}.xl-card span{display:block;font-size:13.5px;color:var(--muted);line-height:1.7;margin-top:4px}
.xl-card img{display:block;width:100%;height:150px;object-fit:cover;object-position:top left;border:1px solid var(--line);border-radius:6px;margin-bottom:8px;background:#fff}
@media(max-width:760px){.xl-grid{grid-template-columns:1fr}}
</style>`

const srcLinks = (keys: string[]) => keys.map((k) => { const s = data.sources[k]; return `<a href="${attr(s.url)}" rel="noopener">${h(s.name)}</a>` }).join('／')
const META = (keys: string[], extra: string) => {
  const official = keys.slice(0, 3)
  return `<p class="xl-meta">${official.length ? `出典: ${official.map((k) => `<a href="${attr(data.sources[k].url)}" rel="noopener">${h(data.sources[k].name.replace(/（[^）]*）$/, ''))}</a>`).join('・')}ほか／` : ''}最終更新日: <time datetime="${UPDATED}">${ymd(UPDATED)}</time>／${extra}</p>`
}
const NOTE = `<p class="xl-note">テンプレートと作り方は、一般的な使い方の例です。法令の扱いで迷うときは、税務署・労働基準監督署や、税理士・社会保険労務士などの専門家に確かめてください。条文は e-Gov 法令検索、制度の説明は国税庁・厚生労働省などの公表資料によります。ファイルにマクロは入っていません。作成: 株式会社エクスブリッジ（名古屋のシステム開発会社）。</p>`
const dlBtn = (p: Page, where: string) => `<a class="xl-dl" href="${fileUrl(p.slug)}" download data-ref="${REF}-${p.slug}-dl-${where}">${h(p.gyomu)}のエクセルをダウンロード<small>（.xlsx）</small></a>`

async function write(rel: string, html: string) {
  const f = path.join(outDir, rel)
  await fs.mkdir(path.dirname(f), { recursive: true })
  await fs.writeFile(f, html)
}
const urls: string[] = []
const INDEX_LD_REF = { '@type': 'CollectionPage', '@id': `${BASE}/#collection`, name: NAME, url: `${BASE}/` }

// ---------- 業務ごと
for (const p of pages) {
  const url = pUrl(p.slug)
  const r = (k: string) => `#ref=${REF}-${p.slug}-${k}`
  const keys = [...new Set((p.law || []).flatMap((l) => l.s))]
  const title = fitLength(32, p.title, `${p.gyomu} テンプレート エクセル`)
  const sent = p.answer.match(/[^。]+。/g) || [p.answer]
  const desc = fitLength(120, sent.join(''), sent.slice(0, 2).join(''), sent[0])
  const ogi = og({ name: p.slug, title: p.ogTitle, chips: p.ogChips, badge: p.gyomu })
  // 関連: 公開済みのものだけ。足りなければほかの公開済みで埋める（後から増えた業務は自動でつながる）
  const rel = p.related.filter((s) => published.has(s) && s !== p.slug)
  for (const q of pages) if (rel.length < 4 && q.slug !== p.slug && !rel.includes(q.slug)) rel.push(q.slug)
  const kapps = p.kapp.map((k) => `<li><a href="${KAPP}/app.php?id=${k.id}${r('kapp')}">${h(k.label)}</a><br>${h(k.why)}</li>`).join('')
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${SHORT}｜${h(p.gyomu)}</p><h1>${h(p.h1)}</h1><p class="lead">${h(p.answer)}</p>${dlBtn(p, 'top')}${META(keys, `<a href="${BASE}/">${SHORT}の一覧</a>`)}</div></section>
<div class="wrap"><p class="crumb"><a href="${BASE}/">${SHORT}</a> › ${h(p.gyomu)}</p>
<section class="xl-sec"><h2>表の画面</h2><p class="xl-lead">${h(p.inside)}</p><div class="xl-box"><div class="xl-shotwrap"><img class="xl-shot" src="${imgUrl(p.slug)}" alt="${attr(`${p.gyomu}のエクセルのテンプレートを印刷したときの画面（記入例入り）`)}" loading="lazy"></div><p style="margin-top:10px">薄い黄色が入力する欄、薄い水色が数式で計算する欄です。</p>${dlBtn(p, 'shot')}</div></section>
<section class="xl-sec"><h2>作り方</h2>
<h3>列の決め方</h3><div class="xl-box"><dl class="xl-cols">${p.columns.map(([a, b]) => `<dt>${h(a)}</dt><dd>${h(b)}</dd>`).join('')}</dl></div>
<h3>使っている数式</h3><div class="xl-box"><ul class="xl-f">${p.formulas.map(([a, f, t]) => `<li><b>${h(a)}</b><code>${h(f)}</code><span>${h(t)}</span></li>`).join('')}</ul></div>
<h3>入力のコツ</h3><div class="xl-box ok"><ul>${p.tips.map((t) => `<li>${h(t)}</li>`).join('')}</ul></div></section>
${p.law?.length ? `<section class="xl-sec"><h2>法令で決まっていること</h2><div class="xl-box law">${p.law.map((l) => `<p>${h(l.t)}</p><p class="src">出典: ${srcLinks(l.s)}</p>`).join('\n')}</div></section>` : ''}
<section class="xl-sec"><h2>エクセルで崩れやすいところ</h2><div class="xl-box"><ul>${p.pitfalls.map((t) => `<li>${h(t)}</li>`).join('')}</ul></div></section>
<section class="xl-sec"><h2>システムに替える目安</h2><p class="xl-lead">エクセルで回っているうちは、エクセルのままで十分です。次のようなことが続くようになったら、${h(p.gyomu)}の作業をシステムに移すと、転記と確認の手間が減らせます。</p><div class="xl-box ok"><ul>${p.switch.map((t) => `<li>${h(t)}</li>`).join('')}</ul></div></section>
<section class="xl-sec"><h2>${h(p.gyomu)}をシステムにするとき</h2><div class="xl-cta">
<p>当社（株式会社エクスブリッジ）は、名古屋のシステム開発会社です。買い切りで自社のサーバーに置ける業務アプリを <a href="${KAPP}/${r('kapp-top')}">Kurage App Store</a> で販売しています。${h(p.gyomu)}に関係するものは次のとおりです。</p>
<ul>${kapps}</ul>
${p.kappNote ? `<p>${h(p.kappNote)}</p>` : ''}
${(p.own || []).map(([l, u]) => `<p><a href="${u}${r('lp')}">${h(l)}</a></p>`).join('')}
<p>いま使っているエクセルの表をもとに、自社の業務に合わせたシステムを作ることもできます。<a href="${GYOMU}${r('gyomu')}">業務システム開発</a>（月額なし・ソースコードつき）をご覧いただくか、<a href="${CONTACT}${r('contact')}">お問い合わせ</a>から、いまのエクセルで困っていることを送ってください。</p></div></section>
<section class="xl-sec"><h2>よくある質問</h2><div class="xl-box xl-faq">${p.faq.map(([q, a]) => `<details open><summary>${h(q)}</summary><p>${h(a)}</p></details>`).join('')}</div></section>
<section class="xl-sec"><h2>関連する業務の表</h2><div class="xl-box"><ul class="xl-list">${rel.map((s) => { const q = published.get(s)!; return `<li><a href="${pUrl(s)}${r('rel')}">${h(q.h1)}</a><small>${h((q.answer.match(/[^。]+。/) || [q.answer])[0])}</small></li>` }).join('')}</ul><p class="src" style="margin-top:8px"><a href="${BASE}/${r('back')}">${SHORT}の一覧へ</a></p></div></section>
<section class="xl-sec">${NOTE}<p class="xl-note" style="border-top:0;padding-top:0">このページの更新日: <time datetime="${UPDATED}">${ymd(UPDATED)}</time></p></section></div>`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: p.h1, url, description: desc, inLanguage: 'ja', datePublished: UPDATED, dateModified: UPDATED, isPartOf: INDEX_LD_REF, about: p.kw.map((k) => k[0]), citation: keys.map((k) => ({ '@type': 'CreativeWork', name: data.sources[k].name, url: data.sources[k].url })), publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'DigitalDocument', name: `${p.gyomu}のエクセルのテンプレート`, url: fileUrl(p.slug), encodingFormat: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', inLanguage: 'ja', image: imgUrl(p.slug), publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: SHORT, item: `${BASE}/` }, { '@type': 'ListItem', position: 2, name: p.gyomu, item: url }] },
  ]
  await write(`${p.slug}.html`, shell(title, desc, url, body, ld, ogi, shareBox(`【${SHORT}】${p.h1} — ${sent[0]}`, url, p.slug)))
  urls.push(url)
}

// ---------- 一覧（公開済みの業務だけを並べる。件数は自動で数える）
{
  const url = `${BASE}/`
  const desc = '請求書・出勤簿・シフト表など、中小企業の業務で使うエクセルの表を、ダウンロードできる xlsx と作り方（列の決め方・使っている数式・法令で決まっていること）つきで1業務1ページにまとめています。エクセルで回らなくなったときの、システムに替える目安も。'
  const lead = '請求書や出勤簿、シフト表のように、どの会社にもある業務の表を、そのまま使えるエクセルと作り方の説明つきで置いています。数式は LibreOffice で再計算して記入例の値を確かめたもので、マクロは入れていません。'
  const ogi = og({ name: 'index', title: '業務の エクセル テンプレート', chips: ['表の作り方', '使っている数式', '法令で決まっていること'], badge: SHORT })
  const card = (p: Page) => `<a class="xl-card" href="${pUrl(p.slug)}#ref=${REF}-index"><img src="${imgUrl(p.slug)}" alt="${attr(`${p.gyomu}のエクセルの画面`)}" loading="lazy"><b>${h(p.gyomu)}</b><span>${h((p.answer.match(/[^。]+。/) || [p.answer])[0])}</span></a>`
  const groups = data.groups.map((g) => ({ g, list: g.slugs.map((s) => published.get(s)).filter((x): x is Page => !!x) })).filter((x) => x.list.length)
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">テンプレートのダウンロードと作り方</p><h1>${NAME}</h1><p class="lead">${h(lead)}</p>${META([], `公開中 ${pages.length}業務`)}</div></section>
<div class="wrap">
${groups.map(({ g, list }) => `<section class="xl-sec" id="${g.id}"><h2>${h(g.name)} <small>${list.length}業務</small></h2><div class="xl-grid">${list.map(card).join('')}</div></section>`).join('\n')}
<section class="xl-sec"><h2>エクセルで回らなくなったら</h2><div class="xl-cta"><p>同じ表をコピーして増やす、複数人で上書きし合う、別の表へ転記する、といった作業が増えてきたら、システムに替えどきです。当社は、買い切りで自社のサーバーに置ける業務アプリを <a href="${KAPP}/#ref=${REF}-index">Kurage App Store</a> で販売し、いまのエクセルをもとにした<a href="${GYOMU}#ref=${REF}-index">業務システム開発</a>も受けています。相談は<a href="${CONTACT}#ref=${REF}-index-contact">お問い合わせ</a>から。</p></div></section>
<section class="xl-sec">${NOTE}</section></div>`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': `${BASE}/#collection`, name: NAME, url, description: desc, inLanguage: 'ja', dateModified: UPDATED, publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'ItemList', name: NAME, itemListElement: pages.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.h1, url: pUrl(p.slug) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: SHORT, item: url }] },
  ]
  await write('index.html', shell(fitLength(32, `${NAME}｜エクスブリッジ`, NAME), desc, url, body, ld, ogi, shareBox(`【${SHORT}】請求書・出勤簿・シフト表など、業務で使うエクセルの表をテンプレートと作り方（数式・法令）つきで。`, url, 'index')))
  urls.unshift(url)
}

await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc><lastmod>${UPDATED}</lastmod></url>`).join('\n')}\n</urlset>\n`)
await fs.writeFile(path.join(root, 'outputs', 'excel-ogp-specs.json'), JSON.stringify(ogSpecs, null, 1))
console.log(`excel: 公開 ${pages.length}業務（一覧の予定 ${data.list.length}）・計 ${urls.length} ページ → ${outDir}（TODAY ${TODAY}）`)
