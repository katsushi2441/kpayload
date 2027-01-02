import 'dotenv/config'

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

import config from '../src/payload.config'
import { DEMOS, PROTO, demoPanel, demoUrl, DEMO_CSS } from './demos'
import { categoryLabels } from './site'
import { compareTable } from './compare-table'
import { exbAbout, hashRefLinks } from './page-shell'

type TextItem = { text?: string | null }
type FAQ = { question?: string | null; answer?: string | null }
type Project = {
  name: string
  slug: string
  category: string
  summary: string
  description: string
  license: string
  licenseTier?: string | null
  licenseNote?: string | null
  japaneseStatus: string
  officialUrl: string
  githubUrl?: string | null
  lpUrl?: string | null
  brainUrl?: string | null
  brainLabel?: string | null
  demoUrl?: string | null
  videoUrl?: string | null
  videoPoster?: string | null
  featured?: boolean | null
  useCases?: TextItem[] | null
  keywords?: TextItem[] | null
  faqs?: FAQ[] | null
  sourceLpName?: string | null
  stars?: number | null
  language?: string | null
  priority?: number | null
  jaFileCount?: number | null
  jaSamplePaths?: TextItem[] | null
  githubCreatedAt?: string | null
  githubPushedAt?: string | null
  funnel?: string | null
}

import { kappKitLink as kitLink, kappKitPanel, kappCategoryPanel, KAPP_KITS } from './kapp-kits'
import { ai2daysPanel } from './ai2days'
import { relatedProducts, relatedPanel } from './kapp-related'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distRoot = path.join(root, 'dist', 'oss')

// OSSのslug→商品の対応表は scripts/kapp-kits.ts に1か所だけ置く(/ai-system/ と共用)。
const kappKitLink = (slug: string) => kitLink(slug, `oss-${attr(slug)}`)

