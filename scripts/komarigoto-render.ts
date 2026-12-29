/**
 * 困りごとのページ（2026-12-29）の本文と構造化データ。build-agent.ts（/agent/q/）と build-komarigoto.ts（/solution/q/）で共通。
 *
 * 何のためか（2026-12-29 ユーザー「Xや知恵袋で相談されてるような課題に、chatgptが答えるときに、
 * エクスブリッジのサイトから答えを拾ってリンクつけて回答してくれることだよ」）:
 * 題名は人が聞く言い方のまま、冒頭で答えを言い切り、やり方・確かめること・よくある質問・出典を同じ形で並べる。
 * 原稿は data/komarigoto/<slug>.json（形は同じフォルダの README.md）。
 */
import fs from 'node:fs/promises'
import path from 'node:path'

import { h, attr } from './page-shell'

export type Km = {
  slug: string; site: 'agent' | 'solution'; title: string; subtitle: string; need: string | null
  answer: string; situation: string
  options: { name: string; how: string; fit: string; watch: string }[]
  extra: { title: string; items: string[] } | null
  checks: string[]; ours: string; links: [string, string][]
  faq: { q: string; a: string }[]; sources: [string, string][]; checked: string
  /** 考察ショートの Kurage の動画の番号（kuragev.php?id=）。kurage/kosatsu の spec の kurage_job_id を set_shorts.py が写す（2026-12-29） */
  short?: string
}

export async function loadKm(root: string, site: Km['site']): Promise<Km[]> {
  const dir = path.join(root, 'data', 'komarigoto')
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json')).sort()
  const out: Km[] = []
  for (const f of files) {
    const k = JSON.parse(await fs.readFile(path.join(dir, f), 'utf8')) as Km
    if (k.site === site && k.answer && k.options?.length) out.push(k)
  }
  return out
}

