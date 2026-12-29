/**
 * exbridge.jp/solution/q/ — 業務のシステムの困りごとに答えるページ（2026-12-29）。
 *
 * 何のためか（2026-12-29 ユーザー「Xや知恵袋で相談されてるような課題に、chatgptが答えるときに、
 * エクスブリッジのサイトから答えを拾ってリンクつけて回答してくれることだよ」）:
 * 知恵袋と X で聞かれている言い方（kgrowth/scripts/komarigoto_collect.py）を題名にし、冒頭で答えを言い切る。
 * AI・AIエージェントの困りごとは AIエージェント開発トラッカー（build-agent.ts の /agent/q/）に出す。部品は komarigoto-render.ts。
 *
 * 原稿: data/komarigoto/*.json の site: solution
 * 出力: /home/kojima/work/exbridge_jp/solution/q/{<slug>.html, index.html, sitemap.xml}
 *       （build-solution.ts の dist/solution は rsync で重ねるだけで消さないので、q/ は直接書く）
 * 配置: bash scripts/deploy.sh komarigoto
 *   npx tsx scripts/build-komarigoto.ts
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SITE, KURAGE } from './site'
import { TODAY, h, shell as baseShell } from './page-shell'
import { loadKm, kmBody, kmLd, kmTitle } from './komarigoto-render'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = '/home/kojima/work/exbridge_jp/solution/q'
const BASE = `${SITE}/solution/q`
const NAME = '業務のシステムの困りごと'
const REF = 'exbridge-q'
const SHELL = {
  refPrefix: REF,
  base: BASE,
  topLinks: `<a href="${SITE}/ai-it-komon.html#ref=${REF}-nav">AI-IT顧問</a><a href="${SITE}/ai-sns-komon.html#ref=${REF}-nav">AI-SNS顧問</a><a href="${SITE}/sales-partner.html#ref=${REF}-nav">代理店募集</a><a href="${KURAGE}/vibe-prototype.html#ref=${REF}-nav">バイブプロトタイプ</a>`,
  footerLinks: `<a href="${SITE}/company">会社概要</a>　<a href="${BASE}/">${NAME}</a>　<a href="${SITE}/agent/q/#ref=${REF}-foot">AI・AIエージェントの困りごと</a>　<a href="${SITE}/solution/">業種・業務別ソリューション</a>　<a href="${SITE}/excel/#ref=${REF}-foot">業務のエクセル表</a>　<a href="${SITE}/gyomu-system-kaihatsu.html#ref=${REF}-foot">業務システム開発</a>　<a href="${SITE}/contact.php">お問い合わせ</a>`,
}

const kms = await loadKm(root, 'solution')
const url = (slug: string) => `${BASE}/${slug}.html`
const urls: [string, string][] = []
await fs.mkdir(outDir, { recursive: true })

for (const k of kms) {
  const u = url(k.slug)
  const title = kmTitle(k, '株式会社エクスブリッジ')
  const crumb = `<p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${SITE}/solution/">業種・業務別ソリューション</a> › <a href="${BASE}/">${NAME}</a></p>`
  const others = `<section class="km-sec"><h2>ほかの困りごと</h2><div class="km-list">${kms.filter((x) => x.slug !== k.slug).map((x) => `<a href="${url(x.slug)}#ref=${REF}-${k.slug}">${h(x.title)}</a>`).join('')}<a href="${SITE}/agent/q/#ref=${REF}-${k.slug}">AI・AIエージェントの困りごと ▸</a></div></section>`
  const body = kmBody(k, { kicker: `${NAME}｜株式会社エクスブリッジ`, ref: REF, crumb, others })
  await fs.writeFile(path.join(outDir, `${k.slug}.html`), baseShell(title, k.answer, u, body, kmLd(k, u, title, '株式会社エクスブリッジ'), SHELL))
  urls.push([u, k.checked])
}

if (kms.length) {
  const u = `${BASE}/`
  const desc = `中小の会社でよく聞かれる業務のシステムの困りごと${kms.length}件に答えています。それぞれ、やり方の比べ方・始める前に確かめること・よくある質問・出典をまとめました。`
  const body = `<section class="hero"><div class="wrap"><p class="kicker">株式会社エクスブリッジ</p><h1>${NAME}から探す</h1><p class="lead">${h(desc)}</p></div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${SITE}/solution/">業種・業務別ソリューション</a> › ${NAME}</p>
<section style="padding:20px 0">${kms.map((k) => `<p style="margin:0 0 16px"><a href="${url(k.slug)}#ref=${REF}-index" style="font-weight:800;font-size:17px">${h(k.title)}｜${h(k.subtitle)}</a><br><span style="font-size:14.5px;line-height:1.85">${h(k.answer)}</span></p>`).join('')}
<p><a href="${SITE}/agent/q/#ref=${REF}-index">AI・AIエージェントの困りごとはこちら ▸</a></p></section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${NAME}から探す`, url: u, description: desc },
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: kms.map((k, i) => ({ '@type': 'ListItem', position: i + 1, url: url(k.slug), name: k.title })) }]
  await fs.writeFile(path.join(outDir, 'index.html'), baseShell(`${NAME}から探す｜株式会社エクスブリッジ`, desc, u, body, ld, SHELL))
  urls.unshift([u, TODAY])
}

await fs.writeFile(path.join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`)
console.log(`komarigoto: ${kms.length} ページ → ${outDir}`)