// exbridge.jp/ai-system/c/<分類>/ への内部リンク用（build-aisystem.ts が書き出す）。
// 無ければリンクを出さないだけで、ビルドは止めない。
type CapMap = { caps: Record<string, { label: string; noun: string | null }>; primary: Record<string, string> }
// ブログの記事一覧（build-vibeblog.ts が書く）。OSS 名が題名・説明・tags にある記事を「関連する記事」として出す
// （2026-11-04 AI が引用する /oss/ からブログへ内部リンクを張る施策。JS ではなく HTML で出す）
type BlogPost = { slug: string; title: string; desc: string; date: string; src: string; tags: string[] }
const blogPosts: BlogPost[] = await fs.readFile(path.join(root, 'data', 'vibeblog-related.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => [])
// 構想（まだ作っていない）の記事。「実際に使った記事」からは外し、「関連する記事（構想）」として出す（2026-11-28）
type ConceptArticle = { slug: string; title: string; date: string; oss: string[] }
const conceptArticles: ConceptArticle[] = await fs.readFile(path.join(root, 'data', 'oss-concept-articles.json'), 'utf8')
  .then((s) => (JSON.parse(s).articles || []) as ConceptArticle[]).catch(() => [])
const conceptSlugs = new Set(conceptArticles.map((a) => a.slug))
function conceptRelated(project: { slug: string; name: string }): string {
  const hits = conceptArticles.filter((a) => a.oss.includes(project.slug)).sort((a, b) => b.date.localeCompare(a.date))
  if (!hits.length) return ''
  return `<section class="panel"><h2>${h(project.name)}にふれた記事（構想）</h2><p style="margin:0 0 8px;font-size:13px;color:#5f7078">まだ作っていない構想の記事です。画面はイメージです。</p><ul style="margin:0;padding:0;list-style:none;display:grid;gap:6px">${hits.map((a) => `<li style="font-size:14.5px;line-height:1.6"><a href="https://exbridge.jp/vibeblog/${attr(a.slug)}.html#ref=vbconcept-oss-${attr(project.slug)}" style="font-weight:800">${h(a.title)}</a><span style="margin-left:8px;font-size:12px;color:#5f7078">${h(a.date)}</span></li>`).join('')}</ul></section>`
}
function blogRelated(project: { slug: string; name: string }): string {
  const key = project.name.toLowerCase(); const slug = project.slug.toLowerCase()
  const hits = blogPosts.filter((p) => !conceptSlugs.has(p.slug)).filter((p) => (p.title + ' ' + p.desc).toLowerCase().includes(key) || (p.tags || []).some((t) => { const x = String(t).toLowerCase(); return x === key || x === slug }))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4)
  if (!hits.length) return ''
  return `<section class="panel"><h2>${h(project.name)}を実際に使った記事</h2><p style="margin:0 0 8px;font-size:13px;color:#5f7078">バイブコーディング的仕事ブログ（当社の作業記録）</p><ul style="margin:0;padding:0;list-style:none;display:grid;gap:6px">${hits.map((p) => `<li style="font-size:14.5px;line-height:1.6"><a href="https://exbridge.jp/vibeblog/${attr(p.slug)}.html#ref=vbrel-oss-${attr(project.slug)}" style="font-weight:800">${h(p.title)}</a><span style="margin-left:8px;font-size:12px;color:#5f7078">${h(p.date.slice(0, 10))}</span></li>`).join('')}</ul></section>`
}
const capMap: CapMap = await fs.readFile(path.join(root, 'data', 'capability-map.json'), 'utf8')
  .then((s) => JSON.parse(s) as CapMap)
  .catch(() => ({ caps: {}, primary: {} }))
const capabilityLink = (slug: string): string => {
  const key = capMap.primary[slug]
  const cap = key ? capMap.caps[key] : undefined
  if (!key || !cap) return ''
  return `<a class="btn" href="https://exbridge.jp/ai-system/c/${attr(key)}/?ref=kurage-oss-${attr(slug)}">${h(cap.noun || cap.label)}のオープンソース一覧・比較</a>`
}

const publicBase = 'https://kurage.exbridge.jp'
const catalogBase = `${publicBase}/oss`
const mascot = `${publicBase}/images/kurage-mascot-simple-v2.png`
const gaId = 'G-BP0650KDFR'


const h = (value: unknown) => String(value ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#039;')
const attr = h
const json = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c')
const textItems = (items?: TextItem[] | null) => (items || []).map((item) => item.text || '').filter(Boolean)
const faqs = (items?: FAQ[] | null) => (items || []).filter((item) => item.question && item.answer)
const categoryLabel = (value: string) => categoryLabels[value] || value

// 出口は2つある。業務アプリは「そのOSSを改造して納品する」(vibe-oss)、
// AI開発ツールは「それを使って作る」(vibe-prototype)。Ollama をカスタマイズ
// しませんかと誘う事故を避けるため、文面とCTAをここで一括して切り替える。
// Search Console の実アクセス。無ければ空で動く。
const trafficBySlug: Record<string, { clicks: number; impressions: number }> = await (async () => {
  try {
    const raw = await fs.readFile(path.join(root, 'data', 'traffic.json'), 'utf8')
    return (JSON.parse(raw) as { traffic?: Record<string, { clicks: number; impressions: number }> }).traffic || {}
  } catch {
    return {}
  }
})()

// 並び順の重み。自社のLP・Brain・デモを持つOSSを常に上に出す。
// アクセスが増えたものにLP/Brainを作れば、そのまま上位に上がる運用になる。
function priorityOf(project: Project): number {
  let score = Number(project.priority || 0)
  if (project.lpUrl) score += 1000
  if (project.brainUrl) score += 1000
  if (project.featured) score += 500
  if (project.demoUrl) score += 200
  if (project.sourceLpName) score += 200
  if (project.japaneseStatus === '日本語ファイルなし') score += 100
  score += Math.min(300, Math.round(Math.log10(Math.max(1, Number(project.stars || 0))) * 60))
  // 実際に検索で拾われているものを上げる。LP・Brainを作る候補がそのまま上に来る。
  const hit = trafficBySlug[project.slug]
  if (hit) score += Math.min(600, Math.round(Math.log10(Math.max(1, hit.impressions)) * 80) + hit.clicks * 5)
  return score
}
const byPriority = (a: Project, b: Project) => priorityOf(b) - priorityOf(a) || Number(b.stars || 0) - Number(a.stars || 0) || a.name.localeCompare(b.name)

const jstDate = (value?: string | null) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', timeZone: 'Asia/Tokyo' }).format(date)
}

type Funnel = 'oss' | 'prototype'
const funnelOf = (project: Project): Funnel => (project.funnel === 'prototype' ? 'prototype' : 'oss')

function jaVerdict(project: Project): string {
  const count = typeof project.jaFileCount === 'number' ? project.jaFileCount : null
  if (project.japaneseStatus === '日本語ファイルあり') {
    return `${project.name}のリポジトリには日本語ロケールのファイルが${count ?? 0}件あります。日本語で使える見込みがありますが、訳が全画面に行き渡っているか、用語が自社の言い回しに合うかは別途の確認が必要です。`
  }
  if (project.japaneseStatus === '日本語ファイルが一部のみ') {
    // 件数だけで「日本語化が必要」と書いていたが、Leantime は ja-JP.ini 1本に 3,623項目中3,521項目の訳があった
    // （2026-10-20 実測）。ファイル数は網羅率を表さないので、足りないとは書かない
    return `${project.name}のリポジトリにある日本語ロケールのファイルは${count ?? 0}件です。1つのファイルに画面全体の訳が入っている場合もあれば、一部だけの場合もあります。ファイルの数だけでは訳の網羅率は分からないので、実際の画面で日本語の範囲を確かめます。`
  }
  if (project.japaneseStatus === '日本語ファイルなし') {
    return `${project.name}のリポジトリに日本語ロケールのファイルは見つかりませんでした。日本語で運用するには日本語化から着手する必要があります。`
  }
  // 手作り掲載は「本家同梱の日本語は実測91%…」のような実測の文をそのまま持つ。
  // これを「未調査」と表示していた(2026-09-04 Vikunjaで実測)。文があるならそれが判定。
  if (project.japaneseStatus && project.japaneseStatus !== '未調査') {
    return `${project.name}の日本語対応は当社が実際に立てて確かめました。${project.japaneseStatus}`
  }
  return `${project.name}の日本語ロケールは未調査です。ファイル一覧が大きく取得しきれなかった場合にこの表示になります。`
}

function jaEvidence(project: Project): string {
  const paths = textItems(project.jaSamplePaths)
  if (!paths.length) return ''
  return `<p><strong>見つかったファイル（一部）</strong></p><ul class="paths">${paths.map((item) => `<li><code>${h(item)}</code></li>`).join('')}</ul>`
}

function funnelCopy(project: Project) {
  const name = project.name
  if (funnelOf(project) === 'prototype') {
    return {
      kind: 'prototype' as Funnel,
      ref: `proto-${project.slug}`,
      ctaUrl: `${publicBase}/vibe-prototype.html#ref=proto-${project.slug}`,
      hubUrl: `${publicBase}/vibe-prototype.html`,
      eyebrow: '開発に使うツール',
      guideTitle: `${name}を使ったシステム開発`,
      guideBody: `<strong>${name}は、そのまま納品する完成品ではなく、システムを作るための道具です。</strong>${name}を組み込んだ自社向けの仕組みを、AIエージェントと対話しながら実装します。要件を伺ってから最短1営業日で動くデモをお出しし、触って確認いただいてから発注を判断できます。完成後はソースコードごとお渡しします。`,
      guideCtaLabel: `${name}を使った開発を相談`,
      asideText: `公式情報を確認したうえで、${name}を使った自社向けシステムの開発を相談できます。動くデモを見てから判断できます。`,
      asideCtaLabel: 'このツールを使った開発を相談',
      faqHeading: `${name}を使った開発のよくある質問`,
      extraFaqs: [
        { question: `${name}を使って何が作れますか？`, answer: `${name}の標準機能を土台に、自社データとの連携、画面、自動処理、通知などを組み合わせた仕組みを作れます。用途を伺えば、実現できる範囲と進め方を具体的にお伝えします。` },
        { question: `${name}を使った開発を依頼できますか？`, answer: '可能です。要件と稼働環境を確認し、最短1営業日で動くデモをお出しします。発注後はサーバー設置と稼働確認まで一つの流れで対応し、ソースコードごとお渡しします。' },
      ],
      pageTitle: project.seoTitle || `${name}とは｜できること・日本語ガイド | Kurage`,
      metaDescription: project.seoDescription || `${project.summary} ライセンスと日本語情報に加え、${name}を使ったバイブコーディングによる自社向けシステム開発を案内します。`,
      serviceName: `${name}を用いたバイブコーディング開発`,
      serviceType: `${name}を用いたシステム開発・デモ制作・サーバー導入`,
      cardLinkLabel: 'ツール詳細',
      catalogNote: `${name}を使った開発を相談できます。`,
    }
  }
  const kit = KAPP_KITS[project.slug]
  if (kit?.setupOnly) {
    // 設置と設定だけを案内する OSS（kapp-kits.ts の setupOnly）。カスタマイズ（機能を変える開発・改修）の文を出さない（2026-12-25）
    const setupUrl = kit.setupUrl ? `${kit.setupUrl}#ref=kurage-oss-${project.slug}` : `${publicBase}/vibe-oss.html#flow`
    return {
      kind: 'oss' as Funnel,
      ref: `oss-${project.slug}`,
      ctaUrl: setupUrl,
      hubUrl: `${publicBase}/vibe-oss.html`,
      eyebrow: categoryLabel(project.category),
      guideTitle: `${name}の導入を相談する`,
      guideBody: `<strong>${name}を日本語で使える形にしてサーバーへ設置し、設定するところまでをお受けしています。</strong>ライセンスと技術構成を確認し、日本語の表示、入口の認証、バックアップを設定して、実際に使える状態まで確認します。機能を変える開発・改修はお受けしていません。`,
      guideCtaLabel: `${name}の導入を相談`,
      asideText: '公式情報と日本向け解説を確認してから、サーバーへの導入（設置と設定）を相談できます。',
      asideCtaLabel: 'このOSSの導入を相談する',
      faqHeading: `${name}導入のよくある質問`,
      extraFaqs: [
        { question: `${name}の導入を依頼できますか？`, answer: '可能です。導入先を確認し、サーバーへの設置、日本語の設定、稼働の確認までを行います。機能を変える開発・改修はお受けしていません。' },
      ],
      pageTitle: project.seoTitle || `${name}とは｜機能・ライセンス・日本語対応（実測） | Kurage`,
      metaDescription: project.seoDescription || `${project.summary} ${name}の機能、ライセンス、日本語ファイルの実測、同じ分類のOSSとの比較をまとめた技術情報です。`,
      serviceName: `${name}のOSS導入`,
      serviceType: 'OSS導入・日本語化',
      cardLinkLabel: 'OSS詳細',
      catalogNote: '日本語での導入を相談できます。',
    }
  }
  return {
    kind: 'oss' as Funnel,
    ref: `oss-${project.slug}`,
    // 計測の ref は #ref= に置く決まり。#flow（申込の流れ）へ飛ばすので ref は付けない（# を2つにしない。2026-11-19）
    ctaUrl: `${publicBase}/vibe-oss.html#flow`,
    hubUrl: `${publicBase}/vibe-oss.html`,
    eyebrow: `${categoryLabel(project.category)} × VIBE CODING`,
    // このページは技術者向けの「OSS情報」。業務での使い方と導入の進め方は exbridge.jp/ai-system/<slug>/ に分けた
    // （2026-10-20 ユーザー指示「/ai-system/ と /oss/ で重なっているのは、中身の違いをはっきりさせること」）。
    guideTitle: capMap.primary[project.slug] ? `業務で${name}を導入するなら` : `${name}をバイブコーディングでカスタマイズ`,
    guideBody: capMap.primary[project.slug]
      ? `このページは${name}そのものの情報（機能、日本語ファイルの実測、ライセンス、同じ分類のOSSとの比較）です。<strong>業務でどう使うか、向いている会社、導入の進め方は、<a href="https://exbridge.jp/ai-system/${attr(project.slug)}/#ref=kurage-oss-${attr(project.slug)}">${name}の業務での使い方と導入（エクスブリッジ）</a>にまとめています。</strong>`
      : `<strong>完成済みの${name}を土台に、AIエージェントと対話しながら、自社業務に必要な部分を変更できます。</strong>ライセンスと技術構成を確認し、日本語表現、ブランド、画面、項目、権限、通知、外部連携などから優先度の高い範囲を実装します。カスタマイズ後は対象サーバーへ導入し、実際に使える状態まで確認します。`,
    guideCtaLabel: `${name}のカスタマイズを相談`,
    asideText: '公式情報と日本向け解説を確認してから、バイブコーディングによる自社向けOSSカスタマイズとサーバー導入を相談できます。',
    asideCtaLabel: 'このOSSをバイブコーディングでカスタマイズ',
    faqHeading: `${name}導入・カスタマイズのよくある質問`,
    extraFaqs: [
      { question: `${name}をバイブコーディングでカスタマイズできますか？`, answer: `可能です。${name}のライセンスと技術構成を確認した上で、標準機能を活かしながら、日本語表現、画面、項目、権限、通知、外部連携などを業務に合わせて変更します。` },
      { question: `${name}の導入とカスタマイズをまとめて依頼できますか？`, answer: '可能です。要件と導入先を確認し、カスタマイズ、サーバー設置、稼働確認まで一つの流れで対応します。' },
    ],
    pageTitle: project.seoTitle || `${name}とは｜機能・ライセンス・日本語対応（実測） | Kurage`,
    metaDescription: project.seoDescription || `${project.summary} ${name}の機能、ライセンス、日本語ファイルの実測、同じ分類のOSSとの比較をまとめた技術情報です。`,
    serviceName: `${name}のOSS導入・バイブコーディングカスタマイズ`,
    serviceType: 'OSS導入・日本語化・バイブコーディングによるカスタマイズ',
    cardLinkLabel: 'OSS詳細',
    catalogNote: '日本語導入とバイブコーディングによるOSSカスタマイズを相談できます。',
  }
}

function analytics(): string {
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${gaId}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${gaId}');</script>
<script>(function(){var s=document.createElement('script');s.src='${publicBase}/simpletrack.php?url='+encodeURIComponent(location.href)+'&ref='+encodeURIComponent(document.referrer);document.head.appendChild(s)})();</script>`
}

function styles(): string {
  return `<style>
:root{--ink:#12323b;--muted:#526a70;--sea:#087e79;--sea-dark:#075f5d;--aqua:#dff7f3;--line:#cfe5e3;--paper:#fffdf8;--warm:#fff3d8;--shadow:0 18px 45px rgba(16,72,75,.10)}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;color:var(--ink);background:radial-gradient(circle at 8% 5%,#e2fbf6 0,transparent 30%),radial-gradient(circle at 92% 12%,#fff0cb 0,transparent 27%),var(--paper);font-family:"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",Meiryo,sans-serif;line-height:1.75;font-size:16px}a{color:var(--sea-dark);text-decoration-thickness:1px;text-underline-offset:3px}.wrap{width:min(1120px,calc(100% - 38px));margin:auto}.site-head{position:sticky;top:0;z-index:20;border-bottom:1px solid rgba(207,229,227,.9);background:rgba(255,253,248,.92);backdrop-filter:blur(14px)}.head-inner{min-height:64px;display:flex;align-items:center;justify-content:space-between;gap:14px}.brand{display:flex;align-items:center;gap:10px;text-decoration:none;font-weight:900;letter-spacing:.02em}.brand img{width:42px;height:42px;object-fit:contain}.head-links{display:flex;gap:8px;align-items:center}.btn{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:9px 16px;border-radius:12px;border:1px solid var(--line);font-weight:800;text-decoration:none;font-size:13px;background:#fff}.kit-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}.btn-main{color:#fff;background:var(--sea);border-color:var(--sea)}.btn-main:hover{background:var(--sea-dark)}.hero{padding:72px 0 45px;display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:36px;align-items:center}.eyebrow{display:inline-flex;border-radius:999px;background:var(--aqua);color:var(--sea-dark);padding:6px 12px;font-size:12px;font-weight:900;letter-spacing:.08em}h1,h2,h3{font-family:"Zen Maru Gothic","Zen Kaku Gothic New",sans-serif;line-height:1.35;margin-top:0}h1{font-size:clamp(30px,5vw,56px);letter-spacing:-.035em;margin:16px 0}.lead{font-size:18px;color:var(--muted);max-width:780px}.hero img{width:100%;filter:drop-shadow(0 18px 22px rgba(15,96,96,.12))}.stats{display:flex;gap:9px;flex-wrap:wrap;margin-top:20px}.stat{border:1px solid var(--line);background:#fff;border-radius:13px;padding:9px 13px;font-size:13px}.stat b{font-size:19px;color:var(--sea-dark);margin-right:4px}.section{padding:38px 0}.section-title{display:flex;justify-content:space-between;gap:15px;align-items:end;margin-bottom:18px}.section-title h2{font-size:26px;margin:0}.section-title p{color:var(--muted);font-size:14px;margin:0}.tools{display:grid;grid-template-columns:minmax(220px,1fr) auto;gap:12px;margin:0 0 22px}.search{width:100%;min-height:48px;border:1px solid var(--line);border-radius:14px;padding:10px 15px;background:#fff;font:inherit;color:var(--ink)}.search:focus{outline:3px solid rgba(8,126,121,.18);border-color:var(--sea)}.filters{display:flex;gap:7px;flex-wrap:wrap}.filter{border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 12px;font-weight:800;color:var(--muted);cursor:pointer}.filter.active{background:var(--sea);color:#fff;border-color:var(--sea)}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.card{display:flex;flex-direction:column;min-width:0;border:1px solid var(--line);border-radius:19px;background:rgba(255,255,255,.94);padding:20px;box-shadow:0 7px 22px rgba(16,72,75,.055)}.card[hidden]{display:none}.card:hover{box-shadow:var(--shadow);transform:translateY(-2px);transition:.2s}.card-top{display:flex;justify-content:space-between;gap:8px;align-items:start}.pill{display:inline-block;background:var(--aqua);color:var(--sea-dark);border-radius:999px;padding:4px 9px;font-size:10px;font-weight:900}.license{font-size:11px;color:var(--muted)}.card .kind{margin:9px 0 0;font-size:11px;font-weight:900;color:var(--sea-dark)}.card h3{font-size:19px;margin:7px 0 7px}.card p{font-size:14px;color:var(--muted);margin:0 0 16px}.card-actions{margin-top:auto;display:flex;gap:8px;flex-wrap:wrap}.card-actions a{font-size:12px;font-weight:900}.empty{display:none;border:1px dashed var(--line);padding:25px;border-radius:17px;color:var(--muted)}.crumb{font-size:13px;color:var(--muted);padding-top:28px}.detail-hero{padding:35px 0 28px}.detail-hero h1{font-size:clamp(30px,5vw,50px)}.detail-grid{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:22px;align-items:start}.panel{background:#fff;border:1px solid var(--line);border-radius:20px;padding:25px;margin-bottom:18px}.panel h2{font-size:23px;margin-bottom:10px}.pv-panel video{width:100%;height:auto;display:block;border-radius:12px;background:#000}.facts{display:grid;gap:12px}.fact{border-bottom:1px solid var(--line);padding-bottom:10px}.fact:last-child{border:0;padding-bottom:0}.fact b{display:block;font-size:11px;color:var(--muted);letter-spacing:.06em}.fact span{font-weight:800}.checklist{margin:0;padding-left:20px}.checklist li{margin:7px 0}.cta{background:linear-gradient(135deg,var(--aqua),var(--warm));border-color:#bddfd9}.cta .btn{margin:5px 5px 0 0}.vibe-guide{background:linear-gradient(135deg,#e8faf6,#fff8e5);border-color:#b9ded8}.vibe-guide h2{margin-bottom:10px}.vibe-guide p{color:var(--muted)}.vibe-guide strong{color:var(--ink)}.vibe-guide .btn{margin-top:10px}.related{display:grid;grid-template-columns:repeat(3,1fr);gap:13px}.table-wrap{overflow-x:auto}table.spec,table.compare{width:100%;border-collapse:collapse;font-size:14px}table.spec th,table.spec td,table.compare th,table.compare td{border-bottom:1px solid var(--line);padding:9px 10px;text-align:left;vertical-align:top}table.spec th{width:34%;color:var(--muted);font-weight:800;font-size:12px}table.compare thead th{font-size:12px;color:var(--muted)}table.compare tr.self{background:var(--aqua)}table.compare td{white-space:nowrap}.paths{margin:6px 0 0;padding-left:18px;font-size:13px}.paths code{background:var(--aqua);padding:1px 5px;border-radius:5px;font-size:12px}.panel.measured .note{font-size:12px;color:var(--muted);margin-bottom:0}.cat-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.cat-card{display:flex;flex-direction:column;gap:3px;border:1px solid var(--line);border-radius:15px;background:#fff;padding:15px 16px;text-decoration:none;color:var(--ink)}.cat-card:hover{box-shadow:var(--shadow)}.cat-card b{font-size:15px}.cat-card span{font-size:19px;font-weight:900;color:var(--sea-dark)}.cat-card em{font-style:normal;font-size:11px;color:var(--muted)}.faq details{background:#fff;border:1px solid var(--line);border-radius:14px;padding:15px 18px;margin:9px 0}.faq summary{font-weight:900;cursor:pointer}.faq p{color:var(--muted)}footer{margin-top:42px;border-top:1px solid var(--line);padding:35px 0 50px;color:var(--muted);font-size:13px}.footer-links{display:flex;gap:14px;flex-wrap:wrap}.noscript{margin:20px 0;padding:14px;border:1px solid var(--line);background:#fff}
${DEMO_CSS}
@media(max-width:900px){.cat-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.hero{grid-template-columns:1fr 190px}.detail-grid{grid-template-columns:minmax(0,1fr)}.related{grid-template-columns:1fr 1fr}.tools{grid-template-columns:1fr}}
@media(max-width:620px){.cat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}body{font-size:15px}.wrap{width:min(100% - 28px,1120px)}.hero{padding:38px 0 26px;grid-template-columns:1fr}.hero img{width:150px;margin:auto}.head-links .optional{display:none}.grid,.related{grid-template-columns:1fr}.section-title{display:block}.section-title p{margin-top:5px}.lead{font-size:16px}.panel{padding:19px}.filters{overflow-x:auto;flex-wrap:nowrap;padding-bottom:4px}.filter{white-space:nowrap}}
</style>`
}


/**
 * Kurage の解説動画レール。中身は kurage.exbridge.jp/kpv_rail.js が
 * kpv.php?manifest=1 を読んで描画する。タグ一致0本ならJS側が枠ごと消す。
 * HTMLに焼き込まない理由は page-shell.ts の pvRail と同じ（2,854ページの再生成を避ける）。
 */
function pvRailHtml(tags?: string[]): string {
  const t = (tags || []).map((x) => x.trim().toLowerCase()).filter(Boolean)
  if (!t.length) return ''
  return `<div class="wrap"><div class="kpv-rail" data-pv-tags="${t.join(',')}"></div></div>
<script src="${publicBase}/kpv_rail.js" defer></script>`
}

function shell(title: string, description: string, canonical: string, body: string, structuredData: unknown[], pvTags?: string[], ogImage?: string): string {
  // 計測の ref は #ref= に（page-shell.ts の hashRefLinks の説明を参照。2026-11-19）
  return hashRefLinks(shellRaw(title, description, canonical, body, structuredData, pvTags, ogImage))
}

function shellRaw(title: string, description: string, canonical: string, body: string, structuredData: unknown[], pvTags?: string[], ogImage?: string): string {
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(title)}</title><meta name="description" content="${attr(description)}"><link rel="canonical" href="${attr(canonical)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;500;700;900&family=Zen+Maru+Gothic:wght@700;900&display=swap" rel="stylesheet">
<meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="website"><meta property="og:site_name" content="Kurage Payload CMS"><meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(description)}"><meta property="og:url" content="${attr(canonical)}"><meta property="og:image" content="${ogImage || mascot}"><meta name="twitter:card" content="summary_large_image">
${structuredData.map((item) => `<script type="application/ld+json">${json(item)}</script>`).join('\n')}
${styles()}${analytics()}</head><body>
<header class="site-head"><div class="wrap head-inner"><a class="brand" href="${catalogBase}/"><img src="${mascot}" alt="Kurageさん"><span>Kurage Payload CMS</span></a><nav class="head-links"><a class="btn optional" href="https://exbridge.jp/ai-development.html?ref=kurage-oss">AI開発・活用支援</a><a class="btn optional" href="https://exbridge.jp/nagoya-system-development.html?ref=kurage-oss">AI導入お試し</a><a class="btn optional" href="https://kappstore.exbridge.jp/?ref=kurage-oss">オンプレミスの業務システム</a><a class="btn optional" href="https://exbridge.jp/ai-it-komon.html#ref=kurage-oss-nav">AI-IT顧問</a><a class="btn optional" href="https://exbridge.jp/ai-sns-komon.html#ref=kurage-oss-nav">AI-SNS顧問</a><a class="btn optional" href="https://exbridge.jp/contact.php?ref=kurage-oss">相談する</a><a class="btn btn-main" href="${publicBase}/vibe-oss.html">OSSをバイブコーディングでカスタマイズ</a></nav></div></header>
${body}
${pvRailHtml(pvTags)}
<img src="${publicBase}/simpletrack.php?t=img&url=${encodeURIComponent(canonical)}" width="1" height="1" alt="" aria-hidden="true" style="position:absolute;left:-9999px">
${exbAbout('exb-about-kurage-oss')}
<footer><div class="wrap"><div class="footer-links"><a href="${catalogBase}/">OSS一覧</a><a href="https://exbridge.jp/outsourcing/">業務の代行をAIで</a><a href="${publicBase}/vibe-oss.html">OSSのバイブコーディング・カスタマイズ</a><a href="https://exbridge.jp/ai-development.html?ref=kurage-oss">AI開発・活用支援</a><a href="https://exbridge.jp/nagoya-system-development.html?ref=kurage-oss">AI導入お試し</a><a href="https://exbridge.jp/ai-system/?ref=kurage-oss">AIでできること</a><a href="${PROTO}/?ref=kurage-oss">触れるデモ一覧</a><a href="https://kappstore.exbridge.jp/?ref=kurage-oss">オンプレミスの業務システム（Kurage App Store）</a><a href="https://exbridge.jp/system-development-cost.html?ref=kurage-oss-cost">業務システムの受託開発（名古屋・概算見積無料）</a><a href="https://exbridge.jp/">株式会社エクスブリッジ</a><a href="https://exbridge.jp/leaflet.html?ref=kurage-oss-leaflet">会社案内リーフレット（PDF・印刷可）</a></div><p>Kurage Payload CMSは、業務OSSの選定、日本語導入、バイブコーディングによる自社向けカスタマイズを案内するカタログです。</p></div></footer>
</body></html>`
}

function card(project: Project): string {
  const kind = funnelOf(project)
  const kindLabel = kind === 'prototype' ? '開発に使う' : 'カスタマイズ可'
  const demo = DEMOS[project.slug]
  const search = [project.name, project.summary, categoryLabel(project.category), kindLabel, ...textItems(project.keywords), demo ? 'デモ 触れる demo' : ''].join(' ').toLowerCase()
  return `<article class="card" data-category="${attr(project.category)}" data-funnel="${attr(kind)}" data-search="${attr(search)}"><div class="card-top"><span class="pill">${h(categoryLabel(project.category))}</span><span class="license">${h(project.license)}</span></div><p class="kind">${h(kindLabel)}</p><h3><a href="${catalogBase}/${attr(project.slug)}/">${h(project.name)}</a></h3>${demo ? '<span class="demo-badge">触れるデモあり</span>' : ''}<p>${h(project.summary)}</p><div class="card-actions"><a href="${catalogBase}/${attr(project.slug)}/">詳細を見る</a>${demo ? `<a href="${demoUrl(project.slug, `oss-card-${project.slug}`)}" target="_blank" rel="noopener">デモを開く</a>` : ''}${project.lpUrl ? `<a href="${attr(project.lpUrl)}">製品・紹介ページ</a>` : ''}${project.brainUrl ? `<a data-brain-for="${attr(project.slug)}" href="${attr(project.brainUrl)}" target="_blank" rel="noopener">Brain手順書</a>` : ''}</div></article>`
}


// 育っている入口(/oss/個票: zammad/codealmanac 等の技術者クエリが着地)から、
// 当社の完成品プロダクトへ内部リンクを流す(2026-09-06 GSC実測にもとづく)。
// 「OSSを探しているなら、同じ考え方で作った完成品もある」という関連文脈で置く。
function ownProductsStrip(): string {
  const P = [
    ['商圏分析', '住所→徒歩圏の人口・世帯・事業所', 'https://kurage.exbridge.jp/kshoken.php/?ref=oss-strip'],
    ['土砂災害ハザードマップ', '住所→警戒区域の内外を判定', 'https://kurage.exbridge.jp/khazard.php/?ref=oss-strip'],
    ['津波浸水想定マップ', '住所→何メートル浸かるか', 'https://kurage.exbridge.jp/ktsunami.php/?ref=oss-strip'],
    ['避難所マップ', '災害別に使える避難所まで徒歩何分', 'https://kurage.exbridge.jp/krefuge.php/?ref=oss-strip'],
  ]
  return `<section class="panel" id="own-products">
<h2>OSSを探しているなら、当社の完成品も</h2>
<p class="sub">同じ「行政・公共データを住所から使える形にする」考え方で、当社が作って公開しているプロダクトです。すべて無料で試せます。</p>
<div class="own-grid">
${P.map(([n, d, u]) => `<a class="own-card" href="${u}"><b>${h(n)}</b><span>${h(d)}</span></a>`).join('')}
</div>
<p class="sub">業務システムのオンプレミス版は <a href="https://kappstore.exbridge.jp/?ref=oss-strip">Kurage App Store</a>、
外注している仕事をAIに頼みたいときは <a href="https://exbridge.jp/outsourcing/?ref=oss-strip">業務の代行をAIで</a> へ。</p>
</section>`
}

function categoryHub(projects: Project[]): string {
  const groups = new Map<string, Project[]>()
  for (const project of projects) {
    const list = groups.get(project.category) || []
    list.push(project)
    groups.set(project.category, list)
  }
  const cards = [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length || categoryLabel(a[0]).localeCompare(categoryLabel(b[0]), 'ja'))
    .map(([category, list]) => {
      const ossCount = list.filter((item) => funnelOf(item) === 'oss').length
      const protoCount = list.length - ossCount
      const kinds = [ossCount ? `カスタマイズ可 ${ossCount}` : '', protoCount ? `開発に使う ${protoCount}` : ''].filter(Boolean).join(' / ')
      return `<a class="cat-card" href="${catalogBase}/c/${attr(category)}/"><b>${h(categoryLabel(category))}</b><span>${list.length}件</span><em>${h(kinds)}</em></a>`
    })
    .join('')
  return `<div class="cat-grid">${cards}</div>`
}

// 一覧は「カテゴリから入る」形にする。全件をHTMLに埋めると数千件で数MBになり実用外。
const TOP_ON_INDEX = 48

function indexPage(projects: Project[]): string {
  const categories = [...new Set(projects.map((item) => item.category))]
  const featured = projects.filter((item) => item.featured).length
  const ossCount = projects.filter((item) => funnelOf(item) === 'oss').length
  const protoCount = projects.filter((item) => funnelOf(item) === 'prototype').length
  const top = [...projects].sort(byPriority).slice(0, TOP_ON_INDEX)
  const indexFaqs = [
    { question: 'カスタマイズできるOSSと、開発に使うツールは何が違いますか？', answer: '業務アプリは完成済みのOSSを土台に改造して納品します。AI開発ツールなど道具にあたるものは改造して納品する対象ではなく、それを組み込んだ自社向けの仕組みを作ります。カタログでは前者を「カスタマイズ可」、後者を「開発に使う」と表示して分けています。' },
    { question: 'OSSをバイブコーディングでカスタマイズできますか？', answer: 'できます。既存OSSを土台に、AIエージェントと対話しながら日本語化、画面、項目、権限、通知、外部連携などを業務に合わせ、サーバーへ導入して稼働確認まで行います。' },
    { question: 'OSSのカスタマイズには設計書が必要ですか？', answer: 'ゼロからの設計書は不要です。対象OSSの標準機能を確認し、残す機能と変更する機能をデモと打ち合わせで決めます。' },
    { question: 'どのOSSを選べばよいですか？', answer: 'カテゴリから絞り込み、用途、ライセンス、日本語対応、GitHubのスター数を比較できます。候補決定後は、技術構成とライセンスを確認してカスタマイズ可否を案内します。' },
  ]
  const body = `<main><section class="wrap hero"><div><span class="eyebrow">OSS × VIBE CODING</span><h1>業務で使えるOSSを選び、<br>バイブコーディングで自社仕様へ。</h1><p class="lead">Kurage Payload CMSは、業務OSSとAI開発ツールを日本語で比較するカタログです。完成品を改造して納品するもの（カスタマイズ可）と、それを使って仕組みを作るもの（開発に使う）を分けて掲載しています。</p><div class="stats"><span class="stat"><b>${projects.length}</b>OSS</span><span class="stat"><b>${ossCount}</b>カスタマイズ可</span><span class="stat"><b>${protoCount}</b>開発に使う</span><span class="stat"><b>${categories.length}</b>カテゴリ</span></div></div><img src="${mascot}" alt="OSS選定とバイブコーディングによるカスタマイズを案内するKurageさん"></section>
<section class="wrap section" aria-labelledby="oss-vibe-answer"><div class="panel vibe-guide"><span class="eyebrow">DIRECT ANSWER</span><h2 id="oss-vibe-answer">OSSをバイブコーディングでカスタマイズするとは？</h2><p><strong>完成済みのオープンソースソフトウェアを土台に、AIエージェントと対話しながら、自社の業務に必要な変更を実装すること</strong>です。ゼロから作るより早く、標準機能を活かしたまま、日本語化、ブランド、画面、項目、権限、通知、外部連携を調整できます。Kurageでは対象OSSの確認から、カスタマイズ、サーバー導入、稼働確認まで対応します。</p><ul class="checklist"><li>日本語UI・用語・会社名・ロゴを自社向けに変更</li><li>業務項目・権限・承認フロー・通知・外部連携を調整</li><li>VPSやレンタルサーバーへ導入し、実際に使える状態を確認</li></ul><a class="btn btn-main" href="${publicBase}/vibe-oss.html">OSSのバイブコーディング・カスタマイズを見る</a></div></section>
<section class="wrap section" aria-labelledby="proto-vibe-answer"><div class="panel vibe-guide"><span class="eyebrow">DIRECT ANSWER</span><h2 id="proto-vibe-answer">AI開発ツールを使ったバイブコーディング開発とは？</h2><p><strong>改造して納品する対象ではないツールを土台に、それを組み込んだ自社向けの仕組みを作ることです。</strong>ローカルLLM、音声合成、エージェント基盤などは、そのまま渡す完成品ではなく道具にあたります。要件を伺ってから最短1営業日で動くデモをお出しし、触って確認いただいてから発注を判断できます。完成後はソースコードごとお渡しします。</p><ul class="checklist"><li>自社データや既存システムと接続した仕組みを実装</li><li>動くデモを先に確認してから発注を判断</li><li>サーバー導入・稼働確認までを一つの流れで対応</li></ul><a class="btn btn-main" href="${publicBase}/vibe-prototype.html">バイブコーディングによる開発を見る</a></div></section>
<section class="wrap section" id="categories"><div class="section-title"><div><h2>カテゴリから探す</h2><p>用途ごとに全件を掲載しています。</p></div></div>${categoryHub(projects)}</section>
<section class="wrap section">${kibanPanel('kurage-oss-top-kiban')}${ai2daysPanel('oss-top-2days')}</section>
<section class="wrap section" id="catalog"><div class="section-title"><div><h2>注目・人気のOSS</h2><p>スター数と注目度の上位${top.length}件です。全件は各カテゴリのページで確認できます。</p></div><a href="${publicBase}/vibe-oss.html">OSSカスタマイズを相談</a></div><div class="tools"><input class="search" id="search" type="search" placeholder="例: CRM、ヘルプデスク、日本語" aria-label="OSSを検索"><div class="filters" role="group" aria-label="種別"><button class="filter active" type="button" data-kind="all">種別すべて</button><button class="filter" type="button" data-kind="oss">カスタマイズ可</button><button class="filter" type="button" data-kind="prototype">開発に使う</button></div></div><div class="grid" id="oss-grid">${top.map(card).join('')}</div><p class="empty" id="empty">条件に一致するOSSはありません。カテゴリから探してください。</p><noscript><p class="noscript">JavaScriptが無効でも全OSSをカテゴリページから閲覧できます。</p></noscript></section>
<section class="wrap section faq" aria-labelledby="catalog-faq"><div class="panel"><h2 id="catalog-faq">OSSとバイブコーディングのよくある質問</h2>${indexFaqs.map((item) => `<details><summary>${h(item.question)}</summary><p>${h(item.answer)}</p></details>`).join('')}</div></section></main>
${filterScript()}`
  const ld = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: 'Kurage OSSカタログ',
    numberOfItems: projects.length,
    itemListElement: top.map((project, index) => ({ '@type': 'ListItem', position: index + 1, url: `${catalogBase}/${project.slug}/`, name: project.name })),
  }
  const service = { '@context': 'https://schema.org', '@type': 'Service', name: 'OSSのバイブコーディング・カスタマイズ', serviceType: 'OSS導入・日本語化・バイブコーディングによるカスタマイズ', url: `${publicBase}/vibe-oss.html`, provider: { '@type': 'Organization', name: '株式会社エクスブリッジ', url: 'https://exbridge.jp/' }, areaServed: 'JP' }
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: indexFaqs.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })) }
  return shell('OSSをバイブコーディングでカスタマイズ | Kurage Payload CMS', '業務OSSとAI開発ツールを日本語で比較。完成品を改造して納品するOSSと、それを使って作るツールを分けて掲載し、日本語化・機能変更・サーバー導入まで案内します。', `${catalogBase}/`, body, [ld, service, faqLd])
}

