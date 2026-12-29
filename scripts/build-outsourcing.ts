/**
 * exbridge.jp/outsourcing/ を生成する。「外注・代行を探す語」の受け皿。
 *
 * ディレクトリ名の根拠（2026-09-06 実測）:
 *   アウトソーシング 18,100/指数13・BPO 40,500/指数14 と「大きくて軽い」。
 *   当初 /ai-jidoka/ を仮置きしたが「AI 自動化」は590/指数48しかなく不採用。
 *   RPA 49,500/指数32 はツール名検索が主なので、/outsourcing/rpa.html の1枚で拾う。
 *
 * なぜ作るか（2026-09-06 実測）:
 *   外注先を探す語には実需要がある（SNS運用代行 14,800/指数63・経理代行 1,600/
 *   入札882〜4,684円・記帳代行 1,900）。
 *   **2026-12-27 から、当社がAIで代行する（済んだ仕事を納める）窓口にした**（利用者の指示
 *   「代行会社じゃありませんってもう書かなくていい。代行できる」）。頼み方は2つ：代行（見積り）と、
 *   仕組みごと社内に作る（AI-IT顧問契約・月16時間・税別16万円）。引き受ける範囲は data/outsourcing-daikou.yaml。
 *   業務の外注先を探す会社が業種から入れるように、業種別のページも同じ場所に作る。
 *   業務ごとに『外注するとどうなるか／AIで自動化するとどうなるか』を
 *   具体で書き分ける（データは data/outsourcing-list.json。発明しない）。
 *
 * 出力: dist/outsourcing/<slug>.html ＋ index.html ＋ sitemap.xml
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'

import { SITE, KURAGE } from './site'
import { shell as baseShell, TODAY } from './page-shell'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASE = `${SITE}/outsourcing`
const KOMON = `${SITE}/ai-it-komon.html`

type Gyomu = { slug: string; name: string; kw: string; outsourced: string; auto: string; steps: string[]
  /* 以下は data/outsourcing-extra.json から重ねる（2026-10-02 追加）。
   * 48ページが同じ雛形で類似度0.9・GSCで90日75表示/0クリックだったため、
   * 題名の先頭を実測の検索語(q)にし、業務ごとの固有文(keep)・関連商品(own)・同じ束(cat)の内部リンクを足す。 */
  q?: string; vol?: number; cat?: string; own?: string[]; keep?: string }
type Extra = { cats: Record<string, string>; products: Record<string, string>; items: Record<string, Partial<Gyomu>> }
let EXTRA: Extra = { cats: {}, products: {}, items: {} }
// ページごとの本文（2026-10-09）。業務ごとに違うのが数行だけで一致率0.78・90日クリック0だったので、
// scripts/gen_outsourcing_content.py が data/outsourcing-content/<slug>.json に作る。
type Content = { title: string; description: string; lead: string; sections: Array<{ h: string; p: string }>
  checklist: string[]; faqs: Array<{ q: string; a: string }>; _generated: string }
const CONTENT = new Map<string, Content>()
type Daikou = { mode?: 'part'; title?: string; take: string[]; send: string; get: string; ng: string; who: string[] }
type NewWork = Daikou & { kind?: 'shien'; name: string; q: string; vol?: number; cat: string; title: string; lead: string; test?: boolean; faqs: Array<[string, string]> }
type Gyoushu = { name: string; slug?: string; title: string; lead: string; h: string; p: string; work: string[]; ng: string }
let DAI: { base: Record<string, Daikou>; new: Record<string, NewWork>; gyoushu: Record<string, Gyoushu>; busho: Record<string, Gyoushu>; cats: Record<string, string> } = { base: {}, new: {}, gyoushu: {}, busho: {}, cats: {} }
const paras = (t: string) => t.split(/\n\n+/).map((x) => `<p class="keep">${h(x)}</p>`).join('')
const STORE = 'https://kappstore.exbridge.jp/app.php?id='
/** 題名・h1の先頭に置く語。実測の検索語が無い業務は「〇〇の外注・代行」 */
const lead = (g: Gyomu) => g.q ?? `${g.name}の外注・代行`
/** 「〇〇代行」系は外注先を探す人。「アンケート集計」「LP制作」など作業名そのものは自分でやる方法を探す人 */
const isOut = (g: Gyomu) => /代行|外注|アウトソーシング|データ化$/.test(lead(g))

const SHELL = {
  refPrefix: 'outsourcing',
  base: BASE,
  footerLinks: `<a href="${SITE}/leaflet.html?ref=exbridge-outsourcing-leaflet">会社案内リーフレット（PDF・印刷可）</a>／<a href="${BASE}/">AIに任せられる業務の一覧</a>／<a href="${KOMON}">AI-IT顧問契約</a>／<a href="${SITE}/ai-development.html">AI開発・活用支援</a>／<a href="${KURAGE}/khojokin.php/?ref=exbridge-outsourcing">補助金ナビ（いま出せる補助金を条件で探す）</a>／<a href="https://www.exdirect.net/business/#ref=outsourcing-foot">自分でAIを使う（頼み方・よくある疑問）</a>／<a href="${SITE}/contact.php">相談する</a>／<a href="${SITE}/system-development-cost.html?ref=exbridge-outsourcing-cost">業務システムの受託開発（名古屋・概算見積無料）</a>`,
}
const shell = (t: string, d: string, u: string, b: string, l: unknown[], ogImage?: string) =>
  baseShell(t, d, u, b, l, { ...SHELL, ogImage })


/** shell(styles())に無いクラスはここで補う。.cols/.sub/.tw/.eyebrow を発明したまま
 *  出すと素のリスト表示になる（vibe-customize と同じ轍を踏まない）。 */