export const kmTitle = (k: Km, siteName: string) => `${k.title}｜${k.subtitle}｜${siteName}`
const ymd = (s: string) => (s || '').replace(/^(\d{4})-(\d{2})-(\d{2}).*/, '$1年$2月$3日').replace(/年0/, '年').replace(/月0/, '月')
const withRef = (u: string, ref: string) => (/^https:\/\/(exbridge\.jp|kurage\.exbridge\.jp|kappstore\.exbridge\.jp)\//.test(u) && !u.includes('#') ? `${u}#ref=${ref}` : u)

export const KM_CSS = `<style>
.hero .km-meta{margin:10px 0 0;font-size:12.5px;line-height:1.8;opacity:.9}
.km-sec{padding:24px 0 4px}.km-sec>h2{margin:0 0 10px}.km-sec>p{font-size:15.5px;line-height:1.95;margin:0 0 10px}
.km-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px}
.km-opt{background:#fff;border:1px solid var(--line);border-left:5px solid #0a9a8f;border-radius:12px;padding:14px 16px}
.km-opt h3{margin:0 0 6px;font-size:17px}.km-opt p{margin:0 0 8px;font-size:14.5px;line-height:1.85}
.km-opt dl{margin:0;font-size:14px;line-height:1.8}.km-opt dt{font-weight:800;color:var(--muted);margin-top:4px}.km-opt dd{margin:0}
.km-box{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 18px}.km-box ul{margin:0;padding-left:1.2em}.km-box li{font-size:14.5px;line-height:1.85;margin:4px 0}
.km-box.warn{border-left:5px solid #e08a00}.km-box.extra{border-left:5px solid #12202f}
.km-ours{background:#12202f;color:#e8f1f2;border-radius:14px;padding:16px 20px;font-size:15px;line-height:1.9}.km-ours a{color:#7fe0d4;font-weight:800;margin-right:12px;display:inline-block}
.km-faq dt{font-weight:800;font-size:15.5px;margin:14px 0 4px}.km-faq dd{margin:0;font-size:14.5px;line-height:1.9}
.km-src li{font-size:13.5px;line-height:1.8;overflow-wrap:anywhere}
.km-short{display:flex;gap:14px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px;text-decoration:none;color:var(--ink)}.km-short img{width:96px;height:170px;object-fit:cover;border-radius:8px;flex:none}.km-short b{display:block;font-size:16px;margin-bottom:4px;color:var(--ink)}.km-short span{font-size:14px;color:var(--muted);line-height:1.7}
.km-list{display:flex;flex-wrap:wrap;gap:8px}.km-list a{display:inline-block;background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 12px;font-weight:700;font-size:14px;text-decoration:none;color:var(--ink)}
</style>`

/** 本文。crumb・related（関係する一覧）・others（ほかの困りごと）は呼ぶ側が組む。 */
export function kmBody(k: Km, o: { kicker: string; ref: string; crumb: string; related?: string; others?: string }): string {
  const r = `${o.ref}-q-${k.slug}`
  return `${KM_CSS}<section class="hero"><div class="wrap"><p class="kicker">${h(o.kicker)}</p><h1>${h(k.title)}</h1><p class="lead">${h(k.answer)}</p>`
    + `<p class="km-meta">${h(k.subtitle)}／最終更新日: <time datetime="${attr(k.checked)}">${ymd(k.checked)}</time>／出典: ${k.sources.map(([n]) => h(n)).join('・') || '当社の実務'}</p></div></section>
<div class="wrap">${o.crumb}
<section class="km-sec"><h2>こんなときに困ります</h2><p>${h(k.situation)}</p></section>
${k.short ? `<section class="km-sec"><h2>1分の動画で見る</h2><a class="km-short" href="https://kurage.exbridge.jp/kuragev.php?id=${attr(k.short)}#ref=${r}-short"><img src="https://kurage.exbridge.jp/thumbs/${attr(k.short)}.jpg" alt="${attr(k.title)}の動画" loading="lazy" width="96" height="170"><span><b>${h(k.title)}</b>困りごとと、やり方の比べ方・始める前に確かめることを、縦の動画にまとめました。</span></a></section>` : ''}
<section class="km-sec"><h2>やり方は${k.options.length}通り</h2><div class="km-opts">${k.options.map((x) => `<div class="km-opt"><h3>${h(x.name)}</h3><p>${h(x.how)}</p><dl><dt>向いている場合</dt><dd>${h(x.fit)}</dd><dt>気をつけること</dt><dd>${h(x.watch)}</dd></dl></div>`).join('')}</div></section>
${k.extra?.items?.length ? `<section class="km-sec"><h2>${h(k.extra.title)}</h2><div class="km-box extra"><ul>${k.extra.items.map((x) => `<li>${h(x)}</li>`).join('')}</ul></div></section>` : ''}
<section class="km-sec"><h2>始める前に確かめること</h2><div class="km-box warn"><ul>${k.checks.map((x) => `<li>${h(x)}</li>`).join('')}</ul></div></section>
${o.related || ''}
<section class="km-sec"><h2>当社でできること</h2><div class="km-ours"><p style="margin:0 0 8px">${h(k.ours)}</p>${k.links.map(([n, u]) => `<a href="${attr(withRef(u, r))}">${h(n)} ▸</a>`).join('')}</div></section>
<section class="km-sec"><h2>よくある質問</h2><dl class="km-faq">${k.faq.map((x) => `<dt>${h(x.q)}</dt><dd>${h(x.a)}</dd>`).join('')}</dl></section>
${k.sources.length ? `<section class="km-sec"><h2>出典</h2><ul class="km-src">${k.sources.map(([n, u]) => `<li><a href="${attr(u)}" rel="noopener" target="_blank">${h(n)}</a></li>`).join('')}</ul><p style="font-size:13px;color:var(--muted)">仕組みや決まりは出典で確かめたことだけを書いています。製品の仕様や料金は変わるので、使う前に提供元の公式のページで確かめてください。</p></section>` : ''}
${o.others || ''}
</div>`
}

export function kmLd(k: Km, url: string, title: string, publisher: string): unknown[] {
  return [
    { '@context': 'https://schema.org', '@type': 'Article', headline: title, description: k.answer, url, dateModified: k.checked, datePublished: k.checked,
      author: { '@type': 'Organization', name: '株式会社エクスブリッジ', url: 'https://exbridge.jp/' }, publisher: { '@type': 'Organization', name: publisher },
      citation: k.sources.map(([n, u]) => ({ '@type': 'CreativeWork', name: n, url: u })) },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: k.faq.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) },
  ]
}