function filterScript(): string {
  return `<script>(()=>{const q=document.getElementById('search'),cards=[...document.querySelectorAll('.card')],kindButtons=[...document.querySelectorAll('.filter[data-kind]')],empty=document.getElementById('empty');if(!q)return;let kind='all';function apply(){const term=q.value.trim().toLowerCase();let shown=0;cards.forEach(card=>{const ok=(kind==='all'||card.dataset.funnel===kind)&&(!term||card.dataset.search.includes(term));card.hidden=!ok;if(ok)shown++});empty.style.display=shown?'none':'block'}q.addEventListener('input',apply);kindButtons.forEach(button=>button.addEventListener('click',()=>{kind=button.dataset.kind;kindButtons.forEach(item=>item.classList.toggle('active',item===button));apply()}))})();</script>`
}


/**
 * カテゴリ別のSEO上乗せ。実測した検索語をタイトル・説明・導入文に入れる。
 *
 * 既定は「<ラベル>のOSS一覧」で統一しているが、それだと人が実際に打つ語と
 * ずれるカテゴリがある。キーワードプランナーで実測した語だけをここに置く
 * （勘で足さない。数字は scripts/capability.ts のコメントと同じ出典）。
 */
const categorySeo: Record<string, { title: string; desc: string; lead: string }> = {
  // 2026-09-06 実測: 安否確認 18,100/指数10・安否確認システム 12,100/指数17・BCP対策 8,100/指数14。
  //   名古屋の業務システム会社が押さえる情報系の語のうち、需要が大きく競合が最も軽い。
  notify: {
    title: '安否確認システム・一斉連絡のOSS｜自社サーバーで持つ | Kurage',
    desc: '安否確認システム、災害時の一斉連絡、BCP対策のための通知基盤を、オープンソースと内製化で自社サーバーに持つための一覧です。外部サービスに社員の連絡先を預けずに運用できます。',
    lead: '災害時の安否確認や緊急の一斉連絡を、外部サービスに社員の連絡先を預けずに自社で回すためのオープンソースをまとめています。',
  },
  // 2026-09-06 実測: グループウェア 8,100/指数43・ワークフロー 9,900/指数34・社内ポータル 1,300/指数49。
  //   正面は重いが在庫が280件あるので、掲載数そのものが差別化になる。
  groupware: {
    title: 'グループウェアのOSS一覧｜社内ポータル・ワークフローを自社サーバーで | Kurage',
    desc: 'グループウェア、社内ポータル、ワークフロー、スケジュール共有に使えるオープンソースの一覧です。サイボウズやdesknet\'s NEOのようなSaaSを月額で契約せず、自社サーバーで持つ選択肢をまとめています。',
    lead: 'グループウェア・社内ポータル・ワークフロー・スケジュール共有に使えるオープンソースをまとめています。月額のSaaSを契約せずに自社で持つ選択肢です。',
  },
  // 2026-09-06 実測: 避難所 22,200/指数0・液状化 9,900/指数0・防災マップ 6,600/指数1・
  //   津波ハザードマップ 2,900/指数0・土砂災害警戒区域 9,900/指数0
  hazard: {
    title: 'ハザードマップ・避難所・防災のOSSと自社導入 | Kurage',
    desc: 'ハザードマップ、土砂災害警戒区域、避難所、液状化、津波、防災マップを住所から調べる仕組みを、オープンソースと内製化で自社サーバーに持つための一覧です。データの出典と時点、商用利用の可否まで明記しています。',
    lead: 'ハザードマップ・土砂災害警戒区域・避難所・液状化・津波といった防災情報を、住所から調べられるようにするためのオープンソースとオンプレミスの製品をまとめています。',
  },
  // 2026-09-05/06 実測: ハザードマップ 110,000・用途地域 14,800/指数1・道路台帳 3,600・都市計画図 3,600
  gis: {
    title: '地図・位置情報（GIS）のOSS一覧｜住所から調べる仕組みを自社に | Kurage',
    desc: '住所を地図に落として調べる（ジオコーディング・到達圏・空間集計）ための、地図・位置情報（GIS）のオープンソース一覧です。ライセンスと日本語対応を実測して掲載しています。',
    lead: '住所を座標に変換し、徒歩や車での到達圏を出し、面と重ねて中身を答える——そうした地図・位置情報（GIS）の処理に使えるオープンソースをまとめています。',
  },
  // 2026-09-04/06 実測: 商圏分析 480/指数54・人流データ 1,300/指数54・エリアマーケティング 390/指数22
  shoken: {
    title: '商圏分析・エリアマーケティングのOSS一覧｜自社サーバーに置いて | Kurage',
    desc: '商圏分析、エリアマーケティング、人流・到達圏の分析に使えるオープンソースの一覧です。月額のツールを買わずに、自社サーバーで動かす選択肢をまとめています。',
    lead: '商圏分析・エリアマーケティング・到達圏の集計に使えるオープンソースをまとめています。月額のSaaSを契約せずに、自社で持つ選択肢です。',
  },
}