const EXTRA_CSS = `<style>
/* ============ /outsourcing/ LPデザインシステム（ライト固定・kgeo水準） ============ */
.lp{--tl:#0a9a8f;--tld:#0a726b;--ink:#12202f;--mut:#55697a;--line:#cde5e2;--foam:#f2fbfa;--bad:#b3261e}
.lp .sec{padding:34px 0}
.lp .sec-tint{background:var(--foam)}
.lp h2{font-size:clamp(19px,2.6vw,24px);font-weight:900;color:var(--ink);margin:0 0 18px;border:0;padding:0}
.lp .ac{color:var(--tld)}
/* ヒーロー */
.hero{background:linear-gradient(165deg,#fff 0%,#f2fbfa 70%,#e8f6f4 100%);border-bottom:1px solid var(--line);padding:38px 0 34px}
.hero-in{display:flex;gap:28px;align-items:center}
.hero-txt{flex:1 1 auto;min-width:0}
.badge{display:inline-block;background:#e2f4f2;color:var(--tld);border:1px solid var(--line);border-radius:999px;padding:5px 14px;font-size:12.5px;font-weight:800;letter-spacing:.04em}
.hero h1{font-size:clamp(24px,3.6vw,36px);font-weight:900;line-height:1.35;margin:12px 0 10px;color:var(--ink)}
.hero h1 em{font-style:normal;color:var(--tld)}
.hero .lead{font-size:15px;color:#37485a;margin:0 0 14px;max-width:640px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}
.chip{background:#fff;border:1.5px solid var(--line);border-radius:999px;padding:5px 13px;font-size:12.5px;font-weight:700;color:var(--tld)}
.cta-row{display:flex;flex-wrap:wrap;gap:10px}
.btn-fill{display:inline-block;background:linear-gradient(135deg,var(--tl),var(--tld));color:#fff;font-weight:900;font-size:15px;border-radius:999px;padding:13px 26px;text-decoration:none;box-shadow:0 8px 20px rgba(10,154,143,.28)}
.btn-fill:hover{color:#fff;transform:translateY(-1px)}
.btn-ghost{display:inline-block;background:#fff;color:var(--tld);font-weight:800;font-size:14.5px;border:1.5px solid var(--line);border-radius:999px;padding:13px 22px;text-decoration:none}
.hero-chr{flex:0 0 200px;background:#fff;border:1.5px solid var(--line);border-radius:16px;padding:16px;text-align:center;box-shadow:0 10px 24px rgba(10,114,107,.10)}
.hero-chr img{filter:drop-shadow(0 6px 14px rgba(10,114,107,.18))}
.hero-chr p{font-size:11.5px;color:var(--mut);margin:8px 0 0;line-height:1.6;text-align:left}
/* 比較（外注 vs AI） */
.vs{display:grid;grid-template-columns:minmax(0,1fr) 44px minmax(0,1fr);gap:10px;align-items:stretch}
.vs-card{border-radius:16px;overflow:hidden;border:1.5px solid #e3e9ee;background:#fff;min-width:0}
.vs-out .vs-head{background:#5b6b7a}
.vs-ai{border-color:var(--tl);box-shadow:0 12px 26px rgba(10,154,143,.14)}
.vs-ai .vs-head{background:linear-gradient(135deg,var(--tl),var(--tld))}
.vs-head{color:#fff;font-weight:900;font-size:14.5px;padding:11px 16px}
.vs-row{display:flex;gap:10px;padding:11px 16px;font-size:13.5px;line-height:1.65;border-top:1px solid #eef2f5;color:#37485a}
.vs-row.x::before{content:"✗";color:var(--bad);font-weight:900;flex:none}
.vs-row.o::before{content:"✓";color:var(--tld);font-weight:900;flex:none}
.vs-arrow{display:flex;align-items:center;justify-content:center;font-size:26px;color:var(--tl);font-weight:900}
/* ステップ */
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}
.step{position:relative;background:#fff;border:1.5px solid var(--line);border-radius:14px;padding:44px 16px 14px;min-width:0}
.sn{position:absolute;top:12px;left:14px;width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,var(--tl),var(--tld));color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center;font-size:14px}
.step p{margin:0;font-size:13.5px;color:#37485a;line-height:1.7}
/* 価格 */
.price{display:flex;background:#fbf2db;border:1.5px solid #ecd9a8;border-radius:18px;overflow:hidden}
.price-main{flex:0 0 220px;background:linear-gradient(165deg,#f6e7bf,#f2dfae);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:26px 14px;text-align:center}
.p-num{font-size:56px;font-weight:900;color:#8a6414;line-height:1}
.p-num small{font-size:20px;font-weight:900}
.p-sub{font-size:12.5px;color:#8a6414;font-weight:700;margin-top:8px;line-height:1.6}
.price-body{flex:1 1 auto;padding:18px 22px;min-width:0}
.ck{position:relative;padding:7px 0 7px 28px;font-size:14px;color:#42320a;font-weight:600}
.ck::before{content:"✓";position:absolute;left:2px;color:#b8860b;font-weight:900}
.p-note{font-size:12.5px;color:#7a6420;margin:10px 0 0}
.p-note a{color:var(--tld);font-weight:700}
/* 外注のままがいい場合・土台の製品 */
.keep{max-width:760px;font-size:15px;line-height:1.85;color:#37485a;margin:0 0 12px}
.own{margin:8px 0 0;padding-left:1.2em;font-size:14.5px;line-height:1.9}
.own a{color:var(--tld);font-weight:700}
/* FAQ */
.faqs details{background:#fff;border:1.5px solid var(--line);border-radius:12px;margin:0 0 10px;overflow:hidden}
.faqs summary{cursor:pointer;font-weight:800;font-size:14.5px;padding:13px 16px;color:var(--ink);list-style:none}
.faqs summary::before{content:"Q ";color:var(--tld);font-weight:900}
.faqs details[open] summary{border-bottom:1px solid var(--foam);background:var(--foam)}
.faqs details p{margin:0;padding:12px 16px 14px;font-size:13.5px;color:#37485a;line-height:1.75}
/* 最終CTA */
.final{display:flex;gap:18px;align-items:center;background:linear-gradient(135deg,#0a9a8f,#0a726b);border-radius:18px;padding:22px 26px;color:#fff;box-shadow:0 14px 30px rgba(10,114,107,.25)}
.final h2{color:#fff;margin:0 0 4px;font-size:19px}
.final p{margin:0;font-size:13.5px;opacity:.92}
.final .btn-fill{background:#fff;color:var(--tld);box-shadow:none;flex:none}
.final img{flex:none;filter:drop-shadow(0 4px 10px rgba(0,0,0,.2))}
.rel{font-size:13px;color:var(--mut);margin:18px 0 0}
.rel a{color:var(--tld)}
/* 汎用（index/rpa用） */
.eyebrow{font-size:12px;font-weight:800;letter-spacing:.12em;color:#0a726b;margin:0 0 8px}
.cols{columns:2;column-gap:34px;padding-left:20px;margin:8px 0}
.cols li{margin:5px 0;break-inside:avoid}
.cols .sub{font-size:12px;color:#7d8a97}
.tw{overflow-x:auto}
.tw table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14.5px}
.tw th,.tw td{border:1px solid #dfe7ee;padding:9px 12px;text-align:left;vertical-align:top}
.tw th{background:#f2f7f7;white-space:nowrap}
/* 実物グリッド */
.proofwrap{background:linear-gradient(165deg,#ffffff 0%,#f2fbfa 100%)}
.lp .proofwrap{border:1.5px solid var(--line);border-radius:18px;padding:22px}
.proofhead{position:relative;padding-right:150px;min-height:110px}
.proofchar{position:absolute;right:6px;top:-4px;filter:drop-shadow(0 6px 14px rgba(10,114,107,.18))}
.proofbubble{position:absolute;right:132px;top:-2px;background:#fff;border:2px solid #0a9a8f;color:#12202f;border-radius:14px;padding:7px 13px;font-size:13px;font-weight:700;box-shadow:0 4px 10px rgba(10,114,107,.10)}
.proofbubble::after{content:"";position:absolute;right:-9px;top:16px;border-left:9px solid #0a9a8f;border-top:7px solid transparent;border-bottom:7px solid transparent}
.proofhead h2{border:0;padding:0;margin:6px 0 8px;font-size:22px;color:#12202f}
.prooflead{font-size:14.5px;color:#37485a;margin:0}
.proofgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:18px}
.pcard{position:relative;background:#fff;border:1.5px solid #dfe9e8;border-radius:14px;overflow:hidden;text-decoration:none;color:inherit;display:flex;flex-direction:column;transition:.15s;min-width:0}
.pcard:hover{transform:translateY(-3px);border-color:#0a9a8f;box-shadow:0 12px 26px rgba(10,114,107,.16)}
.phead{display:flex;align-items:center;gap:9px;padding:11px 12px 8px}
.pn{width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#12a99f,#0a726b);color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center;font-size:14px;flex:none}
.pt{font-weight:900;font-size:14.5px;color:#12202f}
.pm{display:block;aspect-ratio:16/10;background:#eef6f5;overflow:hidden}
.pm img,.pm video{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.pc{display:block;font-size:12.5px;color:#55697a;padding:9px 12px 12px;line-height:1.6}
.pnote{font-size:13.5px;font-weight:700;color:#0a726b;margin-top:14px}
/* 引き受ける範囲（2026-12-27） */
.scope{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:14px}
.scope div{background:#fff;border:1.5px solid var(--line);border-radius:14px;padding:14px 16px;font-size:14px;line-height:1.75;color:#37485a}
.scope b{display:block;color:var(--tld);font-size:13px;margin-bottom:4px}
.scope .ng{border-color:#e3e9ee;background:#fafbfc}.scope .ng b{color:#5b6b7a}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.two>div{background:#fff;border:1.5px solid var(--line);border-radius:16px;padding:18px 20px;font-size:14.5px;line-height:1.8;color:#37485a}
.two h3{margin:0 0 6px;font-size:17px;color:var(--tld);border:0;padding:0}.two p{margin:0 0 6px}
.wk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.wk a{display:block;background:#fff;border:1.5px solid var(--line);border-radius:14px;padding:14px 16px;text-decoration:none;color:#37485a;font-size:13.5px;line-height:1.7}
.wk a:hover{border-color:var(--tl)}.wk b{display:block;color:var(--tld);font-size:15.5px;margin-bottom:3px}
.shots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:14px 0}.shots figure{margin:0}
.shots img{width:100%;height:auto;border:1px solid var(--line);border-radius:10px;background:#fff}.shots figcaption{font-size:12.5px;color:var(--mut);margin-top:5px}
@media(max-width:760px){.scope,.two,.wk,.shots{grid-template-columns:minmax(0,1fr)}}
/* レスポンシブ */
@media(max-width:860px){.proofgrid{grid-template-columns:repeat(2,minmax(0,1fr))}.hero-in{flex-direction:column}.hero-chr{flex-basis:auto;width:100%;display:flex;gap:14px;align-items:center;text-align:left}.vs{grid-template-columns:1fr}.vs-arrow{transform:rotate(90deg);padding:2px 0}.price{flex-direction:column}.price-main{flex-basis:auto}}
@media(max-width:560px){.proofgrid{grid-template-columns:1fr}.proofhead{padding-right:0;min-height:0}.proofchar{position:static;display:block;margin:0 auto 6px;width:90px;height:90px}.proofbubble{position:static;display:table;margin:0 auto 10px}.proofbubble::after{display:none}.final{flex-direction:column;text-align:center}.final p{margin-bottom:6px}.cols{columns:1}}
</style>`

const h = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')


/**
 * 「なぜ作れますと言えるのか」を実物で見せる帯。
 * 画像はすべて実物のスクリーンショット（2026-09-06 撮影）:
 *   karchitect=公開LP / ktsunami=石巻市の実判定 / kappstore=公開ストア /
 *   kseo=ログイン内側の監査結果(ヘッダ認証で撮影) / media-mesh=公開ダッシュボード。
 * 動画は実際に自動生成・公開済みのPV。デモ用に作った偽物は1枚も無い。
 * 全48業務ページと index/rpa に出す。キャプションに増減する数字を入れない
 * （「38本」等を書くと商品が増えるたびに全ページ再生成になる。2026-09-06叱責）。
 */