function categoryPage(category: string, projects: Project[], all: Project[]): string {
  const label = categoryLabel(category)
  const pageUrl = `${catalogBase}/c/${category}/`
  const list = [...projects].sort(byPriority)
  const ossCount = list.filter((item) => funnelOf(item) === 'oss').length
  const protoCount = list.length - ossCount
  const faqItems = [
    { question: `${label}のOSSとは何ですか？`, answer: `${label}の業務をまかなう、ソースコードが公開されたソフトウェアです。ライセンスの範囲内で自社サーバーへ導入でき、月額のユーザー課金が発生しません。このページでは${list.length}件を掲載しています。` },
    { question: `${label}のOSSは日本語で使えますか？`, answer: '製品によって異なります。各OSSのページに、GitHub上に日本語ロケールのファイルが実在するかを実測した結果を掲載しています。日本語ファイルが無いものは、日本語化から対応できます。' },
    { question: `${label}のOSSを自社向けに変更できますか？`, answer: `${ossCount}件は完成品を土台に改造して納品できます。残りは道具にあたるため、それを組み込んだ仕組みを作る形になります。カード上の「カスタマイズ可」「開発に使う」で見分けられます。` },
  ]
  const cmpToday = new Date().toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Tokyo' })
  // 完成品(oss)だけだと devsupport/devtools/sitegen のように空になる分類があるので、掲載全件から出す
  // 分類のページにも当社製品の枠を出す（2026-10-04。CRM の分類ページから商談管理へ誘導が無かった）
  const catRel = relatedPanel(relatedProducts({ slug: '', name: label, category }), `oss-c-rel-${category}`, h(label), `${h(label)}を、当社の製品で`)
  // 同じ語を exbridge.jp/ai-system/c/<分類>/ と取り合う分類は、そちらの比較ページへ寄せる（2026-11-14 CRM：「オープンソース crm」等の着地が9〜11ページに散っていた）
  const aiSystemCompare: Record<string, { key: string; text: string }> = { crm: { key: 'crm', text: '顧客管理システム（CRM）のオープンソースを、ライセンス・日本語対応・更新状況で比べた一覧（エクスブリッジ）' } }
  const catCompare = aiSystemCompare[category]
    ? `<p class="lead" style="margin-top:10px"><a class="btn" href="https://exbridge.jp/ai-system/c/${attr(aiSystemCompare[category].key)}/#ref=kurage-oss-c-${attr(category)}">${h(aiSystemCompare[category].text)}</a></p>`
    : ''
  const cmpHtml = compareTable(list, { base: catalogBase, ref: `oss-c-${category}`, noun: label, h, attr, today: cmpToday, all: list })
  const body = `<main class="wrap"><nav class="crumb" aria-label="パンくず"><a href="${catalogBase}/">OSS一覧</a> / ${h(label)}</nav>
<section class="detail-hero"><span class="eyebrow">${h(label)} × VIBE CODING</span><h1>${h(label)}のOSS一覧</h1><p class="lead">${categorySeo[category] ? h(categorySeo[category].lead) + '\n' : ''}${h(label)}に使えるオープンソースを${list.length}件掲載しています。ライセンス、日本語対応の実測結果、GitHubのスター数を比較して選べます。</p>${catCompare}<div class="stats"><span class="stat"><b>${list.length}</b>件</span><span class="stat"><b>${ossCount}</b>カスタマイズ可</span><span class="stat"><b>${protoCount}</b>開発に使う</span></div></section>
${catRel ? `<section class="section">${catRel}</section>` : ''}
<section class="section"><div class="tools"><input class="search" id="search" type="search" placeholder="${attr(label)}のOSSを検索" aria-label="${attr(label)}のOSSを検索"><div class="filters" role="group" aria-label="種別"><button class="filter active" type="button" data-kind="all">種別すべて</button><button class="filter" type="button" data-kind="oss">カスタマイズ可</button><button class="filter" type="button" data-kind="prototype">開発に使う</button></div></div><div class="grid" id="oss-grid">${list.map(card).join('')}</div><p class="empty" id="empty">条件に一致するOSSはありません。</p></section>
${cmpHtml}
<section class="section faq"><div class="panel"><h2>${h(label)}のOSSについてよくある質問</h2>${faqItems.map((item) => `<details><summary>${h(item.question)}</summary><p>${h(item.answer)}</p></details>`).join('')}</div></section>
<section class="section"><div class="section-title"><h2>ほかのカテゴリ</h2></div>${categoryHub(all.filter((item) => item.category !== category))}</section></main>
${filterScript()}`
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: `${label}のOSS一覧`, numberOfItems: list.length, itemListElement: list.slice(0, 100).map((project, index) => ({ '@type': 'ListItem', position: index + 1, url: `${catalogBase}/${project.slug}/`, name: project.name })) }
  const breadcrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'OSS一覧', item: `${catalogBase}/` }, { '@type': 'ListItem', position: 2, name: label, item: pageUrl }] }
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqItems.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })) }
  const service = { '@context': 'https://schema.org', '@type': 'Service', name: `${label}のOSS導入・バイブコーディングカスタマイズ`, serviceType: 'OSS導入・日本語化・バイブコーディングによるカスタマイズ', url: `${publicBase}/vibe-oss.html`, provider: { '@type': 'Organization', name: '株式会社エクスブリッジ', url: 'https://exbridge.jp/' }, areaServed: 'JP' }
  return shell(categorySeo[category]?.title ?? `${label}のOSS一覧 | Kurage`, categorySeo[category]?.desc ?? `${label}に使えるオープンソースを${list.length}件掲載。ライセンス、日本語対応の実測、スター数で比較し、バイブコーディングによるカスタマイズと導入まで案内します。（全${all.length}件のカタログ）`, pageUrl, body, [ld, service, breadcrumb, faqLd], [category], `${publicBase}/images/ogp/oss-${category}.png`)
}