function proofSection(slug: string): string {
  const P = `${SITE}/images/proof`
  const r = `ref=outsourcing-${h(slug)}`
  const cards: Array<{ n: string; t: string; media: string; cap: string; href: string }> = [
    { n: '1', t: 'マーケティング・企画・設計', href: `https://kurage.exbridge.jp/media-mesh.php?${r}`,
      media: `<img src="${P}/planning.jpg" alt="アクセス実測と導線カバレッジの分析画面（media-mesh）" loading="lazy">`,
      cap: '毎日アクセスを実測し、導線の空白（赤の「未」）を見つけて企画。設計書はAIと対話して作る' },
    { n: '2', t: 'デザイン', href: `https://kappstore.exbridge.jp/app.php?id=86b85a63bc426575&${r}`,
      media: `<img src="https://kappstore.exbridge.jp/kapp_media/d3edd5356ef038c69b5ad124.png" alt="自動生成した商品バナー" loading="lazy">`,
      cap: 'バナー・OGP・商品画像をテンプレート×データで一括自動生成' },
    { n: '3', t: '開発', href: `https://kurage.exbridge.jp/ktsunami.php/?${r}`,
      media: `<img src="${P}/ktsunami-judge.jpg" alt="津波浸水想定マップの実際の判定画面" loading="lazy">`,
      cap: '動くプロダクト。住所から浸水深を判定する本番画面' },
    { n: '4', t: 'ストアに出品', href: `https://kappstore.exbridge.jp/?${r}`,
      media: `<img src="${P}/kappstore-top.jpg" alt="Kurage App Store" loading="lazy">`,
      cap: '自社アプリストア Kurage App Store で販売中' },
    { n: '5', t: 'PV動画も自動生成', href: `https://kurage.exbridge.jp/ktsunami.php/?${r}`,
      media: `<video src="https://kurage.exbridge.jp/pv/ktsunami-pv-30s.mp4" poster="https://kurage.exbridge.jp/pv/ktsunami-pv-poster.jpg" controls playsinline preload="none"></video>`,
      cap: '台本→ナレーション→検証まで自動。この動画も自動生成物' },
    { n: '6', t: '公開後のSEO監査', href: `https://kurage.exbridge.jp/kseo.php/?${r}`,
      media: `<img src="${P}/kseo-audit.jpg" alt="Kurage SEOの監査結果の実画面" loading="lazy">`,
      cap: 'AIでSEO監査（決定論チェックの実画面）。直すところまで内製' },
  ]
  return `<section><div class="panel proofwrap">
<div class="proofhead">
  <img class="proofchar" src="https://kurage.exbridge.jp/images/kurage-mascot-cutout.png" alt="Kurageさん" width="120" height="120" loading="lazy">
  <div class="proofbubble">ぜんぶ、うちで毎日動いてる<strong>実物</strong>だよ</div>
  <h2>なぜ「作れます」と言えるのか</h2>
  <p class="prooflead">企画 → 設計 → デザイン → 開発 → 出品 → PV動画 → SEO・マーケまで、
  当社自身の業務がこの型で毎日動いています。下の6枚は<strong>すべて実際の画面と成果物</strong>。
  押せば実物に飛べます。</p>
</div>
<div class="proofgrid">
${cards.map((c) => `<a class="pcard" href="${c.href}"${c.media.startsWith('<video') ? '' : ' target="_blank" rel="noopener"'}>
<span class="phead"><span class="pn">${c.n}</span><span class="pt">${h(c.t)}</span></span>
<span class="pm">${c.media}</span>
<span class="pc">${h(c.cap)}</span></a>`).join('\n')}
</div>
<p class="pnote">この一連の流れを、御社の業務に対して同じように作るのが本サービスです。</p>
</div></section>`
}

const contactUrl = (name: string, slug: string) => `${SITE}/contact.php?topic=daikou&amp;kw=${encodeURIComponent(name)}&amp;ref=outsourcing-${slug}#form`
const workName = (slug: string, all: Gyomu[]) => DAI.new[slug]?.name ?? all.find((x) => x.slug === slug)!.name
const daikouOf = (slug: string): Daikou => DAI.new[slug] ?? DAI.base[slug]
const gySlug = (k: string) => DAI.gyoushu[k].slug ?? k
const gyKey = (k: string) => (k === 'jimu-daikou' ? 'jimu-daikou-gaisha' : k)

/** 引き受けること → いただくもの・お返しするもの・引き受けないこと */
function scopeSection(name: string, d: Daikou): string {
  return `<section class="sec sec-tint"><div class="wrap">
  <h2><span class="ac">AIに任せられること</span></h2>
  <div class="steps">${d.take.map((t, k) => `<div class="step"><span class="sn">${k + 1}</span><p>${h(t)}</p></div>`).join('')}</div>
  <div class="scope"><div><b>用意していただくもの</b>${h(d.send)}</div><div><b>できあがるもの</b>${h(d.get)}</div><div class="ng"><b>AIに任せないこと</b>${h(d.ng)}</div></div>
  <p class="keep" style="margin-top:14px">AIは間違えることがあります。できあがりは人が元の資料と見比べ、迷った所を一覧にしてお渡しします。</p>
</div></section>`
}

/** 頼み方は2つ（代行・仕組みごと） */
function waysSection(name: string, slug: string, auto?: string): string {
  return `<section class="sec"><div class="wrap">
  <h2>外注を減らす進め方は2つあります</h2>
  <div class="two">
    <div><h3>社内でAIにやらせる</h3><p>いま外注している${h(name)}を、御社の中でAIが進める仕組みにします。${auto ? `${h(auto)}。` : ''}毎月の件数が多い会社に向いています。</p><p><strong>費用</strong>：<a href="${KOMON}?ref=outsourcing-${h(slug)}">AI-IT顧問契約</a>（月16時間・税別16万円）の中で作ります。</p></div>
    <div><h3>まず当社のAIに任せる</h3><p>材料を送っていただき、当社がAIで${h(name)}をして、できあがりをお返しします。いまの外注先と同じ頼み方で始められ、仕上がりを見てから社内の仕組みに進めます。</p><p><strong>費用</strong>：見本と件数を見て、お見積りします。</p></div>
  </div>
  <p class="keep" style="margin-top:14px"><a href="${BASE}/${SAKUGEN}.html">人に外注する場合との違いと、減らす順番はこちら</a></p>
</div></section>
<section class="sec sec-tint"><div class="wrap">
  <h2>始めるまでの流れ</h2>
  <div class="steps">${['見本を1つ送っていただく。社名や個人名は消したもので構いません', 'できること・できないことと、見積りをお返しする', '少ない量で試し、できあがりを見ていただく', '決まった日に、決まった形で続ける'].map((t, k) => `<div class="step"><span class="sn">${k + 1}</span><p>${t}</p></div>`).join('')}</div>
</div></section>`
}

const COMMON_FAQ = [
  { q: '費用はいくらですか？', a: '社内でAIにやらせる仕組みは、AI-IT顧問契約（月16時間・税別160,000円）の中で作ります。当社のAIに任せる場合は、見本と件数を見てお見積りします。同じ件数でも、原稿の状態や確かめる項目で手間が変わるためです。' },
  { q: '社外に出せない情報が入っています。', a: 'AIの処理を、当社のサーバーの中だけで行う形を選べます。いただく項目を減らす、名前を番号に置き換えるといった方法も含めて、始める前に取り扱いを書面で決めます。' },
  { q: '名古屋の会社でなくても頼めますか？', a: '頼めます。データのやり取りで進むので、全国から受け付けています。' },
]

function finalCta(name: string, slug: string): string {
  return `<div class="final">
    <img src="https://kurage.exbridge.jp/images/kurage-mascot-cutout.png" alt="" width="88" height="88" loading="lazy">
    <div><h2>${h(name)}の見本を、1つ見せてください</h2>
    <p>AIに任せられること・任せられないことを、先にお返事します。</p></div>
    <a class="btn-fill" href="${contactUrl(name, slug)}">この仕事を相談する</a>
  </div>`
}

const faqHtml = (fq: Array<{ q: string; a: string }>) => `<section class="sec"><div class="wrap">
  <h2>よくあるご質問</h2>
  <div class="faqs">${fq.map((x) => `<details><summary>${h(x.q)}</summary><p>${h(x.a)}</p></details>`).join('\n')}</div>
</div></section>`

function ldFor(name: string, desc: string, url: string, fq: Array<{ q: string; a: string }>, crumb: string) {
  return [
    { '@context': 'https://schema.org', '@type': 'Service', name: `${name}（AIによる代行）`, serviceType: name, description: desc, url,
      provider: { '@id': `${SITE}/#organization` }, areaServed: { '@type': 'Country', name: '日本' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: fq.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'アウトソーシングをAIに', item: `${BASE}/` },
      { '@type': 'ListItem', position: 3, name: crumb, item: url }] },
  ]
}

function heroHtml(crumb: string, badge: string, h1: string, leadText: string, slug: string, name: string): string {
  return `<nav class="crumb wrap" aria-label="パンくず"><a href="${SITE}/">株式会社エクスブリッジ</a> / <a href="${BASE}/">アウトソーシングをAIに</a> / ${h(crumb)}</nav>
<section class="hero"><div class="wrap hero-in">
  <div class="hero-txt">
    <span class="badge">● ${h(badge)}</span>
    <h1>${h1}</h1>
    <p class="lead">${h(leadText)}</p>
    <div class="cta-row"><a class="btn-fill" href="${contactUrl(name, slug)}">外注している仕事を相談する</a>
    <a class="btn-ghost" href="${BASE}/">ほかの業務を見る</a></div>
  </div>
  <div class="hero-chr">
    <img src="https://kurage.exbridge.jp/images/kurage-mascot-cutout.png" alt="Kurageさん" width="150" height="150" loading="eager">
    <p><strong>Kurage</strong><br>エクスブリッジのAI。読んで、打って、下書きするのが仕事です。</p>
  </div>
</div></section>`
}

const whoLinks = (d: Daikou) => d.who.map(gyKey).map((k) => `<a href="${BASE}/${gySlug(k)}.html">${h(DAI.gyoushu[k].name)}</a>`).join('／')

/** CADの試験（2026-12-27）。画像と数字は exbridge_jp/outputs/cad_test・cad_test2 の実物 */
const CAD_TEST = `<section class="sec"><div class="wrap">
  <h2>試験の結果：画像から起こした寸法が、<span class="ac">正解と一致しました</span></h2>
  <p class="keep">寸法をくじで決めたプレートの図面を6枚作り、傾きと汚れを付けて、紙をスキャンしたような画像にしました。正解を知らないAIに画像だけを渡し、DXFを作らせた結果です。</p>
  <div class="shots"><figure><img src="${SITE}/images/outsourcing/cad-scan.jpg" alt="傾きと汚れのあるプレートの図面の画像" loading="lazy"><figcaption>渡した画像（試験用に当社が作った図面）</figcaption></figure>
  <figure><img src="${SITE}/images/outsourcing/cad-dxf.png" alt="AIが作ったDXFを描いた図" loading="lazy"><figcaption>AIが作ったDXF</figcaption></figure></div>
  <div class="tw"><table><tr><th>外形・角R・穴の径と位置・切り欠き</th><td>6枚とも正解と一致</td></tr><tr><th>試していないもの</th><td>建築の平面図・組立図・手書きの図面・かすれた古い図面</td></tr></table></div>
  <p class="keep">1回目の3枚は、こちらのミスで寸法の桁が100倍に印字されていました。AIは穴の大きさとつり合わないことに気づき、「作図の前に確認が必要」と報告しています。実際の仕事でも、おかしな寸法は黙って直さず、一覧にしてお尋ねします。</p>
</div></section>`

/** 外注を減らす進め方（2026-12-27 利用者の指示「企業側には、AI-IT顧問契約でアウトソーシングを減らしましょう、AIに業務をやらせましょう」） */
const SAKUGEN = 'outsourcing-sakugen'
function reduceSection(slug: string): string {
  const st = ['いま外に出している仕事を、発注先・件数・頻度と一緒に書き出す', '手順が決まっていて毎月ある仕事から、AIで試す。最初は当社が代行して、仕上がりを確かめていただく',
    `固まったやり方を、御社の中で動く仕組みにする（<a href="${KOMON}?ref=outsourcing-${h(slug)}">AI-IT顧問契約</a>・月16時間・税別16万円）`, 'その仕事の外注を減らす。人にしかできない仕事だけを、外に残す']
  return `<section class="sec sec-tint"><div class="wrap">
  <h2>アウトソーシングを<span class="ac">減らす進め方</span></h2>
  <div class="steps">${st.map((t, k) => `<div class="step"><span class="sn">${k + 1}</span><p>${t}</p></div>`).join('')}</div>
  <p class="keep" style="margin-top:14px">AIは間違えることがあります。仕組みにしたあとも、できあがりを人が確かめる所は残します。${slug === SAKUGEN ? '' : `<a href="${BASE}/${SAKUGEN}.html">人に外注する場合との違いはこちら</a>。`}</p>
</div></section>`
}
const bushoLinks = (not?: string) => Object.entries(DAI.busho).filter(([k]) => k !== not).map(([k, g]) => `<a href="${BASE}/busho-${k}.html">${h(g.name)}</a>`).join('／')

/** 部署別（外注を発注している担当の方へ） */
function bushoPage(key: string, g: Gyoushu, all: Gyomu[]): string {
  const slug = `busho-${key}`; const url = `${BASE}/${slug}.html`
  const names = g.work.map((x) => workName(x, all))
  const desc = `${g.name}が人材サービスや在宅の方に外注してきた${names.slice(0, 4).join('・')}などの仕事を、AIに任せて、アウトソーシングを減らします。${g.ng}株式会社エクスブリッジ（名古屋・全国対応）。`
  const fq = [
    { q: `${g.name}では、どの仕事からAIに任せればよいですか？`, a: `毎月必ずあり、手順が決まっていて、間違いに気づきやすい仕事からです。${g.name}では「${names[0]}」「${names[1]}」が始めやすい候補です。` },
    { q: 'いま契約している外注先は、すぐにやめる必要がありますか？', a: 'ありません。契約の更新の時期に合わせ、AIでやり方が固まった仕事から順に減らす進め方をおすすめしています。' },
    { q: 'AIに任せられない仕事はありますか？', a: g.ng }, ...COMMON_FAQ]
  const body = EXTRA_CSS + `<main class="lp">
${heroHtml(g.name, `${g.name}で外注を発注している方へ`, `${h(g.name)}が外に出してきた仕事を、<br><em>AIに任せましょう</em>`, g.lead, slug, `${g.name}の業務`)}
<section class="sec"><div class="wrap"><h2>${h(g.h)}</h2><p class="keep">${h(g.p)}</p></div></section>
<section class="sec sec-tint"><div class="wrap"><h2>AIに任せられる<span class="ac">仕事</span></h2>
<div class="wk">${g.work.map((x) => `<a href="${BASE}/${x}.html"><b>${h(workName(x, all))}</b>${h(daikouOf(x).take[0])}ところから。できあがるのは、${h(daikouOf(x).get)}。</a>`).join('')}</div>
<p class="keep" style="margin-top:14px"><strong>AIに任せないこと</strong>：${h(g.ng)}</p></div></section>
${reduceSection(slug)}
${waysSection('その作業', slug)}
${faqHtml(fq)}
<section class="sec"><div class="wrap">${finalCta(`${g.name}の業務`, slug)}
  <p class="rel">ほかの部署: ${bushoLinks(key)}</p>
  <p class="rel">業種から探す: ${Object.keys(DAI.gyoushu).map((k) => `<a href="${BASE}/${gySlug(k)}.html">${h(DAI.gyoushu[k].name)}</a>`).join('／')}</p>
</div></section></main>`
  return shell(g.title, desc, url, body, ldFor(`${g.name}のアウトソーシングの見直し`, desc, url, fq, g.name), `${SITE}/images/ogp/outsourcing-${slug}.png?v=3`)
}

/** 説明ページ: アウトソーシングを減らす */
function sakugenPage(all: Gyomu[]): string {
  const url = `${BASE}/${SAKUGEN}.html`
  const title = 'アウトソーシングを減らす｜在宅・人材サービスへの外注をAIに任せる'
  const desc = '人材サービスや在宅の方に外注してきたパソコンの仕事を、AIに任せてアウトソーシングを減らす進め方。人に外注する場合との違い、AIに任せられない仕事、AI-IT顧問契約での進め方をまとめました。株式会社エクスブリッジ（名古屋・全国対応）。'
  const rows: Array<[string, string, string]> = [
    ['仕事の説明', '担当の方が替わるたびに、やり方を説明し直す', '過去の書類とやり取りをAIに読ませる。手順は文書で残り、次も同じ形で仕上がる'],
    ['量の波', '忙しい月は人が足りず、少ない月も契約は続く', '件数が増えても、同じ手順で動く'],
    ['情報の扱い', '資料を、社外の方のパソコンに渡す', '御社の中か、当社のサーバーの中で処理する形を選べる'],
    ['確かめ方', 'できあがりを見て、直しを頼む', '迷った所と食い違いを一覧で受け取る。最後に人が見る所は残す'],
    ['残る仕事', '―', '電話・訪問・現場の仕事、資格の要る仕事、決めることは、人の仕事として残る']]
  const fq = [
    { q: 'いま契約している代行会社や派遣は、どうすればよいですか？', a: '契約の途中でやめる必要はありません。更新の時期に合わせ、AIでやり方が固まった仕事から順に減らす進め方をおすすめしています。' },
    { q: '社員の仕事が増えませんか？', a: '入力や転記の作業は減ります。できあがりを確かめる仕事は残りますが、AIが迷った所と食い違いを一覧にするので、見る所は絞られます。' },
    { q: '何から始めればよいですか？', a: 'いま外に出している仕事を、発注先・件数・頻度と一緒に書き出してください。その中から、手順が決まっていて毎月ある仕事を1つ選び、見本を見せていただければ、できること・できないことをお返事します。' },
    { q: 'すべての外注をなくせますか？', a: 'なくせません。電話に出る、現場に行く、資格が要る、相手と交渉して決める、といった仕事は人の仕事です。減らせるのは、パソコンの前で手順どおりに進める仕事です。' }, ...COMMON_FAQ]
  const body = EXTRA_CSS + `<main class="lp">
${heroHtml('アウトソーシングを減らす', '総務・人事・購買・技術で、外注を発注している方へ', `外に出してきた仕事を、<br><em>AIに任せましょう</em>`, '入力、転記、図面、資料づくり。どの業界でも、パソコンでできる仕事を、人材サービスや在宅の方に外注してきました。その多くは、AIでできるようになっています。エクスブリッジのAI自動化のノウハウを御社に入れて、アウトソーシングを減らしましょう。', SAKUGEN, '外注している業務')}
<section class="sec"><div class="wrap"><h2>人に外注する場合と、<span class="ac">AIに任せる場合</span></h2>
<div class="tw"><table><tr><th></th><td><strong>人に外注する</strong></td><td><strong>AIに任せる</strong></td></tr>
${rows.map(([a, b, c]) => `<tr><th>${h(a)}</th><td>${h(b)}</td><td>${h(c)}</td></tr>`).join('')}</table></div>
<p class="keep">外注そのものが悪いわけではありません。人にしか頼めない仕事は、これからも外に頼むことになります。見直したいのは、手順が決まっているのに、毎月人に頼み続けている仕事です。</p></div></section>
${reduceSection(SAKUGEN)}
<section class="sec"><div class="wrap"><h2>部署から、任せられる仕事を見る</h2>
<div class="wk">${Object.entries(DAI.busho).map(([k, g]) => `<a href="${BASE}/busho-${k}.html"><b>${h(g.name)}</b>${g.work.slice(0, 4).map((x) => h(workName(x, all))).join('・')}</a>`).join('')}</div></div></section>
${faqHtml(fq)}
<section class="sec"><div class="wrap">${finalCta('外注している業務', SAKUGEN)}
  <p class="rel">業種から探す: ${Object.keys(DAI.gyoushu).map((k) => `<a href="${BASE}/${gySlug(k)}.html">${h(DAI.gyoushu[k].name)}</a>`).join('／')}</p>
</div></section></main>`
  return shell(title, desc, url, body, ldFor('アウトソーシングの見直し', desc, url, fq, 'アウトソーシングを減らす'), `${SITE}/images/ogp/outsourcing-${SAKUGEN}.png?v=3`)
}