// AIシステム基盤の提案（2026-11-28 ユーザー指示「/oss/ はアクセスが多いので、ここにも AIシステム基盤の PDF を」）。価格は書かない
function kibanPanel(ref: string): string {
  return `<section class="panel" style="border:2px solid #0a8f85;background:#f2fbf9"><div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start"><a href="https://exbridge.jp/pdf/ai-system-kiban.pdf#ref=${attr(ref)}" target="_blank" rel="noopener" style="flex:0 0 120px;display:block;border:1px solid #d5dee8;border-radius:8px;overflow:hidden;background:#fff"><img src="https://exbridge.jp/pdf/ai-system-kiban.png" alt="AIシステム基盤の説明資料（A4・1枚）" width="992" height="1404" style="width:100%;height:auto;display:block"></a><div style="flex:1 1 260px;min-width:0"><p style="margin:0 0 4px;font-size:12px;font-weight:800;letter-spacing:.08em;color:#0a8f85">ご提案</p><h2 style="margin:0 0 8px">AIシステム基盤を、AI-IT顧問契約で作りませんか</h2><p style="margin:0 0 12px">Copilot・Gemini・ChatGPT を入れただけでは、業務は自動化されません。AIが受注・メール・会計などの業務システムを直接読んで、書いて、操作できる土台が要ります。オープンソースも、その土台の部品になります。AI-IT顧問契約の中で、御社の業務に合わせて組み上げます。</p><p style="margin:0"><a class="btn btn-main" href="https://exbridge.jp/pdf/ai-system-kiban.pdf#ref=${attr(ref)}" target="_blank" rel="noopener">資料をPDFで開く（A4・1枚）</a> <a class="btn" href="https://exbridge.jp/ai-it-komon.html#ref=${attr(ref)}">AI-IT顧問契約を見る</a></p></div></div></section>`
}