/** 支援の型（請ける側の方へ。できあがりを納めるのでなく、一緒に進める） */
function shienPage(slug: string, w: NewWork, all: Gyomu[]): string {
  const url = `${BASE}/${slug}.html`
  const desc = `${w.name}。${w.take.join('。')}。お渡しするのは、${w.get}。株式会社エクスブリッジ（名古屋・全国対応）。`
  const fq = [...w.faqs.map(([q, a]) => ({ q: /[？?]$/.test(q) || !/(か|は)$/.test(q) ? q : `${q}？`, a })),
    { q: '費用はいくらですか？', a: '1回だけの相談は、内容を伺ってお見積りします。続けて一緒に進める場合は、AI-IT顧問契約（月16時間・税別160,000円）の中で行います。' }, COMMON_FAQ[2]]
  const body = EXTRA_CSS + `<main class="lp">
${heroHtml(w.name, 'フリーランス・在宅で仕事を請けている方へ', `${h(w.q)}。<br>いまの仕事にAIを入れるところを、<em>一緒に進めます</em>`, w.lead, slug, w.name)}
<section class="sec sec-tint"><div class="wrap">
  <h2>当社が<span class="ac">一緒にすること</span></h2>
  <div class="steps">${w.take.map((t, k) => `<div class="step"><span class="sn">${k + 1}</span><p>${h(t)}</p></div>`).join('')}</div>
  <div class="scope"><div><b>見せていただくもの</b>${h(w.send)}</div><div><b>お渡しするもの</b>${h(w.get)}</div><div class="ng"><b>当社がしないこと</b>${h(w.ng)}</div></div>
</div></section>
<section class="sec"><div class="wrap">
  <h2>頼み方は2つあります</h2>
  <div class="two">
    <div><h3>1回だけ相談する</h3><p>いまの仕事を1つ見せていただき、画面を見ながら、任せる作業と決まりの設定を一緒に決めます。</p><p><strong>費用</strong>：内容を伺って、お見積りします。</p></div>
    <div><h3>続けて一緒に進める</h3><p>請ける仕事が増えてきたら、台帳や確かめる仕組みまで一緒に作ります。</p><p><strong>費用</strong>：<a href="${KOMON}?ref=outsourcing-${h(slug)}">AI-IT顧問契約</a>（月16時間・税別16万円）の中で行います。</p></div>
  </div>
</div></section>
${faqHtml(fq)}
<section class="sec"><div class="wrap"><div class="final">
    <img src="https://kurage.exbridge.jp/images/kurage-mascot-cutout.png" alt="" width="88" height="88" loading="lazy">
    <div><h2>いまの仕事を、1つ見せてください</h2><p>AIに任せられる所と、人が見る所を、先にお返事します。</p></div>
    <a class="btn-fill" href="${contactUrl(w.name, slug)}">相談する</a></div>
  <p class="rel">外注を発注している会社の方は: <a href="${BASE}/${SAKUGEN}.html">アウトソーシングを減らす</a>　<a href="${BASE}/">…全${all.length + Object.keys(DAI.new).length}業務</a></p>
</div></section></main>`
  return shell(w.title, desc, url, body, ldFor(w.name, desc, url, fq, w.name), `${SITE}/images/ogp/outsourcing-${slug}.png?v=3`)
}

function newWorkPage(slug: string, w: NewWork, all: Gyomu[]): string {
  if (w.kind === 'shien') return shienPage(slug, w, all)
  const url = `${BASE}/${slug}.html`
  const desc = `${w.name}の外注を、AIに任せて減らしましょう。${w.take.join('。')}。できあがるのは、${w.get}。株式会社エクスブリッジ（名古屋・全国対応）。`
  const fq = [...w.faqs.map(([q, a]) => ({ q: /[？?]$/.test(q) || !/(か|は)$/.test(q) ? q : `${q}？`, a })), ...COMMON_FAQ]
  const near = Object.entries(DAI.new).filter(([k, x]) => k !== slug && (x.cat === w.cat || x.who.some((a) => w.who.includes(a)))).slice(0, 8)
  const body = EXTRA_CSS + `<main class="lp">
${heroHtml(w.name, `${w.name}を外注している会社の方へ`, `${h(w.q)}を、AIに。<br>${h(w.name)}の<em>外注を減らしましょう</em>`, w.lead, slug, w.name)}
${scopeSection(w.name, w)}
${w.test ? CAD_TEST : ''}
${waysSection(w.name, slug)}
${faqHtml(fq)}
<section class="sec"><div class="wrap">${finalCta(w.name, slug)}
  <p class="rel">この仕事が多い業種: ${whoLinks(w)}</p>
  <p class="rel">近い業務: ${near.map(([k, x]) => `<a href="${BASE}/${k}.html">${h(x.name)}</a>`).join('／')}　<a href="${BASE}/">…全${all.length + Object.keys(DAI.new).length}業務</a></p>
</div></section></main>`
  return shell(w.title, desc, url, body, ldFor(w.name, desc, url, fq, w.name), `${SITE}/images/ogp/outsourcing-${slug}.png?v=3`)
}

function gyoushuPage(key: string, g: Gyoushu, all: Gyomu[]): string {
  const slug = gySlug(key); const url = `${BASE}/${slug}.html`
  const names = g.work.map((x) => workName(x, all))
  const desc = `${g.name}の会社が外注している${names.slice(0, 4).join('・')}などの作業を、AIに任せて、アウトソーシングを減らしましょう。${g.ng}株式会社エクスブリッジ（名古屋・全国対応）。`
  const fq = [
    { q: `${g.name}では、どの作業からAIに任せればよいですか？`, a: `毎月必ずあり、手順が決まっていて、間違いに気づきやすい作業からです。${g.name}では「${names[0]}」「${names[1]}」が始めやすい候補です。` },
    { q: 'AIに任せられない仕事はありますか？', a: g.ng }, ...COMMON_FAQ]
  const body = EXTRA_CSS + `<main class="lp">
${heroHtml(g.name, `${g.name}の会社の方へ`, `${h(g.name)}の外注仕事を、<br><em>AIに任せましょう</em>`, g.lead, slug, `${g.name}の業務`)}
<section class="sec"><div class="wrap"><h2>${h(g.h)}</h2><p class="keep">${h(g.p)}</p></div></section>
<section class="sec sec-tint"><div class="wrap"><h2>AIに任せられる<span class="ac">仕事</span></h2>
<div class="wk">${g.work.map((x) => `<a href="${BASE}/${x}.html"><b>${h(workName(x, all))}</b>${h(daikouOf(x).take[0])}ところから。できあがるのは、${h(daikouOf(x).get)}。</a>`).join('')}</div>
<p class="keep" style="margin-top:14px"><strong>AIに任せないこと</strong>：${h(g.ng)}</p></div></section>
${reduceSection(slug)}
${waysSection('その作業', slug)}
${faqHtml(fq)}
<section class="sec"><div class="wrap">${finalCta(`${g.name}の業務`, slug)}
  <p class="rel">ほかの業種: ${Object.keys(DAI.gyoushu).filter((k) => k !== key).map((k) => `<a href="${BASE}/${gySlug(k)}.html">${h(DAI.gyoushu[k].name)}</a>`).join('／')}</p>
</div></section></main>`
  return shell(g.title, desc, url, body, ldFor(`${g.name}の業務代行`, desc, url, fq, g.name), `${SITE}/images/ogp/outsourcing-${slug}.png?v=3`)
}

function faqs(g: Gyomu) {
  const c = CONTENT.get(g.slug); const d = DAI.base[g.slug]
  return [
    { q: `${g.name}は、どこまでAIに任せられますか？`, a: `${d.take.join('。')}。ここまでを任せられます。任せないのは、${d.ng}。` },
    ...(c?.faqs ?? []), ...COMMON_FAQ]
}