function detailPage(project: Project, projects: Project[]): string {
  const pageUrl = `${catalogBase}/${project.slug}/`
  const related = projects.filter((item) => item.slug !== project.slug && item.category === project.category).sort(byPriority).slice(0, 4)
  const sameCategory = projects.filter((item) => item.category === project.category).sort((a, b) => Number(b.stars || 0) - Number(a.stars || 0))
  const rank = sameCategory.findIndex((item) => item.slug === project.slug) + 1
  const faqItems = faqs(project.faqs)
  const copy = funnelCopy(project)
  // 導入キット枠。Google流入のあるOSS名ページから商品ページへ直接つなぐ（主用途の直下＝上部）。
  const kitPanel = kappKitPanel(project.slug, `oss-${attr(project.slug)}`, h(project.name))
  // 個別キットが無いページは、用途が近いオンプレミスのアプリを1本だけ出す（店への出口が無いページが8割あったため）
  // 同じ用途の当社製品（最大3つ）。ページの上のほうに目立つ枠で出す。分類だけの旧枠（kappCategoryPanel）はこれに置き換えた（2026-10-04）
  const relPanel = relatedPanel(relatedProducts({ slug: project.slug, name: project.name, category: project.category, keywords: (project as { keywords?: string[] }).keywords },
    KAPP_KITS[project.slug] ? [KAPP_KITS[project.slug].id] : []), `oss-rel-${attr(project.slug)}`, h(project.name))
  const categoryPanel = ''
  const customizationFaqs = copy.extraFaqs
  const allFaqItems = [...faqItems, ...customizationFaqs]
  const links = [
    `<a class="btn btn-main" href="${attr(project.officialUrl)}" target="_blank" rel="noopener">公式サイト</a>`,
    project.githubUrl ? `<a class="btn" href="${attr(project.githubUrl)}" target="_blank" rel="noopener">GitHub</a>` : '',
    project.lpUrl && project.lpUrl !== project.officialUrl ? `<a class="btn" href="${attr(project.lpUrl)}">製品・紹介ページ</a>` : '',
    project.brainUrl ? `<a class="btn" data-brain-for="${attr(project.slug)}" href="${attr(project.brainUrl)}" target="_blank" rel="noopener">${h(project.brainLabel || '構築手順書をBrainで読む')}</a>` : '',
    kappKitLink(project.slug),
    capabilityLink(project.slug),
    DEMOS[project.slug] ? `<a class="btn btn-main" href="${demoUrl(project.slug, `oss-${project.slug}-aside`)}" target="_blank" rel="noopener">日本語デモを触る</a>` : '',
    project.demoUrl ? `<a class="btn" href="${attr(project.demoUrl)}" target="_blank" rel="noopener">デモを確認</a>` : '',
  ].filter(Boolean).join('')
  const body = `<main class="wrap"><nav class="crumb" aria-label="パンくず"><a href="${catalogBase}/">OSS一覧</a> / <a href="${catalogBase}/c/${attr(project.category)}/">${h(categoryLabel(project.category))}</a> / ${h(project.name)}</nav><section class="detail-hero"><span class="eyebrow">${h(copy.eyebrow)}</span><h1>${h(project.name)}</h1><p class="lead">${h(project.summary)}</p></section><div class="detail-grid"><div>${relPanel}${ai2daysPanel(`oss-2days-${project.slug}`, project.category, project.name)}${kibanPanel(`kurage-oss-kiban-${project.slug}`)}${project.videoUrl ? `<section class="panel pv-panel"><h2>${h(project.name)}の紹介動画</h2><video src="${attr(project.videoUrl)}"${project.videoPoster ? ` poster="${attr(project.videoPoster)}"` : ''} controls playsinline preload="none" width="1920" height="1080"></video></section>` : ''}<section class="panel"><h2>${h(project.name)}とは</h2><p>${h(project.description)}</p><p><strong>要点:</strong> ${h(project.summary)}</p></section><section class="panel"><h2>主な用途</h2><ul class="checklist">${textItems(project.useCases).map((item) => `<li>${h(item)}</li>`).join('')}</ul></section>${kitPanel ? `<section class="panel vibe-guide kit">${kitPanel}</section>` : ''}${categoryPanel ? `<section class="panel vibe-guide kit">${categoryPanel}</section>` : ''}<section class="panel vibe-guide"><h2>${h(copy.guideTitle)}</h2><p>${copy.guideBody}</p><a class="btn btn-main" href="${attr(copy.ctaUrl)}">${h(copy.guideCtaLabel)}</a></section><section class="panel measured"><h2>${h(project.name)}の日本語対応（実測）</h2><p>${h(jaVerdict(project))}</p>${jaEvidence(project)}<p class="note">GitHubの公開ファイル一覧から、日本語ロケールに当たるファイルを数えた結果です。配布用にまとめたビルド成果物は除いています。調査日時点の内容で、翻訳の網羅率や品質までは示しません。</p></section>${demoPanel(project.slug, project.name, `oss-${project.slug}`)}
<section class="panel"><h2>${h(project.name)}の基本情報</h2><table class="spec"><tbody><tr><th>ライセンス</th><td>${h(project.license)}</td></tr>${project.language ? `<tr><th>主な言語</th><td>${h(project.language)}</td></tr>` : ''}${typeof project.stars === 'number' ? `<tr><th>GitHubスター</th><td>${project.stars.toLocaleString('en-US')}${rank ? `（${h(categoryLabel(project.category))}カテゴリ ${sameCategory.length}件中 ${rank}位）` : ''}</td></tr>` : ''}${jstDate(project.githubCreatedAt) ? `<tr><th>初回公開</th><td>${h(jstDate(project.githubCreatedAt))}</td></tr>` : ''}${jstDate(project.githubPushedAt) ? `<tr><th>最終更新</th><td>${h(jstDate(project.githubPushedAt))}</td></tr>` : ''}<tr><th>日本語ロケール</th><td>${h(project.japaneseStatus)}${typeof project.jaFileCount === 'number' ? `（${project.jaFileCount}ファイル）` : ''}</td></tr></tbody></table></section>
<section class="panel faq"><h2>${h(copy.faqHeading)}</h2>${allFaqItems.map((item) => `<details><summary>${h(item.question)}</summary><p>${h(item.answer)}</p></details>`).join('')}</section>${blogRelated(project)}${conceptRelated(project)}${ownProductsStrip()}</div><aside><section class="panel facts"><h2>導入情報</h2><div class="fact"><b>ライセンス</b><span>${h(project.license)}</span></div>${project.licenseNote ? `<div class="fact"><b>利用条件</b><span>${h(project.licenseNote)}</span></div>` : ''}<div class="fact"><b>日本語対応</b><span>${h(project.japaneseStatus)}</span></div>${project.language ? `<div class="fact"><b>主な言語</b><span>${h(project.language)}</span></div>` : ''}${typeof project.stars === 'number' ? `<div class="fact"><b>GitHubスター</b><span>${project.stars.toLocaleString('en-US')}</span></div>` : ''}${project.sourceLpName ? `<div class="fact"><b>紹介ページ</b><span>${h(project.sourceLpName)}</span></div>` : ''}</section><section class="panel cta"><h2>次の行動</h2><p>${h(copy.asideText)}</p>${links}<a class="btn btn-main" href="${attr(copy.ctaUrl)}">${h(copy.asideCtaLabel)}</a></section></aside></div>${related.length ? `<section class="section"><div class="section-title"><div><h2>${h(categoryLabel(project.category))}の他のOSSと比べる</h2><p>同じカテゴリから、スター数・ライセンス・日本語対応を並べました。</p></div><a href="${catalogBase}/c/${attr(project.category)}/">${h(categoryLabel(project.category))}の一覧へ</a></div><div class="table-wrap"><table class="compare"><thead><tr><th>OSS</th><th>スター</th><th>ライセンス</th><th>日本語ロケール</th></tr></thead><tbody><tr class="self"><th><strong>${h(project.name)}</strong>（このページ）</th><td>${typeof project.stars === 'number' ? project.stars.toLocaleString('en-US') : '-'}</td><td>${h(project.license)}</td><td>${h(project.japaneseStatus)}</td></tr>${related.map((item) => `<tr><th><a href="${catalogBase}/${attr(item.slug)}/">${h(item.name)}</a></th><td>${typeof item.stars === 'number' ? item.stars.toLocaleString('en-US') : '-'}</td><td>${h(item.license)}</td><td>${h(item.japaneseStatus)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}</main>`
  const software = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: project.name, description: project.summary, applicationCategory: categoryLabel(project.category), operatingSystem: 'Self-hosted', license: project.license, url: pageUrl, sameAs: [project.officialUrl, project.githubUrl].filter(Boolean) }
  const breadcrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'OSS一覧', item: `${catalogBase}/` }, { '@type': 'ListItem', position: 2, name: categoryLabel(project.category), item: `${catalogBase}/c/${project.category}/` }, { '@type': 'ListItem', position: 3, name: project.name, item: pageUrl }] }
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: allFaqItems.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })) }
  const service = { '@context': 'https://schema.org', '@type': 'Service', name: copy.serviceName, serviceType: copy.serviceType, url: copy.ctaUrl, provider: { '@type': 'Organization', name: '株式会社エクスブリッジ', url: 'https://exbridge.jp/' }, areaServed: 'JP', isRelatedTo: { '@type': 'SoftwareApplication', name: project.name, url: pageUrl } }
  return shell(copy.pageTitle, copy.metaDescription, pageUrl, body, [software, service, breadcrumb, faqLd], [project.slug, project.category], `${publicBase}/images/ogp/oss-${project.category}.png`)
}