function page(g: Gyomu, all: Gyomu[]): string {
  const c = CONTENT.get(g.slug)
  const d = DAI.base[g.slug]; const part = d.mode === 'part'
  const title = d.title ?? `${lead(g)}${part ? 'の前後の作業' : ''}をAIに｜${lead(g).includes(g.name) ? 'アウトソーシングを減らす' : `${g.name}の外注を減らす`}`
  const desc = `${g.name}の外注を、AIに任せて減らしましょう。${d.take.join('。')}。できあがるのは、${d.get}。社内でAIにやらせる仕組みも作ります。株式会社エクスブリッジ（名古屋・全国対応）。`
  const url = `${BASE}/${g.slug}.html`
  const same = all.filter((x) => x.slug !== g.slug && g.cat && x.cat === g.cat)
  const rel = (same.length ? same : all.filter((x) => x.slug !== g.slug)).slice(0, 12)
  const catName = (g.cat && EXTRA.cats[g.cat]) || ''
  const own = (g.own ?? []).filter((id) => EXTRA.products[id])
  const fq = faqs(g)

  const body = EXTRA_CSS + `<main class="lp">
${heroHtml(g.name, `${g.name}を外注している会社の方へ`, `${h(lead(g))}${part ? 'の前後' : ''}を、AIに。<br>${h(g.name)}${part ? 'の<em>下ごしらえと後処理を任せましょう</em>' : 'の<em>外注を減らしましょう</em>'}`, c ? c.lead : `外注している${g.name}を、AIと人の確認で進める形に変えます。`, g.slug, g.name)}

${scopeSection(g.name, d)}

${waysSection(part ? `${g.name}の前後の作業` : g.name, g.slug, g.auto)}

${c ? c.sections.map((x, k) => `<section class="sec${k % 2 ? ' sec-tint' : ''}"><div class="wrap">
  <h2>${h(x.h)}</h2>
  ${paras(x.p)}
</div></section>`).join('\n') + `
<section class="sec"><div class="wrap">
  <h2>決める前に、自社で確かめること</h2>
  <div class="price-body">${c.checklist.map((x) => `<div class="ck">${h(x)}</div>`).join('')}</div>
</div></section>` : ''}

<section class="sec sec-tint"><div class="wrap">
  <h2>社内に作る場合の仕組み — <span class="ac">${h(g.name)}</span>の場合</h2>
  <div class="steps">
    ${g.steps.map((st, k) => `<div class="step"><span class="sn">${k + 1}</span><p>${h(st)}</p></div>`).join('')}
  </div>
</div></section>

${g.keep || own.length ? `<section class="sec"><div class="wrap">
  ${g.keep ? `<h2>仕組みを作らないほうがいい場合</h2>
  <p class="keep">${h(g.keep)}</p>
  <p class="keep">どちらが合うかは、件数と社内の人手で決まります。見本を見たときに、向いているほうをお伝えします。</p>` : ''}
  ${own.length ? `<h2>土台にする当社の製品</h2>
  <p class="keep">ゼロから作らず、当社が作って販売している次のシステムを土台にします。</p>
  <ul class="own">${own.map((id) => `<li><a href="${STORE}${id}&amp;ref=outsourcing-${h(g.slug)}">${h(EXTRA.products[id])}</a></li>`).join('')}</ul>` : ''}
</div></section>` : ''}

${proofSection(g.slug)}

${faqHtml(fq)}

<section class="sec"><div class="wrap">
  ${finalCta(g.name, g.slug)}
  <p class="rel">この仕事が多い業種: ${whoLinks(d)}</p>
  <p class="rel">${catName ? `${h(catName)}のほかの業務` : 'ほかの業務'}: ${rel.map((x) => `<a href="${BASE}/${x.slug}.html">${h(x.name)}</a>`).join('／')}　<a href="${BASE}/">…全${all.length + Object.keys(DAI.new).length}業務</a></p>
</div></section>
</main>`

  const ld = ldFor(g.name, desc, url, fq, g.name)
  return shell(title, desc, url, body, ld, `${SITE}/images/ogp/outsourcing-${g.slug}.png?v=3`)
}

/** /crowd/ — 「AIクラウドソーシング」という考え方の説明（2026-12-27）。具体の場は X-Direct Kurage ビジネス（exdirect.net/business/）。 */
const KBIZ = 'https://www.exdirect.net/business/'
function crowdPage(): string {
  const url = `${SITE}/crowd/`
  const title = 'AIクラウドソーシングとは｜AIを使える在宅の人に会社が直接頼む仕組み'
  const desc = 'AIクラウドソーシングは、AIを使いこなす在宅の人に、会社が直接仕事を頼む形です。時給が高くても、仕上がる量で比べると安くなります。従来のクラウドソーシングとの違い、会社と働く人それぞれの利点、社内でAIにやらせる場合との使い分けをまとめました。Kurage AIクラウドソーシング（株式会社エクスブリッジ）。'
  const rows: Array<[string, string, string]> = [
    ['値段の見方', '時給の安さで比べる', '同じ時間で仕上がる量で比べる'],
    ['選び方', '経歴と評価の数で選ぶ', 'AIで仕上げた見本と、できあがりの確かめ方で選ぶ'],
    ['AIの扱い', '使ってよいかが、あいまいなまま進む', '資料をAIに読ませてよいかを、最初に決める'],
    ['速い人の収入', '速く終えるほど、受け取る額が減る', '速く正確なほど、時間あたりの収入が上がる'],
    ['単価', '安い人に集まり、下がっていく', '速く正確な人ほど、高い単価で頼まれる']]
  const fq = [
    { q: 'AIクラウドソーシングとは何ですか？', a: 'AIを使いこなす在宅の人に、会社が直接仕事を頼む形のことです。AIを使える人は同じ時間で仕上げる量が多いので、時給が高くても、会社が払う額は下がります。働く人の単価は上がります。当社がこの考え方に付けた呼び名です。' },
    { q: '従来のクラウドソーシングと何が違いますか？', a: '値段の見方と選び方が違います。時給の安さでなく、同じ時間で仕上がる量で比べます。経歴でなく、AIで仕上げた見本と確かめ方で選びます。預ける資料をAIに読ませてよいかも、最初に決めます。' },
    { q: 'AIを使う人に頼むと、品質は大丈夫ですか？', a: 'AIは間違えることがあります。大事なのは、できあがりを人がどう確かめているかです。応募を受けるときに、どこをAIに任せ、どこを自分の目で見ているかを聞いてください。少ない量で試してから続けるのが安全です。' },
    { q: '時給が高くても、会社は得をしますか？', a: '仕上がる量で比べてください。たとえば同じ時間で5倍の量を仕上げる人なら、時給が3倍でも、1件あたりの額は下がります。ただし、どれだけ速くなるかは仕事と人で変わるので、見本と試しの発注で確かめます。' },
    { q: '社内でAIにやらせるのと、どちらがよいですか？', a: '毎月の件数が多く、手順が決まっている仕事は、社内でAIにやらせる仕組みにしたほうが合います（AI-IT顧問契約）。量に波がある仕事、たまにしか出ない仕事は、AIを使える人に頼むほうが合います。' },
    { q: 'どこで頼めますか？', a: 'この考え方を形にした掲示板が、X-Direct Kurage ビジネスです。名古屋・愛知の会社の仕事が載り、AIを使える在宅の人が会社へ直接応募します。登録も手数料もありません。' }]
  const body = EXTRA_CSS + `<main class="lp">
<nav class="crumb wrap" aria-label="パンくず"><a href="${SITE}/">株式会社エクスブリッジ</a> / AIクラウドソーシングとは</nav>
<section class="hero"><div class="wrap hero-in">
  <div class="hero-txt"><span class="badge">● Kurage AIクラウドソーシング</span>
    <h1>AIを使える人に、会社が直接頼む。<br><em>それが、AIクラウドソーシングです</em></h1>
    <p class="lead">同じ入力、同じ図面、同じ資料づくりでも、AIを使いこなす人は短い時間で仕上げます。時給が3倍でも、5倍の量が仕上がるなら、会社は安く早く受け取れ、働く人の収入は上がります。この頼み方を、当社は AIクラウドソーシングと呼んでいます。</p>
    <div class="cta-row"><a class="btn-fill" href="${KBIZ}#ref=exbridge-crowd-hero">X-Direct Kurage ビジネスを見る</a><a class="btn-ghost" href="#chigai">従来との違い</a></div></div>
  <div class="hero-chr"><img src="https://kurage.exbridge.jp/images/kurage-mascot-cutout.png" alt="Kurageさん" width="150" height="150" loading="eager"><p><strong>Kurage</strong><br>エクスブリッジのAI。読んで、打って、下書きするのが仕事です。</p></div>
</div></section>
<section class="sec"><div class="wrap"><h2>なぜ、いま<span class="ac">この頼み方</span>なのか</h2>
<p class="keep">これまでの在宅の仕事は、時間で値段が決まっていました。1時間でできる量は、誰がやってもそれほど変わらなかったからです。</p>
<p class="keep">AIを使う人が出てきて、ここが変わりました。資料を読む、表に写す、下書きを作る。こうした作業は、AIを使いこなす人と、手で進める人とで、かかる時間が大きく違います。それなのに、手で進める人と同じ時給で比べていると、速い人が正しく評価されません。</p>
<p class="keep">仕上がる量で比べれば、両方が得をします。たとえば、同じ時間で5倍の量を仕上げる人なら、時給が3倍になっても、会社が払う1件あたりの額は下がります。時給で頼んでも、1件いくらで頼んでも構いません。どれだけ速くなるかは仕事と人で変わるので、見本と、少ない量の試しで確かめます。</p></div></section>
<section class="sec sec-tint" id="chigai"><div class="wrap"><h2>従来のクラウドソーシングとの<span class="ac">違い</span></h2>
<div class="tw"><table><tr><th></th><td><strong>従来の頼み方</strong></td><td><strong>AIクラウドソーシング</strong></td></tr>
${rows.map(([a, b, c]) => `<tr><th>${h(a)}</th><td>${h(b)}</td><td>${h(c)}</td></tr>`).join('')}</table></div></div></section>
<section class="sec"><div class="wrap"><h2>会社にとって、働く人にとって</h2>
  <div class="two">
    <div><h3>仕事を出す会社</h3><p>同じ予算で、早く多く仕上がります。忙しい月だけ頼むこともできます。応募のときに見本と確かめ方を見るので、頼む前に仕事の進め方が分かります。</p></div>
    <div><h3>AIを使って在宅で働く人</h3><p>速く正確に仕上げる力が、そのまま収入になります。プログラムが書けなくても、AIに日本語で指示して仕事を仕上げられる人なら、エンジニアでなくても評価されます。</p></div>
  </div></div></section>
<section class="sec sec-tint"><div class="wrap"><h2>外に出している仕事の、<span class="ac">3つの行き先</span></h2>
<div class="steps">
  <div class="step"><span class="sn">1</span><p><strong>これまでどおり、人に外注する</strong><br>電話、訪問、現場、資格の要る仕事。人にしかできない仕事は、これからも人に頼みます。</p></div>
  <div class="step"><span class="sn">2</span><p><strong>AIを使える人に、直接頼む</strong><br>量に波がある仕事、たまに出る仕事。AIクラウドソーシングが合います。</p></div>
  <div class="step"><span class="sn">3</span><p><strong>社内で、AIにやらせる</strong><br>毎月の件数が多く、手順が決まっている仕事。<a href="${KOMON}?ref=exbridge-crowd">AI-IT顧問契約</a>で、社内の仕組みにします。</p></div>
</div>
<p class="keep" style="margin-top:14px">どの仕事がどこに合うかは、外に出している仕事を書き出すと見えてきます。<a href="${BASE}/${SAKUGEN}.html">アウトソーシングを減らす進め方</a>に、順番をまとめました。</p></div></section>
<section class="sec"><div class="wrap"><h2>形にしたのが、<span class="ac">X-Direct Kurage ビジネス</span>です</h2>
<p class="keep">この考え方を、実際の掲示板にしました。名古屋・愛知の会社が業務委託で外に出している仕事が載り、AIを使える在宅の人が、会社へ直接応募します。会員登録はありません。掲載料も成約の手数料もありません。応募する方の情報を、運営は受け取りません。</p>
<div class="cta-row"><a class="btn-fill" href="${KBIZ}#ref=exbridge-crowd-body">X-Direct Kurage ビジネスを見る</a><a class="btn-ghost" href="${KBIZ}post.html#ref=exbridge-crowd-body">会社の方（案件を載せる）</a><a class="btn-ghost" href="${BASE}/claude-code-dounyu.html">Claude Code の導入支援</a></div></div></section>
${faqHtml(fq)}
</main>`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'DefinedTerm', name: 'AIクラウドソーシング', description: fq[0].a, url },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: fq.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'AIクラウドソーシングとは', item: url }] }]
  return baseShell(title, desc, url, body, ld, { ...SHELL, refPrefix: 'crowd', ogImage: `${SITE}/images/ogp/crowd.png?v=3` })
}