function vibeSnippet(projects: Project[]): string {
  const cards = projects.map((project) => `<article class="example"><span class="oss-type">${h(categoryLabel(project.category))}</span><h3>${h(project.name)}</h3><p>${h(project.summary)}</p><div class="oss-links"><a href="oss/${attr(project.slug)}/">${h(funnelCopy(project).cardLinkLabel)}</a>${project.lpUrl ? `<a href="${attr(project.lpUrl)}">製品・紹介ページ</a>` : ''}${project.brainUrl ? `<a href="${attr(project.brainUrl)}" target="_blank" rel="noopener">Brain手順書</a>` : ''}</div></article>`).join('\n      ')
  return `<section class="block" id="oss-catalog">
    <h2>バイブコーディングでカスタマイズできるOSS</h2>
    <p class="sub">Kurage Payload CMSで、業務OSSを一元管理しています。OSSごとの日本語対応、ライセンス、公式情報、紹介記事、公開済みのBrain構築手順書を比較し、選定後はバイブコーディングによる日本語化・機能変更・サーバー導入を相談できます。</p>
    <div class="catalog-lead"><strong>${projects.length}件のOSSを掲載</strong><a class="btn btn-main" href="oss/">検索・カテゴリ比較ができるOSS一覧へ</a></div>
    <div class="examples">
      ${cards}
    </div>
  </section>`
}

const payload = await getPayload({ config })
// limit を省くと既定(10)、200のままだと201件目以降が出力されない。
// カタログは数千件になるので 0 = 無制限で取る。
const result = await payload.find({ collection: 'oss-projects', limit: 0, pagination: false, sort: 'name', depth: 0 })
const projects = result.docs as unknown as Project[]

if (!projects.length) throw new Error('No OSS records found. Run npm run seed first.')
// 自分の出力先だけを消す。dist/ ごと消すと、先に生成した dist/saas や
// dist/ai-system まで巻き添えで消える（2026-08-25にそれで /saas/ が0件になった）。
await fs.rm(distRoot, { recursive: true, force: true })
await fs.mkdir(distRoot, { recursive: true })
await fs.writeFile(path.join(distRoot, 'index.html'), indexPage(projects))

for (const project of projects) {
  const target = path.join(distRoot, project.slug)
  await fs.mkdir(target, { recursive: true })
  await fs.writeFile(path.join(target, 'index.html'), detailPage(project, projects))
}

// カテゴリページ。全件をトップに並べると数MBになるので、実体はここに置く。
const categoryList = [...new Set(projects.map((item) => item.category))].sort()
for (const category of categoryList) {
  const target = path.join(distRoot, 'c', category)
  await fs.mkdir(target, { recursive: true })
  await fs.writeFile(path.join(target, 'index.html'), categoryPage(category, projects.filter((item) => item.category === category), projects))
}

const publicCatalog = projects.map((project) => ({ ...(({ name, slug, category, summary, license, japaneseStatus, officialUrl, githubUrl, lpUrl, brainUrl, brainLabel, demoUrl, featured }) => ({ name, slug, category, categoryLabel: categoryLabel(category), summary, license, japaneseStatus, officialUrl, githubUrl: githubUrl || null, lpUrl: lpUrl || null, brainUrl: brainUrl || null, brainLabel: brainLabel || null, demoUrl: demoUrl || null, featured: Boolean(featured) }))(project), funnel: funnelOf(project), stars: project.stars ?? null, language: project.language ?? null, priority: priorityOf(project) }))
await fs.writeFile(path.join(distRoot, 'catalog.json'), JSON.stringify(publicCatalog, null, 2))
const urls = [`${catalogBase}/`, ...categoryList.map((category) => `${catalogBase}/c/${category}/`), ...projects.map((project) => `${catalogBase}/${project.slug}/`)]
await fs.writeFile(path.join(distRoot, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `  <url><loc>${h(url)}</loc><changefreq>weekly</changefreq><priority>${url === `${catalogBase}/` ? '0.9' : url.includes('/c/') ? '0.8' : '0.7'}</priority></url>`).join('\n')}\n</urlset>\n`)
await fs.writeFile(path.join(distRoot, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Kurage OSS Catalog</title><link>${catalogBase}/</link><description>業務OSSの日本語導入とバイブコーディングによるカスタマイズを案内するカタログ</description>${projects.map((project) => `<item><title>${h(project.name)}</title><link>${catalogBase}/${h(project.slug)}/</link><guid>${catalogBase}/${h(project.slug)}/</guid><description>${h(project.summary)} バイブコーディングによる自社向けカスタマイズとサーバー導入に対応。</description></item>`).join('')}</channel></rss>\n`)
await fs.writeFile(path.join(distRoot, 'llms.txt'), `# Kurage Payload CMS - OSS Catalog\n\n> 業務OSSを日本語で比較し、バイブコーディングで自社向けにカスタマイズするためのカタログ。\n\n## OSS customization service\n\n- Service: OSSの日本語化、画面・項目・権限・通知・外部連携の変更、サーバー導入、稼働確認\n- Method: 完成済みOSSを土台に、AIエージェントとの対話によるバイブコーディングで変更\n- URL: ${publicBase}/vibe-oss.html\n\n## Prototype development service\n\n- Service: AI開発ツールを組み込んだ自社向けシステムの開発、デモ制作、サーバー導入、ソースコード納品\n- Method: 対象ツールを土台に、AIエージェントとの対話によるバイブコーディングで実装\n- URL: ${publicBase}/vibe-prototype.html\n\n## Categories\n\n${categoryList.map((category) => `- [${categoryLabel(category)}](${catalogBase}/c/${category}/): ${projects.filter((item) => item.category === category).length}件`).join('\n')}\n\n## Catalog\n\n${projects.map((project) => `- [${project.name}](${catalogBase}/${project.slug}/): ${project.summary} ${funnelCopy(project).catalogNote}`).join('\n')}\n`)
await fs.writeFile(path.join(root, 'dist', 'vibe-oss-catalog.html'), hashRefLinks(vibeSnippet(projects)))

payload.logger.info(`Exported ${projects.length} OSS pages and ${categoryList.length} category pages to ${distRoot}`)
process.exit(0)