function indexPage(all: Gyomu[]): string {
  const nw = Object.entries(DAI.new); const n = all.length + nw.length
  const title = `アウトソーシングをAIに｜外注していた入力・図面・資料づくりなど全${n}業務`
  const desc = `人材サービスや在宅の方に外注してきたパソコンの仕事を、AIに任せて、アウトソーシングを減らしましょう。当社が代行して確かめ、御社の中の仕組みにします。データ入力、商品登録、図面のCAD化、文字起こし、受注入力、資料作成など${n}業務。業種からも探せます。株式会社エクスブリッジ（名古屋・全国対応）。`
  const cats: Array<[string, string]> = [...Object.entries(DAI.cats), ...Object.entries(EXTRA.cats)]
  const list = cats.map(([k, v]) => ({ v, items: [
    ...nw.filter(([, w]) => w.cat === k).map(([slug, w]) => ({ slug, name: w.name, q: w.q })),
    ...all.filter((g) => g.cat === k).map((g) => ({ slug: g.slug, name: g.name, q: lead(g) }))] }))
  const fq = [
    { q: 'アウトソーシングとBPOの違いは何ですか？', a: 'アウトソーシングは業務を外部に委託する総称です。BPOは経理部門全体のように業務の流れごと長く外に出す形、代行は入力や文字起こしなど個別の作業を頼む形を指すことが多い言葉です。AIに任せやすいのは、主に代行にあたる作業です。' },
    { q: 'AIだけで仕上げるのですか？', a: 'いいえ。読み取り・入力・下書きをAIが行い、できあがりは人が元の資料と見比べます。迷った所は一覧にしてお渡しします。' },
    { q: 'Services as Software とは何ですか？', a: 'ソフトを貸すのではなく、仕事そのものをAIでこなし、済んだ結果を納める事業の形です。お客様はソフトの使い方を覚えずに、いつもの外注と同じように頼めます。' }, ...COMMON_FAQ]
  const body = EXTRA_CSS + `<main class="lp">
<section class="hero"><div class="wrap hero-in">
  <div class="hero-txt"><span class="badge">● 総務・人事・購買・技術で、外注を発注している方へ</span>
    <h1>外に出してきた仕事を、<br><em>AIに任せましょう</em></h1>
    <p class="lead">入力する、写す、分ける、下書きする。人材サービスや在宅の方に外注してきたパソコンの仕事は、AIでできるようになりました。エクスブリッジのAI自動化のノウハウを御社に入れて、アウトソーシングを減らしましょう。</p>
    <div class="cta-row"><a class="btn-fill" href="${contactUrl('外注している業務', 'index')}">外注している仕事を相談する</a><a class="btn-ghost" href="${BASE}/${SAKUGEN}.html">減らす進め方を見る</a></div></div>
  <div class="hero-chr"><img src="https://kurage.exbridge.jp/images/kurage-mascot-cutout.png" alt="Kurageさん" width="150" height="150" loading="eager"><p><strong>Kurage</strong><br>エクスブリッジのAI。読んで、打って、下書きするのが仕事です。</p></div>
</div></section>
<section class="sec"><div class="wrap"><h2>お立場に合わせて、<span class="ac">2つの入口</span>があります</h2>
  <div class="two">
    <div><h3>外注を発注している会社の方へ</h3><p>AI-IT顧問契約で、アウトソーシングを減らしましょう。いま外に出している仕事を、御社の中でAIが進める形に変えます。最初は当社が代行して、仕上がりを確かめていただけます。</p><p><a href="${BASE}/${SAKUGEN}.html">アウトソーシングを減らす進め方</a>／<a href="${KOMON}?ref=outsourcing-index">AI-IT顧問契約</a></p></div>
    <div><h3>フリーランス・在宅で仕事を請けている方へ</h3><p>請けている仕事にAIを入れるところを、一緒に進めます。同じ時間で、より多くの仕事を、確かめながら進められるようになります。</p><p><a href="${BASE}/claude-code-dounyu.html">Claude Code の導入支援</a>／<a href="${BASE}/daikou-gaisha.html">代行会社・BPOの方へ</a>／<a href="${SITE}/crowd/">AIクラウドソーシングとは</a></p></div>
  </div></div></section>
<section class="sec sec-tint"><div class="wrap"><h2>部署から探す</h2>
<div class="wk">${Object.entries(DAI.busho).map(([k, g]) => `<a href="${BASE}/busho-${k}.html"><b>${h(g.name)}</b>${g.work.slice(0, 4).map((x) => h(workName(x, all))).join('・')}</a>`).join('')}</div></div></section>
<section class="sec"><div class="wrap"><h2>業種から探す</h2>
<div class="wk">${Object.entries(DAI.gyoushu).map(([k, g]) => `<a href="${BASE}/${gySlug(k)}.html"><b>${h(g.name)}</b>${g.work.slice(0, 4).map((x) => h(workName(x, all))).join('・')}</a>`).join('')}</div></div></section>
<section class="sec sec-tint" id="work"><div class="wrap"><h2>業務から探す（全${n}業務）</h2>
${list.map((c) => `<h3>${h(c.v)}</h3>
<ul class="cols">${c.items.map((x) => `<li><a href="${BASE}/${x.slug}.html">${h(x.name)}</a>${x.q !== x.name ? `<span class="sub">（${h(x.q)}）</span>` : ''}</li>`).join('')}</ul>`).join('\n')}
<p style="margin-top:10px"><a href="${BASE}/rpa.html">RPAとの違いはこちら（RPAツールを買う前に）</a></p></div></section>
<section class="sec"><div class="wrap"><h2>AIに任せない仕事</h2>
<p class="keep">税務の申告、社会保険の手続き、許認可の申請、契約の法的な判断など、資格の要る仕事は引き受けません。その手前の、入力と整理までを行います。電話に出る、荷物を運ぶ、現場で測るといった、その場に人が要る仕事もできません。</p></div></section>
${reduceSection('index')}
${waysSection('その作業', 'index')}
<section class="sec"><div class="wrap"><h2>アウトソーシング・BPO・代行の違い</h2>
<div class="tw"><table>
<tr><th>アウトソーシング</th><td>業務のまとまりを外部の企業に委託すること全体を指す言葉</td></tr>
<tr><th>BPO</th><td>Business Process Outsourcing。経理部門全体のように、業務の流れごと長く外に出す形</td></tr>
<tr><th>代行</th><td>入力・文字起こし・商品登録など、個別の作業を件数や月額で頼む形</td></tr>
</table></div>
<p class="keep">仕事をAIでこなして結果を納める形は、米国では Services as Software と呼ばれています。<a href="${SITE}/vibeblog/2026-12-27-services-as-software-chusho-shinjigyou.html?ref=outsourcing-index">考え方はこちらの記事に書きました</a>。</p></div></section>
${faqHtml(fq)}
<section class="sec"><div class="wrap">${finalCta('頼みたい業務', 'index')}</div></section></main>`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'ItemList', name: title, numberOfItems: n,
      itemListElement: list.flatMap((c) => c.items).map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: `${BASE}/${x.slug}.html` })) },
    ...ldFor('アウトソーシングの見直し', desc, `${BASE}/`, fq, 'アウトソーシングをAIに').slice(0, 2),
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'アウトソーシングをAIに', item: `${BASE}/` }] },
  ]
  return shell(title, desc, `${BASE}/`, body, ld, `${SITE}/images/ogp/outsourcing-index.png?v=3`)
}

function rpaPage(all: Gyomu[]): string {
  // 実測: RPA 49,500/指数32・RPAとは 33,100/指数21。ツール購入前の比較需要を受ける
  const title = 'RPAとは｜ツールを買う前に知りたい、AI自動化との違いと使い分け'
  const desc = 'RPAは決めた手順を高速で繰り返す仕組み、AI自動化は読み取り・分類・下書きなど判断の入る作業まで肩代わりする仕組みです。UiPathやWinActorなどのRPAツールを導入する前に、どちらが自社の業務に合うかを判断するための整理と、業務別の具体例をまとめました。'
  const url = `${BASE}/rpa.html`
  const body = EXTRA_CSS + `<main class="wrap">
<nav class="crumb" aria-label="パンくず"><a href="${SITE}/">株式会社エクスブリッジ</a> / <a href="${BASE}/">アウトソーシングをAIに</a> / RPAとは</nav>
<section><div class="panel">
<p class="eyebrow">RPA × AI</p>
<h1>RPAとは。ツールを買う前に、<br>AI自動化との違いを知ってください。</h1>
<p class="lead">RPA（Robotic Process Automation）は「人がPCでやっている決まった操作を、
そのまま高速で繰り返す」仕組みです。強力ですが、向き不向きがはっきりしています。</p>
</div></section>
<section><div class="panel">
<h2>RPAが向く業務・向かない業務</h2>
<div class="tw"><table>
<tr><th>向く</th><td>手順が完全に決まっている転記・ダウンロード・定型入力。画面が変わらない社内システム間の連携</td></tr>
<tr><th>向かない</th><td>読み取りに判断が要るもの（手書き・レイアウトが揺れる帳票）、文章の下書き、分類・要約、例外の多い業務</td></tr>
</table></div>
<p>RPAの現場でよく起きるのは「画面が少し変わるとロボットが止まる」「例外だけ人がやるはずが、例外だらけになる」です。</p>
<h2>AI自動化との使い分け</h2>
<div class="tw"><table>
<tr><th>RPA</th><td>決めた操作の再生。判断はしない。ライセンス費が毎年かかるツールが中心</td></tr>
<tr><th>AI自動化</th><td>AI-OCRでの読み取り、分類、下書き生成など「判断の入る手前まで」を肩代わり。人は承認と例外に集中</td></tr>
</table></div>
<p>実務では「AIが読み取り・下書き → 人が承認 → 登録は自動」という組み合わせが、
止まらずに続く形だと考えています。当社はこの型で自社業務（記事作成・動画生成・データ判定）を毎日回しています。</p>
<h2>どの業務で使えるか</h2>
<p>AIに任せられる業務を、業務別・業種別にまとめています:
<a href="${BASE}/">AIに任せられる業務の一覧</a></p>
<p>構築は<a href="${KOMON}?ref=outsourcing-rpa">AI-IT顧問契約</a>（月16時間・税別16万円）の中で行います。
RPAツールの年間ライセンスを買う前に、一度ご相談ください。</p>
<p style="margin-top:14px"><a class="btn btn-main" href="${SITE}/contact.php?subject=${encodeURIComponent('RPA・AI自動化の相談')}">いま自動化したい業務を聞かせてください</a></p>
</div></section>
</main>`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: title, description: desc,
      url, datePublished: TODAY, dateModified: TODAY, inLanguage: 'ja',
      author: { '@id': `${SITE}/#organization` }, publisher: { '@id': `${SITE}/#organization` } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [
      { '@type': 'Question', name: 'RPAとは何ですか？',
        acceptedAnswer: { '@type': 'Answer', text: '人がPC上で行っている決まった操作（クリック・入力・転記など）を記録し、そのまま高速で繰り返すソフトウェアの仕組みです。手順が固定された定型業務に向きます。' } },
      { '@type': 'Question', name: 'RPAとAI自動化の違いは何ですか？',
        acceptedAnswer: { '@type': 'Answer', text: 'RPAは決めた操作の再生で、判断はしません。AI自動化は帳票の読み取り・分類・文章の下書きなど、判断の入る手前までを肩代わりします。画面変更や例外に弱いRPAの弱点を、AIと人の承認の組み合わせで補う設計が実務的です。' } },
      { '@type': 'Question', name: 'RPAツールは買うべきですか？',
        acceptedAnswer: { '@type': 'Answer', text: '手順が完全に固定で例外が少ない業務なら有効です。読み取りや判断が混ざる業務なら、年間ライセンスを払う前にAI自動化での内製を比較することをおすすめします。' } },
    ] },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '株式会社エクスブリッジ', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'アウトソーシングをAIに', item: `${BASE}/` },
      { '@type': 'ListItem', position: 3, name: 'RPAとは', item: url }] },
  ]
  return shell(title, desc, url, body, ld, `${SITE}/images/ogp/outsourcing-rpa.png`)
}

async function run() {
  EXTRA = JSON.parse(await fs.readFile(path.join(root, 'data', 'outsourcing-extra.json'), 'utf8'))
  for (const f of await fs.readdir(path.join(root, 'data', 'outsourcing-content')).catch(() => [] as string[])) {
    if (f.endsWith('.json')) CONTENT.set(f.slice(0, -5), JSON.parse(await fs.readFile(path.join(root, 'data', 'outsourcing-content', f), 'utf8')))
  }
  const all: Gyomu[] = (JSON.parse(await fs.readFile(path.join(root, 'data', 'outsourcing-list.json'), 'utf8')) as Gyomu[])
    .map((g) => ({ ...g, ...(EXTRA.items[g.slug] ?? {}) }))
  DAI = YAML.parse(await fs.readFile(path.join(root, 'data', 'outsourcing-daikou.yaml'), 'utf8'))
  const out = path.join(root, 'dist', 'outsourcing')
  await fs.mkdir(out, { recursive: true })
  for (const g of all) {
    await fs.writeFile(path.join(out, `${g.slug}.html`), page(g, all))
  }
  for (const [k, w] of Object.entries(DAI.new)) await fs.writeFile(path.join(out, `${k}.html`), newWorkPage(k, w, all))
  for (const [k, g] of Object.entries(DAI.gyoushu)) await fs.writeFile(path.join(out, `${gySlug(k)}.html`), gyoushuPage(k, g, all))
  for (const [k, g] of Object.entries(DAI.busho)) await fs.writeFile(path.join(out, `busho-${k}.html`), bushoPage(k, g, all))
  await fs.writeFile(path.join(out, `${SAKUGEN}.html`), sakugenPage(all))
  await fs.writeFile(path.join(out, 'index.html'), indexPage(all))
  const crowdOut = path.join(root, 'dist', 'crowd'); await fs.mkdir(crowdOut, { recursive: true })
  await fs.writeFile(path.join(crowdOut, 'index.html'), crowdPage())
  await fs.writeFile(path.join(crowdOut, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${SITE}/crowd/</loc><lastmod>${TODAY}</lastmod></url>\n</urlset>\n`)
  await fs.writeFile(path.join(out, 'rpa.html'), rpaPage(all))
  const urls = [`${BASE}/`, `${BASE}/rpa.html`, ...all.map((g) => `${BASE}/${g.slug}.html`), ...Object.keys(DAI.new).map((k) => `${BASE}/${k}.html`), ...Object.keys(DAI.gyoushu).map((k) => `${BASE}/${gySlug(k)}.html`), ...Object.keys(DAI.busho).map((k) => `${BASE}/busho-${k}.html`), `${BASE}/${SAKUGEN}.html`]
  const sm = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}\n</urlset>\n`
  await fs.writeFile(path.join(out, 'sitemap.xml'), sm)
  console.log(`outsourcing: ${all.length + Object.keys(DAI.new).length}業務 + ${Object.keys(DAI.gyoushu).length}業種 + index + sitemap`)
}

run()
