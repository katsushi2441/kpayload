/**
 * exbridge.jp/agent/ — Kurage AIエージェント開発トラッカー（いま話題のAIエージェントの技術を毎日）。
 *
 * 何のためか（2026-11-07 ユーザー「Jevが話題になったみたいに、話題になってる技術情報がいいんだけど」
 * 「最近だとgrok bot とかdotsとか、トレンドな技術ってあるよね」）:
 * 大手の新しいエージェント（Grok Bot・dots）と、急に伸びたOSS（Jev など）と、開発者の間の話題を1か所に。
 * それぞれに「手元のモデルで動くか」「外部のAIサービスへ送る作りか」を書き、
 * 「社内で、データを外に出さずに使いたい」相談につなげる。
 *
 * データ: data/agent/items.json（scripts/agent-fetch.py が毎日作る）
 * 出力:   /home/kojima/work/exbridge_jp/agent/{index.html, p/<大手>.html, r/<owner--repo>.html, sitemap.xml}
 * 困りごと: data/agent/needs.json（scripts/agent-needs.py が新しく載った OSS だけ振り分ける）→ n/<区分>.html
 * 画像:   outputs/agent-ogp-specs.json → scripts/make_agent_ogp.py
 * 配置:   bash scripts/deploy.sh agent
 *   npx tsx scripts/build-agent.ts
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SITE } from './site'
import { TODAY, h, attr, shell as baseShell } from './page-shell'
import { companyPr } from './company-pr'
import { loadKm, kmBody, kmLd, kmTitle } from './komarigoto-render'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = '/home/kojima/work/exbridge_jp/agent'
const BASE = `${SITE}/agent`
const REF = 'agent'
const NAME = 'Kurage AIエージェント開発トラッカー'

type Launch = { slug: string; name: string; maker: string; date: string; status: string; what: string; points: string[]; caution: string; official: string; sources: [string, string][] }
type Repo = { last_seen?: string; checked?: string; gone?: boolean; repo: string; slug: string; url: string; desc: string; name_ja: string; what: string; stars: number; created: string; per_day: number; d1: number | null; d7: number | null; license: string; lang: string; topics: string[]; pushed: string; local: boolean; keys: string[]; telemetry: boolean; related: string[]; pinned?: { memo: string } | null; homepage: string }
type Hn = { id: string; title: string; title_ja: string; what: string; url: string; hn: string; points: number; comments: number; date: string }

const data = JSON.parse(await fs.readFile(path.join(root, 'data', 'agent', 'items.json'), 'utf8')) as { generated_at: string; launches: Launch[]; repos: Repo[]; hn: Hn[] }
const launches = data.launches
const repos = data.repos.filter((r) => r.what)   // 日本語の説明が付いたものだけ載せる
// これまでに話題になったOSS（45日の窓から外れたもの）。agent-fetch.py が data/agent/archive.json に残す（2026-12-21）。
// 窓から外れたページはサイトマップからもリンクからも外れて本番に残るだけで、それでも28日で139クリックあった。
const arcFile = path.join(root, 'data', 'agent', 'archive.json')
const archive = (await fs.stat(arcFile).then(() => true, () => false)) ? JSON.parse(await fs.readFile(arcFile, 'utf8')) as Record<string, Repo> : {}
const curSlugs = new Set(repos.map((r) => r.slug))
const past = Object.values(archive).filter((r) => r.what && !r.gone && !curSlugs.has(r.slug) && !r.repo.startsWith('_'))
  .sort((a, b) => b.stars - a.stars)
const lname = Object.fromEntries(launches.map((l) => [l.slug, `${l.maker} の ${l.name}`]))
// 当社の日本語導入キットがある OSS（data/agent/kits.json）。リポジトリのページにキットの案内を出す（2026-12-13）
type Kit = { id?: string; title?: string; what?: string; book?: { slug: string; title: string; what: string } }   // book＝同じ OSS の Mind の電子書籍（2026-12-22）。キットが無く本だけの OSS は book だけを書く（2026-12-25）
const kits = JSON.parse(await fs.readFile(path.join(root, 'data', 'agent', 'kits.json'), 'utf8')) as Record<string, Kit>
const kitOf = (r: Repo): Kit | null => (r.repo.toLowerCase() in kits && !r.repo.startsWith('_') ? kits[r.repo.toLowerCase()] : null)

const FOOT = `<a href="${SITE}/company">会社概要</a>　<a href="${BASE}/">${NAME}</a>　<a href="${SITE}/ai-it-komon.html#ref=${REF}-foot">AI-IT顧問</a>　<a href="https://kappstore.exbridge.jp/#ref=${REF}-foot">Kurage App Store</a>　<a href="${SITE}/contact.php">お問い合わせ</a>`
type OgSpec = { name: string; title: string; sub: string; chips: string[]; badge: string }
const ogSpecs: OgSpec[] = []
function og(spec: OgSpec): string {
  ogSpecs.push(spec)
  const v = crypto.createHash('sha1').update(JSON.stringify(spec)).digest('hex').slice(0, 8)
  return `${SITE}/images/agent/${spec.name}.png?v=${v}`
}
const ymd = (s: string) => (s || '').replace(/^(\d{4})-(\d{2})-(\d{2}).*/, '$1年$2月$3日').replace(/年0/, '年').replace(/月0/, '月')
const num = (n: number) => n.toLocaleString('en-US')
/** 増減（＋186・−2）。★が減った日に「＋-2」と出ていた（2026-12-29） */
const sgn = (n: number) => (n < 0 ? `−${num(-n)}` : `＋${num(n)}`)
const rUrl = (r: Repo) => `${BASE}/r/${r.slug}.html`
const pUrl = (l: Launch) => `${BASE}/p/${l.slug}.html`
const short = (r: Repo) => r.repo.split('/')[1]
const ARC_URL = `${BASE}/archive.html`
const SEC_URL = `${BASE}/security.html`
const SEC_HN = /backdoor|secur|vulnerab|sends (your|each)|leak|exploit|malware|injection|privacy|training on|telemetry/i

const xw = (t: string) => [...t].reduce((a, c) => a + (c.charCodeAt(0) < 0x1100 ? 1 : 2), 0)
function shareBox(text: string, url: string, kind: string): string {
  let t = text
  while (xw(t) + 24 > 280 && t.length > 20) t = t.slice(0, -2)
  const x = `https://x.com/intent/post?text=${encodeURIComponent(t)}&url=${encodeURIComponent(`${url}#ref=x-share-${REF}-${kind}`)}`
  const copy = `${t}\n${url}#ref=copy-${REF}-${kind}`
  return `<div class="wrap"><div class="ag-share"><b>このページを共有</b><a class="ag-x" href="${attr(x)}" target="_blank" rel="noopener">Xで共有</a>`
    + `<button type="button" class="ag-copy" data-copy="${attr(copy)}">概要とURLをコピー</button><span class="ag-done" hidden>コピーしました</span></div></div>`
}
const SHARE_JS = `<script>document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.ag-copy');if(!b)return;var t=b.getAttribute('data-copy');function ok(){var d=b.parentNode.querySelector('.ag-done');if(d){d.hidden=false;setTimeout(function(){d.hidden=true},2500)}}if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(t).then(ok)}else{var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}});</script>`
const splitHero = (b: string) => { const i = b.indexOf('</section>'); return i < 0 ? [b, ''] : [b.slice(0, i + 10), b.slice(i + 10)] }
const shell = (t: string, d: string, u: string, b: string, l: unknown[], ogImage: string, share = '') => {
  const [hero, rest] = splitHero(b)
  return baseShell(t, d, u, hero + share + rest + SHARE_JS, l, { refPrefix: REF, base: BASE, footerLinks: FOOT, ogImage })
}

const CSS = `<style>
.hero .kicker::before{content:"";display:inline-block;width:26px;height:30px;margin-right:7px;vertical-align:-9px;background:url(https://kurage.exbridge.jp/images/kurage-mascot-cutout-300.webp) center/contain no-repeat}
.hero .ag-meta{margin:10px 0 0;font-size:12.5px;line-height:1.8;opacity:.9;overflow-wrap:anywhere}.hero .ag-meta a{color:inherit}
.ag-sec{padding:26px 0 6px}.ag-sec>h2{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.ag-sec>h2 small{font-size:13px;color:var(--muted);font-weight:700}
.ag-sec>p.lead2{margin:0 0 12px;color:var(--muted);font-size:14.5px;line-height:1.8}
.ag-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px}
.ag-card{display:block;background:#fff;border:1px solid var(--line);border-left:5px solid #0a9a8f;border-radius:12px;padding:14px 16px;text-decoration:none;color:var(--ink);min-width:0}
.ag-card:hover{border-color:#0a9a8f}.ag-card b{display:block;font-size:16.5px;overflow-wrap:anywhere}.ag-card i{display:block;font-style:normal;font-size:13px;color:#00687b;font-weight:800;margin:2px 0 6px}
.ag-card p{margin:0;font-size:14px;line-height:1.75;color:#33414d}.ag-card .meta{margin-top:8px;font-size:12.5px;color:var(--muted)}
.ag-card.big{border-left-color:#12202f}
.ag-tag{display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:2px 10px;margin:6px 6px 0 0;background:#e6f4f6;color:#00687b}
.ag-tag.warn{background:#fff3e0;color:#9a4b00}.ag-tag.ok{background:#e6f7ec;color:#11683a}
.ag-box{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:0 0 12px}
.ag-box dl{display:grid;grid-template-columns:8em minmax(0,1fr);gap:8px 12px;margin:0;font-size:14.5px}.ag-box dt{font-weight:800;color:var(--muted)}.ag-box dd{margin:0;overflow-wrap:anywhere}
.ag-box p{margin:6px 0;font-size:14.5px;line-height:1.85}.ag-box ul{margin:0;padding-left:1.2em}.ag-box li{font-size:14.5px;line-height:1.8;margin:4px 0}
.ag-box.memo{border-left:5px solid #12202f}.ag-box.warn{border-left:5px solid #e08a00}
.ag-hn li{list-style:none;padding:10px 0;border-top:1px dotted var(--line);font-size:14.5px;line-height:1.7}.ag-hn li:first-child{border-top:0}.ag-hn ul{margin:0;padding:0}
.ag-hn small{color:var(--muted)}
.ag-share{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:14px 0 0;padding:12px 14px;background:#e6f7f3;border:1px solid #bcecd3;border-radius:12px}.ag-share b{font-size:14px;margin-right:4px}
.ag-x,.ag-copy{display:inline-flex;align-items:center;min-height:40px;padding:8px 16px;border-radius:999px;font-weight:800;font-size:14px;text-decoration:none;cursor:pointer;border:1px solid #0a726b}.ag-x{background:#12202f;border-color:#12202f;color:#fff}.ag-copy{background:#fff;color:#0a726b;font-family:inherit}.ag-done{font-size:13px;color:#0a726b;font-weight:700}
.hero .ag-point{margin:8px 0 0;display:inline-block;background:rgba(255,255,255,.14);border-radius:8px;padding:6px 12px;font-weight:800;font-size:15px;line-height:1.6}
.ag-need{font-size:13.5px;margin:8px 0 0;line-height:1.9}.ag-need a{font-weight:700;margin-right:6px}
.ag-tbl{overflow-x:auto}.ag-tbl table{border-collapse:collapse;width:100%;min-width:560px;font-size:14px;background:#fff}.ag-tbl th,.ag-tbl td{border:1px solid var(--line);padding:7px 9px;text-align:left;vertical-align:top}.ag-tbl th{background:#f2f7f8;font-size:13px}
.ag-needs{display:flex;flex-wrap:wrap;gap:8px}.ag-needs a{display:inline-block;background:#fff;border:1px solid var(--line);border-radius:999px;padding:7px 14px;font-weight:700;font-size:14px;text-decoration:none;color:var(--ink)}.ag-needs a small{color:var(--muted);font-weight:600;margin-left:4px}
.ag-cta{background:#12202f;color:#e8f1f2;border-radius:14px;padding:18px 20px;font-size:14.5px;line-height:1.85}.ag-cta a{color:#7fe0d4;font-weight:800}
@media(max-width:520px){.ag-box dl{grid-template-columns:1fr}.ag-box dd{margin:0 0 6px}}
</style>`

async function write(rel: string, html: string) {
  const f = path.join(outDir, rel)
  await fs.mkdir(path.dirname(f), { recursive: true })
  await fs.writeFile(f, html)
}
const urls: string[] = []
const lastmod: Record<string, string> = {}

function tags(r: Repo): string {
  const t: string[] = []
  if (r.local && !r.keys.length) t.push('<span class="ag-tag ok">手元のモデルでも動く作り</span>')   // キーが要るものに「手元で動く」を出すと誤解させる（Jev）
  if (r.keys.length) t.push(`<span class="ag-tag warn">外部AIのキーが要る（${h(r.keys.map((k) => k.replace('_API_KEY', '')).join('・'))}）</span>`)
  if (r.telemetry) t.push('<span class="ag-tag warn">利用データの送信あり</span>')
  if (r.license) t.push(`<span class="ag-tag">${h(r.license === 'NOASSERTION' ? 'ライセンス要確認' : r.license)}</span>`)
  return t.join('')
}
const growth = (r: Repo) => r.d1 != null ? `前日から${sgn(r.d1)}★` : `1日あたり約${num(r.per_day)}★`
const repoCard = (r: Repo, ref: string) => `<a class="ag-card" href="${rUrl(r)}#ref=${REF}-${ref}"><b>${h(short(r))}</b><i>${h(r.name_ja || r.repo)}</i><p>${h(r.what)}</p>`
  + `<div class="meta">★${num(r.stars)}・${growth(r)}・${ymd(r.created)}公開</div>${tags(r)}</a>`
const pastCard = (r: Repo, ref: string) => `<a class="ag-card" href="${rUrl(r)}#ref=${REF}-${ref}"><b>${h(short(r))}</b><i>${h(r.name_ja || r.repo)}</i><p>${h(r.what)}</p>`
  + `<div class="meta">★${num(r.stars)}（${ymd(r.checked || r.last_seen || '')}時点）・${ymd(r.created)}公開</div>${tags(r)}</a>`
const launchCard = (l: Launch, ref: string) => `<a class="ag-card big" href="${pUrl(l)}#ref=${REF}-${ref}"><b>${h(l.name)}</b><i>${h(l.maker)}・${ymd(l.date)}・${h(l.status)}</i><p>${h(l.what)}</p></a>`
const cta = (ref: string) => companyPr(REF, ref, `「こういうエージェントを、社内のデータを外に出さずに使いたい」という相談を受けています。当社（株式会社エクスブリッジ）は名古屋のシステム開発会社で、話題のOSSを手元のモデルで動くように直して業務に入れるところまでやっています。このトラッカーも、AI が毎日集めて書いています。`)
const ABOUT = `<p class="note">${NAME}は、GitHub で直近45日に公開されて急に★が増えているAIエージェント関連のリポジトリ、大手の発表、Hacker News で点数の高い記事を毎日集めています。公開から45日を過ぎたリポジトリは「これまでに話題になったOSS」に残し、★の数は順に取り直しています。「手元のモデルでも動く作り」「外部AIのキーが要る」は README の記述から判定したもので、動かして確かめた結果ではありません（当社で試したものだけ「当社で試したこと」を書いています）。最終更新：${h(data.generated_at)}</p>`

// ---------- AI の検索に出典として引かれる形（2026-12-21）。冒頭に答えの1〜2文、見出しの下に出典・最終更新日・件数。全ページ共通
const UPDATED = (data.generated_at || TODAY).slice(0, 10)
const META = (src: string, extra: string) => `<p class="ag-meta">出典: ${src}／最終更新日: <time datetime="${h(UPDATED)}">${ymd(UPDATED)}</time>／${extra}</p>`
/** リポジトリのページの冒頭の答え（データだけから組む）。 */
const repoLead = (r: Repo, old: boolean) => `${r.repo}（GitHub）は、${r.what.replace(/。?$/, '。')}${ymd(r.created)}に公開され、★は${num(r.stars)}${old ? `（${ymd(r.checked || r.last_seen || TODAY)}時点）` : `（1日あたり約${num(r.per_day)}）`}です。`
  + `ライセンスは${r.license && r.license !== 'NOASSERTION' ? `${r.license}で` : '表示がなく'}、`
  + (r.keys.length ? `README によると外部のAIサービスのキー（${r.keys.map((k) => k.replace('_API_KEY', '')).join('・')}）が要る作りです。` : r.local ? 'README に手元のモデル（Ollama など）で動かす方法が書かれています。' : 'README から外部のAIサービスへ送る作りかどうかは読み取れませんでした。')

/** 冒頭の1行（2026-12-29）。ChatGPT などに聞く人が知りたい「手元で動くか・キーが要るか・ライセンス・伸び」を、説明より前に言い切る。 */
const runs = (r: Repo) => (r.keys.length ? `外部AIのキーが要る（${r.keys.map((k) => k.replace('_API_KEY', '')).join('・')}）` : r.local ? 'APIキー無しで手元のモデルでも動く作り' : '外部のAIへ送る作りかは README から読み取れない')
const lic = (r: Repo) => (r.license && r.license !== 'NOASSERTION' ? `ライセンス ${r.license}` : 'ライセンス表示なし')
const point = (r: Repo, old: boolean) => [runs(r), lic(r), old ? `★${num(r.stars)}（${ymd(r.checked || r.last_seen || TODAY)}時点）` : r.d7 != null ? `1週間で★${sgn(r.d7)}` : `1日あたり約${num(r.per_day)}★`].join('・')

// ---------- 困りごとから探す（2026-12-29 ユーザー「AIエージェント開発トラッカーもchatgptに拾われるようにして」）
// ChatGPT に人が聞くのは OSS の名前でなく「PDF を AI に読ませたい」のような困りごとの形。区分ごとにまとめのページを作り、
// 冒頭で「この条件ならこれ」と言い切る。振り分けは scripts/agent-needs.py（gemma4）が data/agent/needs.json に残す。
// local だけは README の判定（local・keys）から作る。id を足すときは agent-needs.py の NEEDS も直す。
type Need = { id: string; label: string; q: string; tips: string[] }
const NEEDS: Need[] = [
  { id: 'local', label: 'APIキー無し・手元のモデルで動く', q: 'APIキー無しで、手元のモデルで動くAIエージェントのOSS', tips: ['README に Ollama などの手元のモデルで動かす方法が書かれていて、外部AIのキーの設定が見当たらないものを並べています。動かして確かめた結果ではありません。', '要るGPUのメモリはモデルの大きさで変わります。まず小さいモデルで試し、足りなければ大きくしてください。'] },
  { id: 'docs', label: 'PDF・社内文書をAIに読ませる', q: 'PDFや社内文書をAIに読ませたい', tips: ['表や図の多いPDFは、文字だけを取り出す方式だと崩れます。表の形やレイアウトを残して変換できるかを、手元の文書で試してください。', '社外に出せない文書は、外部AIのキーが要る作りのものに渡さないでください。'] },
  { id: 'browser', label: 'ブラウザの作業をAIに任せる', q: 'ブラウザの作業（Webサイトの操作・情報の取得）をAIに任せたい', tips: ['ログインが要るサイトを任せると、そのアカウントの権限をエージェントに渡すことになります。専用のアカウントを作り、権限を絞ってください。', 'サイトの利用規約が自動の操作を禁じていないかを確かめてください。'] },
  { id: 'pc', label: 'パソコンの操作をAIに任せる', q: 'パソコンの操作をAIに任せたい', tips: ['画面に写っているもの（メール・顧客の情報など）をAIのサービスへ送る作りのものがあります。送り先を確かめてください。', '最初は、誤って操作しても困らないパソコンや仮想環境で試してください。'] },
  { id: 'coding', label: 'Claude Code・Codexを使いやすくする', q: 'Claude Code・CodexなどのコーディングエージェントをもっとAI任せで使いたい', tips: ['エージェントに渡す権限（触れるフォルダ・実行できるコマンド・本番の鍵）を絞ってから入れてください。', '拡張機能やスキルは、出している人を確かめてください。公式に見える名前でも別の人が出したものがあります。'] },
  { id: 'memory', label: 'AIに前のやりとりを覚えさせる', q: 'AIエージェントに前のやりとりや知識を覚えさせたい', tips: ['覚えさせた内容がどこに保存されるか（手元のファイルか、外部のサービスか）を確かめてください。', '個人情報や社外秘を覚えさせると、別の作業の答えに出てくることがあります。覚えさせる範囲を決めてください。'] },
  { id: 'office', label: 'Excel・Word・PowerPointをAIで作る', q: 'Excel・Word・PowerPointの資料をAIで作りたい', tips: ['作った資料の数字や引用は、元の資料と突き合わせてから使ってください。', '社外秘の資料を読ませるなら、外部AIのキーが要る作りかを先に確かめてください。'] },
  { id: 'video', label: '動画をAIで作る', q: '動画をAIで作りたい', tips: ['使う素材（画像・音楽・人の声）の権利を確かめてから使ってください。', '動画の生成は外部のAIサービスの利用料がかさみやすいので、上限を決めてから動かしてください。'] },
  { id: 'connect', label: '社内のシステムをAIから使えるようにする', q: '社内のシステムやWebサービスを、AIから使えるようにしたい（MCPなど）', tips: ['AIから呼べる操作を「読むだけ」と「書き換える」に分け、書き換える操作には人の確認を挟んでください。', 'MCPサーバーは出している人を確かめ、渡す鍵の権限を絞ってください。'] },
  { id: 'multi', label: '複数のAIエージェントに役割を分ける', q: '複数のAIエージェントに役割を分けて仕事をさせたい', tips: ['エージェントの数だけAIの利用料がかかります。上限を決めてから動かしてください。', 'エージェント同士のやりとりの記録を残し、どこで間違えたかを後から追えるようにしてください。'] },
]
const needsFile = path.join(root, 'data', 'agent', 'needs.json')
const needsOf = (await fs.stat(needsFile).then(() => true, () => false)) ? JSON.parse(await fs.readFile(needsFile, 'utf8')) as Record<string, { needs: string[] }> : {}
const allRepos = [...repos.map((x) => [x, false] as const), ...past.map((x) => [x, true] as const)]
const inNeed = (id: string, r: Repo) => (id === 'local' ? r.local && !r.keys.length : (needsOf[r.slug]?.needs || []).includes(id))
const needRepos = Object.fromEntries(NEEDS.map((n) => [n.id, allRepos.filter(([r]) => inNeed(n.id, r)).sort((a, b) => b[0].stars - a[0].stars)]))
const liveNeeds = NEEDS.filter((n) => needRepos[n.id].length >= 3)   // 3件に満たない区分はページを作らない
const nUrl = (n: Need) => `${BASE}/n/${n.id}.html`
const needLinks = (r: Repo, ref: string) => { const xs = liveNeeds.filter((n) => inNeed(n.id, r)); return xs.length ? `<p class="ag-need">目的から探す: ${xs.map((n) => `<a href="${nUrl(n)}#ref=${REF}-${ref}">${h(n.label)}</a>`).join('　')}</p>` : '' }

// ---------- リポジトリごと
for (const [r, old] of allRepos) {
  const url = rUrl(r)
  const asOf = ymd(r.checked || r.last_seen || TODAY)
  const rel = launches.filter((l) => r.related.includes(l.slug))
  const title = `${short(r)}とは｜${r.name_ja || 'AIエージェント'}・GitHubで話題${old ? 'になったOSS' : ''}｜${NAME}`
  const desc = `${r.repo}（${ymd(r.created)}公開・★${num(r.stars)}）は${r.what.replace(/。$/, '')}。${point(r, old)}。`
  const warn: string[] = []
  if (r.keys.length) warn.push(`README に ${r.keys.map((k) => `<code>${h(k)}</code>`).join('・')} の設定が書かれています。指示やページの中身を、そのAIサービスへ送って判断する作りと考えられます。社外に出せない情報を扱うなら、送り先を社内のモデルに替えられるかを先に確かめてください。`)
  if (r.telemetry) warn.push('README に利用データ（テレメトリ）の送信についての記述があります。止め方を確かめてから使ってください。')
  if (r.keys.length && r.local) warn.push('README には手元のモデル（Ollama など）に関する記述もあります。どこまで社内で閉じられるかは、動かして確かめる必要があります。')
  if (!r.keys.length && r.local) warn.push('README に、Ollama などの手元のモデルで動かす方法が書かれています。社内で閉じて使える見込みがあります。')
  if (r.license === 'NOASSERTION' || !r.license) warn.push('ライセンスがはっきりしません。業務で使う前に、リポジトリのライセンスの表示を確かめてください。')
  else if (/AGPL|GPL|CC-BY-NC|BUSL|SSPL/i.test(r.license)) warn.push(`ライセンスは ${h(r.license)} です。社内で使うだけか、改造して配るか、サービスとして公開するかで守ることが変わります。`)
  const others = repos.filter((x) => x.slug !== r.slug).slice(0, 6)
  const kicker = old ? 'これまでに話題になったOSS' : 'いま話題のOSS'
  const starLine = old ? `${num(r.stars)}（${asOf}時点）` : `${num(r.stars)}（1日あたり約${num(r.per_day)}${r.d1 != null ? `・前日から${sgn(r.d1)}` : ''}${r.d7 != null ? `・1週間で${sgn(r.d7)}` : ''}）`
  const pastOthers = old ? past.filter((x) => x.slug !== r.slug).slice(0, 6) : []
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}｜${kicker}</p><h1>${h(short(r))}</h1><p class="ag-point">${h(point(r, old))}</p><p class="lead">${h(repoLead(r, old))}</p>${META(`<a href="${attr(r.url)}" rel="noopener">GitHub の ${h(r.repo)}</a>（★の数・README）`, old ? `これまでに話題になったOSS ${num(past.length)}件` : `いま話題のOSS ${num(repos.length)}件`)}</div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › ${old ? `<a href="${ARC_URL}">${kicker}</a>` : kicker}</p>${needLinks(r, `r-${r.slug}`)}
<section class="ag-sec"><h2>${old ? 'どんなリポジトリか' : 'なぜ話題か'}</h2><div class="ag-box"><dl><dt>リポジトリ</dt><dd><a href="${attr(r.url)}" rel="noopener" target="_blank">${h(r.repo)}</a></dd><dt>公開</dt><dd>${ymd(r.created)}</dd>
<dt>★の数</dt><dd>${starLine}</dd>${old && r.last_seen ? `<dt>このトラッカーに載っていた日</dt><dd>${ymd(r.last_seen)}まで（GitHub で★の伸びが大きいOSSとして毎日載せていました）</dd>` : ''}
<dt>言語</dt><dd>${h(r.lang || '—')}</dd><dt>ライセンス</dt><dd>${h(r.license || '表示なし')}</dd><dt>最後の更新</dt><dd>${ymd(r.pushed)}</dd>
${r.desc ? `<dt>本人の説明</dt><dd>${h(r.desc)}</dd>` : ''}</dl><div>${tags(r)}</div></div></section>
${kitOf(r) ? `<section class="ag-sec"><h2>${h(short(r))}を日本語で使う</h2>${kitOf(r)!.id ? `<div class="ag-cta">${h(kitOf(r)!.what!)}<br><a href="https://kappstore.exbridge.jp/app.php?id=${kitOf(r)!.id}#ref=${REF}-kit-${r.slug}">${h(kitOf(r)!.title!)}（Kurage App Store）</a></div>` : ''}${kitOf(r)!.book ? `<div class="ag-cta"${kitOf(r)!.id ? ' style="margin-top:10px"' : ''}>${h(kitOf(r)!.book!.what)}<br><a href="https://www.exdirect.net/mind/${kitOf(r)!.book!.slug}#ref=${REF}-book-${r.slug}">電子書籍『${h(kitOf(r)!.book!.title)}』（X-Direct Kurage Mind）</a></div>` : ''}</section>` : ''}
${r.pinned?.memo ? `<section class="ag-sec"><h2>当社で試したこと</h2><div class="ag-box memo"><p>${h(r.pinned.memo)}</p></div></section>` : ''}
<section class="ag-sec"><h2>会社で使う前に確かめること</h2><div class="ag-box warn"><ul>${(warn.length ? warn : ['README から、外部へ送る作りかどうかは読み取れませんでした。社内の情報を扱う前に、通信先を確かめてください。']).map((w) => `<li>${w}</li>`).join('')}</ul></div></section>
${rel.length ? `<section class="ag-sec"><h2>関係する大手の製品</h2><div class="ag-grid">${rel.map((l) => launchCard(l, `r-${r.slug}`)).join('')}</div><p class="note">この OSS の説明に ${rel.map((l) => h(lname[l.slug])).join('・')} の名前が出てきます。大手の製品と同じことを、自分の環境で動かす選択肢です。</p></section>` : ''}
${cta(`r-${r.slug}`)}
<section class="ag-sec"><h2>${old ? 'いま話題のOSS' : 'ほかに話題のOSS'}</h2><div class="ag-grid">${others.map((x) => repoCard(x, `r-${r.slug}`)).join('')}</div></section>
${pastOthers.length ? `<section class="ag-sec"><h2>これまでに話題になったOSS <small><a href="${ARC_URL}#ref=${REF}-r-${r.slug}">${num(past.length)}件の一覧</a></small></h2><div class="ag-grid">${pastOthers.map((x) => pastCard(x, `r-${r.slug}`)).join('')}</div></section>` : ''}
<section class="ag-sec">${ABOUT}</section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'SoftwareSourceCode', name: r.repo, codeRepository: r.url, programmingLanguage: r.lang || undefined, license: r.license || undefined, description: r.what, dateCreated: r.created, dateModified: r.pushed || undefined, url },
    { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url, description: desc, dateModified: UPDATED, isBasedOn: r.url, about: { '@type': 'SoftwareSourceCode', name: r.repo, codeRepository: r.url } }]
  const ogi = og({ name: `r-${r.slug}`, title: short(r), sub: r.name_ja || r.desc.slice(0, 40), chips: [`★${num(r.stars)}`, `${ymd(r.created)}公開`, r.keys.length ? '外部AIのキーが要る' : (r.local ? '手元のモデルでも動く' : 'OSS')], badge: kicker })
  await write(`r/${r.slug}.html`, shell(title, desc, url, body, ld, ogi, shareBox(`【${NAME}】${short(r)}（★${num(r.stars)}）— ${r.what}`, url, old ? 'past' : 'r')))
  urls.push(url)
  lastmod[url] = r.pushed || r.created   // 毎日 now を打たない（サイトマップの lastmod が信用されなくなる）
}

// ---------- 困りごとのまとめのページ
for (const n of liveNeeds) {
  const url = nUrl(n)
  const xs = needRepos[n.id]
  const nl = xs.filter(([r]) => r.local && !r.keys.length).length
  const nk = xs.filter(([r]) => r.keys.length).length
  const top3 = xs.slice(0, 3).map(([r]) => `${short(r)}（${r.name_ja || 'AIエージェント'}）`).join('・')
  const lead = `${n.q}なら、GitHubで話題になったOSSでは ${top3} が★の多い順です。`
    + (n.id === 'local' ? `ここに並べた${num(xs.length)}件は、いずれも README に手元のモデル（Ollama など）で動かす方法が書かれ、外部AIのキーの設定が見当たりません。`
      : `${num(xs.length)}件のうち、APIキー無しで手元のモデルでも動く作りは${num(nl)}件、外部AIのキーが要る作りは${num(nk)}件です。社外に出せないデータを扱うなら、手元で動く作りのものから試してください。`)
  const shown = xs.slice(0, 60)
  const table = `<div class="ag-tbl"><table><thead><tr><th>OSS</th><th>何をするものか</th><th>★</th><th>動かし方</th><th>ライセンス</th></tr></thead><tbody>${xs.slice(0, 10).map(([r, old]) => `<tr><td><a href="${rUrl(r)}#ref=${REF}-n-${n.id}">${h(short(r))}</a></td><td>${h(r.name_ja || '')}</td><td>${num(r.stars)}${old ? '' : `<br><small>1週間で${r.d7 != null ? sgn(r.d7) : '—'}</small>`}</td><td>${h(runs(r))}</td><td>${h(r.license && r.license !== 'NOASSERTION' ? r.license : '表示なし')}</td></tr>`).join('')}</tbody></table></div>`
  const others = liveNeeds.filter((x) => x.id !== n.id)
  const title = `${n.q}｜使えるOSS${num(xs.length)}件と選び方（手元で動くか・ライセンス）｜${NAME}`
  const desc = lead
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}｜目的から探す</p><h1>${h(n.q)}</h1><p class="lead">${h(lead)}</p>${META('GitHub（★の数・README）', `${h(n.label)} ${num(xs.length)}件`)}</div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › 目的から探す › ${h(n.label)}</p>
<section class="ag-sec"><h2>★の多い10件を比べる</h2><p class="lead2">「動かし方」は README の記述から判定したもので、動かして確かめた結果ではありません。★は、いま話題のものはきょう、これまでに話題になったものは取り直した日の数です。</p>${table}</section>
<section class="ag-sec"><h2>選ぶときに確かめること</h2><div class="ag-box warn"><ul>${n.tips.map((t) => `<li>${h(t)}</li>`).join('')}<li>ライセンスがはっきりしないもの、AGPL・GPL のものは、社内で使うだけか、改造して配るか、サービスとして公開するかで守ることが変わります。業務で使う前に確かめてください。</li><li>拡張機能やエージェントが何を外へ送るかは、<a href="${SEC_URL}#ref=${REF}-n-${n.id}">AIエージェントとセキュリティ</a>にもまとめています。</li></ul></div></section>
<section class="ag-sec"><h2>${h(n.label)}のOSS <small>${num(xs.length)}件・★の多い順${xs.length > shown.length ? `・上位${shown.length}件` : ''}</small></h2><div class="ag-grid">${shown.map(([r, old]) => (old ? pastCard(r, `n-${n.id}`) : repoCard(r, `n-${n.id}`))).join('')}</div></section>
${cta(`n-${n.id}`)}
<section class="ag-sec"><h2>ほかの目的から探す</h2><div class="ag-needs">${others.map((x) => `<a href="${nUrl(x)}#ref=${REF}-n-${n.id}">${h(x.label)}<small>${num(needRepos[x.id].length)}件</small></a>`).join('')}</div></section>
<section class="ag-sec">${ABOUT}</section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url, description: desc, dateModified: UPDATED },
    { '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: xs.length, itemListElement: xs.slice(0, 10).map(([r], i) => ({ '@type': 'ListItem', position: i + 1, url: rUrl(r), name: r.repo })) }]
  const ogi = og({ name: `n-${n.id}`, title: n.label, sub: `GitHubで話題のOSS ${num(xs.length)}件・手元で動くか・ライセンス`, chips: xs.slice(0, 3).map(([r]) => short(r)), badge: '目的から探す' })
  await write(`n/${n.id}.html`, shell(title, desc, url, body, ld, ogi, shareBox(`【${NAME}】${n.q}。GitHubで話題のOSS ${num(xs.length)}件を、手元のモデルで動くか・ライセンスつきで比べています。`, url, `n-${n.id}`)))
  urls.push(url)
  lastmod[url] = TODAY
}

// ---------- ニュースの1件1ページ（2026-12-29 ユーザー「トレンドの技術のニュースが拾われてアクセス数に貢献したし」「ニュースの1件1ページも進めて」）
// まとめは scripts/agent-news.py（gemma4）が data/agent/news.json に残す。items.json の hn（直近14日）から外れても消さないので、ページは残り続ける。
type NewsSum = { lead: string; points: string[]; reactions: string[]; meaning: string }
type News = Hn & { summary?: NewsSum; has_article?: boolean }
const newsFile = path.join(root, 'data', 'agent', 'news.json')
const newsAll = ((await fs.stat(newsFile).then(() => true, () => false)) ? Object.values(JSON.parse(await fs.readFile(newsFile, 'utf8')) as Record<string, News>) : [])
  .filter((x) => x.summary).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.points - a.points)
const NEWS_BASE = `${BASE}/news`
const newsUrl = (x: { id: string }) => `${NEWS_BASE}/${x.id}.html`
const newsIds = new Set(newsAll.map((x) => x.id))
function newsUrlOf(x: { id: string }): string { return newsIds.has(x.id) ? newsUrl(x) : '' }
const newsTitle = (x: News) => x.title_ja || x.title
for (const x of newsAll) {
  const url = newsUrl(x)
  const s = x.summary!
  const sec = SEC_HN.test(x.title)
  const others = newsAll.filter((y) => y.id !== x.id).slice(0, 8)
  const title = `${newsTitle(x)}｜Hacker Newsで話題・開発者の反応｜${NAME}`
  const desc = s.lead
  const src = `${x.url ? `<a href="${attr(x.url)}" rel="nofollow noopener">元の記事</a>・` : ''}<a href="${attr(x.hn)}" rel="nofollow noopener">Hacker News</a>（${num(x.points)}点・コメント${num(x.comments)}件）`
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}｜開発者の間の話題</p><h1>${h(newsTitle(x))}</h1><p class="lead">${h(s.lead)}</p>${META(src, `${ymd(x.date)}に Hacker News で話題`)}</div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › <a href="${NEWS_BASE}/">開発者の間の話題</a></p>
<section class="ag-sec"><h2>${x.has_article ? '記事の要点' : '分かっていること'}</h2><div class="ag-box"><ul>${s.points.map((t) => `<li>${h(t)}</li>`).join('')}</ul>${x.has_article ? '' : '<p class="note">元の記事の本文は取得できなかったため、題名と Hacker News のコメントから分かる範囲だけを書いています。</p>'}</div></section>
${s.reactions.length ? `<section class="ag-sec"><h2>開発者の反応 <small>Hacker News のコメントから</small></h2><div class="ag-box"><ul>${s.reactions.map((t) => `<li>${h(t)}</li>`).join('')}</ul><p class="note">コメントはそれぞれ投稿した人の意見で、事実と確かめたものではありません。</p></div></section>` : ''}
${s.meaning ? `<section class="ag-sec"><h2>会社でAIを使う人が確かめておくこと</h2><div class="ag-box warn"><p>${h(s.meaning)}</p>${sec ? `<p>AIエージェントと情報の扱いについては <a href="${SEC_URL}#ref=${REF}-news-${x.id}">AIエージェントとセキュリティ</a> にもまとめています。</p>` : ''}</div></section>` : ''}
<section class="ag-sec"><h2>元の情報</h2><div class="ag-box"><dl><dt>題名（原文）</dt><dd>${h(x.title)}</dd>${x.url ? `<dt>元の記事</dt><dd><a href="${attr(x.url)}" rel="nofollow noopener" target="_blank">${h(x.url.replace(/^https?:\/\//, '').slice(0, 70))}</a></dd>` : ''}<dt>Hacker News</dt><dd><a href="${attr(x.hn)}" rel="nofollow noopener" target="_blank">${num(x.points)}点・コメント${num(x.comments)}件</a></dd><dt>話題になった日</dt><dd>${ymd(x.date)}</dd></dl></div></section>
${cta(`news-${x.id}`)}
${liveNeeds.length ? `<section class="ag-sec"><h2>目的からOSSを探す</h2><div class="ag-needs">${liveNeeds.map((n) => `<a href="${nUrl(n)}#ref=${REF}-news-${x.id}">${h(n.label)}<small>${num(needRepos[n.id].length)}件</small></a>`).join('')}</div></section>` : ''}
${others.length ? `<section class="ag-sec"><h2>ほかの話題</h2><div class="ag-box ag-hn"><ul>${others.map((y) => `<li><a href="${newsUrl(y)}#ref=${REF}-news-${x.id}"><b>${h(newsTitle(y))}</b></a><br><small>${ymd(y.date)}・${num(y.points)}点</small></li>`).join('')}</ul></div></section>` : ''}
<section class="ag-sec"><p class="note">Hacker News で点数の高い記事を毎日集め、元の記事の本文と上位のコメントを AI（手元で動かしている gemma4）が日本語でまとめています。元の記事の文はそのまま載せず、要点にして出典のリンクを付けています。</p>${ABOUT}</section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: newsTitle(x), description: desc, url, datePublished: x.date, dateModified: x.date, isBasedOn: x.url || x.hn,
    author: { '@type': 'Organization', name: '株式会社エクスブリッジ' }, publisher: { '@type': 'Organization', name: NAME } }]
  const ogi = og({ name: `news-${x.id}`, title: newsTitle(x).slice(0, 38), sub: `Hacker Newsで${num(x.points)}点・コメント${num(x.comments)}件`, chips: ['要点', '開発者の反応', '会社で確かめること'], badge: '開発者の間の話題' })
  await write(`news/${x.id}.html`, shell(title, desc, url, body, ld, ogi, shareBox(`【${NAME}】${newsTitle(x)}— ${s.lead}`, url, 'news')))
  urls.push(url)
  lastmod[url] = x.date
}
if (newsAll.length) {
  const url = `${NEWS_BASE}/`
  const desc = `海外の開発者の掲示板 Hacker News で点数の高かったAIエージェント・AI開発の話題${num(newsAll.length)}件を、新しい順に並べています。それぞれ、記事の要点と、コメントで出た開発者の反応、会社でAIを使う人が確かめておくことを日本語でまとめました。`
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}</p><h1>開発者の間の話題（Hacker News）</h1><p class="lead">${h(desc)}</p>${META('Hacker News・各記事', `話題 ${num(newsAll.length)}件`)}</div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › 開発者の間の話題</p>
<section class="ag-sec"><div class="ag-box ag-hn"><ul>${newsAll.map((y) => `<li><a href="${newsUrl(y)}#ref=${REF}-news-index"><b>${h(newsTitle(y))}</b></a><br>${h(y.summary!.lead)}<br><small>${ymd(y.date)}・${num(y.points)}点・コメント${num(y.comments)}件</small></li>`).join('')}</ul></div></section>
${cta('news-index')}
<section class="ag-sec">${ABOUT}</section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: '開発者の間の話題（Hacker News）', url, description: desc, dateModified: UPDATED },
    { '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: newsAll.length, itemListElement: newsAll.slice(0, 30).map((y, i) => ({ '@type': 'ListItem', position: i + 1, url: newsUrl(y), name: newsTitle(y) })) }]
  const ogi = og({ name: 'news-index', title: '開発者の間の話題', sub: `Hacker Newsで話題のAI開発の記事 ${num(newsAll.length)}件`, chips: ['要点', '開発者の反応', '毎日更新'], badge: NAME })
  await write('news/index.html', shell(`開発者の間の話題（Hacker News）${num(newsAll.length)}件｜AIエージェント・AI開発｜${NAME}`, desc, url, body, ld, ogi, shareBox(`【${NAME}】Hacker News で話題のAI開発の記事を、要点と開発者の反応つきで毎日。`, url, 'news-index')))
  urls.push(url)
  lastmod[url] = UPDATED
}

// ---------- 困りごとのページ（2026-12-29・原稿は data/komarigoto/*.json の site: agent。部品は komarigoto-render.ts）
const kms = await loadKm(root, 'agent')
const Q_BASE = `${BASE}/q`
const qUrl = (slug: string) => `${Q_BASE}/${slug}.html`
for (const k of kms) {
  const url = qUrl(k.slug)
  const title = kmTitle(k, NAME)
  const nd = k.need ? liveNeeds.find((n) => n.id === k.need) : undefined
  const rel = nd ? `<section class="km-sec"><h2>${h(nd.label)}のOSS <small style="font-size:13px;color:var(--muted)"><a href="${nUrl(nd)}#ref=${REF}-q-${k.slug}">${num(needRepos[nd.id].length)}件の比較</a></small></h2><div class="ag-grid">${needRepos[nd.id].slice(0, 6).map(([r, old]) => (old ? pastCard(r, `q-${k.slug}`) : repoCard(r, `q-${k.slug}`))).join('')}</div></section>` : ''
  const others = `<section class="km-sec"><h2>ほかの困りごと</h2><div class="km-list">${kms.filter((x) => x.slug !== k.slug).map((x) => `<a href="${qUrl(x.slug)}#ref=${REF}-q-${k.slug}">${h(x.title)}</a>`).join('')}</div></section>`
  const crumb = `<p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › <a href="${Q_BASE}/">困りごとから探す</a></p>`
  const body = `${CSS}` + kmBody(k, { kicker: `${NAME}｜困りごとから探す`, ref: REF, crumb, related: rel, others }) + `<div class="wrap">${cta(`q-${k.slug}`)}<section class="ag-sec">${ABOUT}</section></div>`
  const ogi = og({ name: `q-${k.slug}`, title: k.title.slice(0, 30), sub: k.subtitle, chips: k.options.slice(0, 3).map((x) => x.name.slice(0, 12)), badge: '困りごとから探す' })
  await write(`q/${k.slug}.html`, shell(title, k.answer, url, body, kmLd(k, url, title, NAME), ogi, shareBox(`【${NAME}】${k.title}｜${k.subtitle}`, url, 'q')))
  urls.push(url)
  lastmod[url] = k.checked
}
if (kms.length) {
  const url = `${Q_BASE}/`
  const desc = `AIやAIエージェントについて、よく聞かれる困りごと${num(kms.length)}件に答えています。それぞれ、やり方の比べ方・始める前に確かめること・よくある質問・出典をまとめました。`
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}</p><h1>AI・AIエージェントの困りごとから探す</h1><p class="lead">${h(desc)}</p></div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › 困りごとから探す</p>
<section class="ag-sec"><div class="ag-grid">${kms.map((k) => `<a class="ag-card" href="${qUrl(k.slug)}#ref=${REF}-q-index"><b>${h(k.title)}</b><i>${h(k.subtitle)}</i><p>${h(k.answer)}</p></a>`).join('')}</div></section>
${cta('q-index')}<section class="ag-sec">${ABOUT}</section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'AI・AIエージェントの困りごとから探す', url, description: desc },
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: kms.map((k, i) => ({ '@type': 'ListItem', position: i + 1, url: qUrl(k.slug), name: k.title })) }]
  const ogi = og({ name: 'q-index', title: 'AIの困りごとから探す', sub: `よく聞かれる${num(kms.length)}件に答える`, chips: kms.slice(0, 3).map((k) => k.title.slice(0, 12)), badge: NAME })
  await write('q/index.html', shell(`AI・AIエージェントの困りごとから探す｜${NAME}`, desc, url, body, ld, ogi, shareBox(`【${NAME}】AI・AIエージェントのよくある困りごとに、やり方の比べ方と出典つきで答えています。`, url, 'q-index')))
  urls.push(url)
  lastmod[url] = UPDATED
}

// ---------- 大手の発表ごと
for (const l of launches) {
  const url = pUrl(l)
  const alts = repos.filter((r) => r.related.includes(l.slug))
  const title = `${l.name}（${l.maker}）とは｜いつも動くAIエージェント｜${NAME}`
  const desc = `${l.maker} が${ymd(l.date)}に出した ${l.name} は、${l.what.replace(/。$/, '')}。できること、会社で使うときの注意${alts.length ? `、手元で動かせるOSSの代わり（${alts.map(short).slice(0, 3).join('・')}）` : ''}をまとめました。`
  const others = launches.filter((x) => x.slug !== l.slug)
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}｜大手の新しいエージェント</p><h1>${h(l.name)}（${h(l.maker)}）</h1><p class="lead">${h(l.what)}</p></div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › 大手の新しいエージェント</p>
<section class="ag-sec"><h2>できること</h2><div class="ag-box"><dl><dt>出した会社</dt><dd>${h(l.maker)}</dd><dt>発表</dt><dd>${ymd(l.date)}</dd><dt>状態</dt><dd>${h(l.status)}</dd></dl></div><div class="ag-box"><ul>${l.points.map((p) => `<li>${h(p)}</li>`).join('')}</ul></div></section>
<section class="ag-sec"><h2>会社で使う前に確かめること</h2><div class="ag-box warn"><p>${h(l.caution)}</p></div></section>
${alts.length ? `<section class="ag-sec"><h2>手元で動かせるOSSの代わり <small>${alts.length}件</small></h2><p class="lead2">説明に ${h(l.name)} の名前が出てくるOSSです。同じような仕事を、自分のサーバーと手元のモデルで動かす選択肢になります。</p><div class="ag-grid">${alts.map((r) => repoCard(r, `p-${l.slug}`)).join('')}</div></section>` : ''}
${others.length ? `<section class="ag-sec"><h2>ほかの大手の新しいエージェント</h2><div class="ag-grid">${others.map((x) => launchCard(x, `p-${l.slug}`)).join('')}</div></section>` : ''}
${cta(`p-${l.slug}`)}
<section class="ag-sec"><p class="note">出典：${l.sources.map(([n, u]) => `<a href="${attr(u)}" rel="noopener" target="_blank">${h(n)}</a>`).join('・')}。発表と報道で確かめたことだけを書いています。料金は公式に書かれているものだけを載せます。</p>${ABOUT}</section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: title, datePublished: l.date, dateModified: TODAY, about: { '@type': 'SoftwareApplication', name: l.name, author: { '@type': 'Organization', name: l.maker } }, url, author: { '@type': 'Organization', name: '株式会社エクスブリッジ' } }]
  const ogi = og({ name: `p-${l.slug}`, title: `${l.name}とは`, sub: `${l.maker}・${ymd(l.date)}・いつも動くAIエージェント`, chips: ['できること', '会社で使う注意', alts.length ? 'OSSの代わり' : '出典つき'], badge: '大手の新しいエージェント' })
  await write(`p/${l.slug}.html`, shell(title, desc, url, body, ld, ogi, shareBox(`【${NAME}】${l.name}（${l.maker}）— ${l.what}`, url, 'p')))
  urls.push(url)
  lastmod[url] = l.date
}

// ---------- AIエージェントとセキュリティ（2026-11-07 ユーザー「作って」）
// X でセキュリティの話題に返信するとき、1本の URL で「いま開発者の間で起きていること」と「使えるOSS」を見せるためのページ。
// 拾い方は語で決める。トピックの「security」だけで拾うと、動画スキル集の「security-graded」などが混じったので、
// 英語の説明・日本語の説明の強い語と、限られたトピックだけで判定する。アカウント停止を避ける手引き（Claude-Guardian 等）は防御ではないので外す。
const SEC_EN = /vulnerab|pen-?test|penetration|\bcve\b|sandbox|backdoor|malware|attack surface|red[- ]team|prompt injection|adversarial|obfuscat|code review/i
const SEC_JA = /脆弱性|侵入テスト|ペネトレーション|サンドボックス|隔離された|攻撃面|マルウェア|バックドア/   // リバースエンジニアリングは、動画の解析・ゲームの改造・アプリの複製まで入るので語にしない（トピックの cybersecurity・ctf で拾う）
const SEC_TOPIC = new Set(['cybersecurity', 'security', 'pentest', 'penetration-testing', 'sandbox', 'red-team', 'vulnerability', 'malware-analysis', 'ctf'])
const SEC_NG = /account (ban|suspen)|avoid (ban|suspen)|guardian|アカウント停止/i
const secKind = (r: Repo): string => {
  const t = `${r.desc} ${r.what} ${r.name_ja}`
  if (/侵入テスト|ペネトレーション|脆弱性|攻撃面|pen-?test|penetration|vulnerab|\bcve\b/i.test(t)) return 'attack'
  if (/サンドボックス|隔離|sandbox|code review|コードレビュー|レビュー/i.test(t)) return 'run'
  return 'analysis'
}
const secRepos = repos.filter((r) => {
  const en = `${r.desc} ${r.topics.join(' ')}`
  if (SEC_NG.test(en) || SEC_NG.test(r.what)) return false
  return SEC_EN.test(r.desc) || SEC_JA.test(r.what) || r.topics.some((t) => SEC_TOPIC.has(t))
})
const secHn = data.hn.filter((x) => SEC_HN.test(x.title))
{
  const url = SEC_URL
  const KINDS: [string, string, string][] = [
    ['attack', 'AIで攻撃を試す・弱点を点検する', 'AIのエージェントが自分で攻撃の手順を組み立てて、自社のシステムの弱点を探すOSSです。攻撃する側も同じことをAIでやっているので、防御する側が先に使って穴をふさぐための道具です。'],
    ['run', 'エージェントを安全に動かす', 'AIのエージェントが書いたコードや実行するコマンドを、隔離した環境で動かしたり、push の前に別のAIで検査したりするOSSです。'],
    ['analysis', '解析と、解析からの防御', 'ソフトウェアの中身を調べるリバースエンジニアリングの資料と、AIによる解析を誤らせて自社のソフトを守る道具です。'],
  ]
  const hnList = secHn.map((x) => `<li><b>${newsUrlOf(x) ? `<a href="${newsUrlOf(x)}#ref=${REF}-hn">${h(x.title_ja || x.title)}</a>` : h(x.title_ja || x.title)}</b><br><small>${h(x.title)}</small><br>${x.what ? `${h(x.what)}<br>` : ''}<small>${ymd(x.date)}・${num(x.points)}点・コメント${num(x.comments)}件　<a href="${attr(x.hn)}" rel="nofollow noopener" target="_blank">Hacker News</a>${x.url ? `　<a href="${attr(x.url)}" rel="nofollow noopener" target="_blank">元の記事</a>` : ''}</small></li>`).join('')
  const desc = `AIエージェントとセキュリティの話題を毎日集めています。開発者の間で起きたこと（${secHn.slice(0, 2).map((x) => x.title_ja || x.title).join('・')}など）と、AIで弱点を点検する・エージェントを隔離して動かすOSS${secRepos.length}件。会社でAIエージェントを使う前に確かめることもまとめました。`
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}｜セキュリティ</p><h1>AIエージェントとセキュリティ</h1><p class="lead">${h(desc)}</p></div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › セキュリティ</p>
${secHn.length ? `<section class="ag-sec"><h2>開発者の間で起きたこと <small>Hacker News・直近14日</small></h2><p class="lead2">AIのコーディングエージェントや、その拡張機能をめぐって話題になった記事です。</p><div class="ag-box ag-hn"><ul>${hnList}</ul></div></section>` : ''}
${KINDS.map(([k, t, lead]) => { const xs = secRepos.filter((r) => secKind(r) === k); return xs.length ? `<section class="ag-sec"><h2>${h(t)} <small>${xs.length}件</small></h2><p class="lead2">${h(lead)}</p><div class="ag-grid">${xs.map((r) => repoCard(r, 'security')).join('')}</div></section>` : '' }).join('')}
<section class="ag-sec"><h2>会社でAIエージェントを使う前に確かめること</h2><div class="ag-box warn"><ul>
<li>拡張機能やスキルは、どこが出しているものかを確かめる。公式に見える名前でも、マーケットプレイスには別の人が出したものが並ぶ（バックドア入りの拡張機能が出回った例がある）</li>
<li>エージェントが何を外へ送るかを確かめる。指示の文章、開いたページの中身、作業の記録、メールアドレスなどを、AIのサービスや外部のサイトへ送る作りのものがある</li>
<li>エージェントに渡す権限を絞る。本番のデータベースや、社外に出せないファイルがある場所で、そのまま動かさない。隔離した環境（サンドボックス）で動かす</li>
<li>エージェントが書いたコードは、そのまま使わない。別の人か別の仕組みで確かめてから入れる</li>
<li>社外に出せない情報を扱うなら、外部のAIサービスではなく、社内のモデルで動かせるかを先に考える</li>
</ul></div></section>
${cta('security')}
<section class="ag-sec">${ABOUT}</section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: `AIエージェントとセキュリティ｜${NAME}`, url, description: desc, dateModified: TODAY },
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: secRepos.slice(0, 10).map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: rUrl(r), name: r.repo })) }]
  const ogi = og({ name: 'security', title: 'AIエージェントとセキュリティ', sub: '開発者の間で起きたことと、弱点を点検するOSS', chips: ['バックドア', '情報の送信', '侵入テスト', '隔離して動かす'], badge: '毎日更新' })
  await write('security.html', shell(`AIエージェントとセキュリティ｜バックドア・情報の送信と、AIで弱点を点検するOSS｜${NAME}`, desc, url, body, ld, ogi, shareBox(`【${NAME}】AIエージェントとセキュリティ。拡張機能のバックドアや情報の送信など開発者の間で起きたことと、AIで弱点を点検する・隔離して動かすOSSを毎日。`, url, 'security')))
  urls.push(url)
  lastmod[url] = TODAY
}

// ---------- これまでに話題になったOSS（一覧）
if (past.length) {
  const url = ARC_URL
  const desc = `${NAME}に載せたAIエージェント関連のOSSのうち、公開から45日を過ぎたもの${num(past.length)}件を★の多い順に並べています（${past.slice(0, 3).map(short).join('・')}ほか）。それぞれ、手元のモデルで動くか、外部のAIサービスのキーが要るか、ライセンスを書いています。`
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}</p><h1>これまでに話題になったAIエージェントのOSS</h1><p class="lead">${h(desc)}</p></div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › これまでに話題になったOSS</p>
<section class="ag-sec"><h2>★の多い順 <small>${num(past.length)}件・★は取り直した日の時点</small></h2><div class="ag-grid">${past.map((r) => pastCard(r, 'archive')).join('')}</div></section>
${cta('archive')}
<section class="ag-sec">${ABOUT}</section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'これまでに話題になったAIエージェントのOSS', url, description: desc },
    { '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: past.length, itemListElement: past.slice(0, 30).map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: rUrl(r), name: r.repo })) }]
  const ogi = og({ name: 'archive', title: 'これまでに話題のOSS', sub: `AIエージェント関連 ${num(past.length)}件・★の多い順`, chips: past.slice(0, 3).map(short), badge: NAME })
  await write('archive.html', shell(`これまでに話題になったAIエージェントのOSS ${num(past.length)}件｜${NAME}`, desc, url, body, ld, ogi, shareBox(`【${NAME}】これまでに話題になったAIエージェントのOSS ${num(past.length)}件（★の多い順）`, url, 'archive')))
  urls.push(url)
  lastmod[url] = TODAY
}

// ---------- トップ
{
  const url = `${BASE}/`
  const top = repos.slice(0, 30)
  const desc = `いま開発者の間で話題のAIエージェントの技術を毎日集めています。${launches.map((l) => l.name).join('・')}のような大手の新しいエージェントと、GitHubで急に★が増えているOSS（${top.slice(0, 3).map(short).join('・')}ほか）、Hacker Newsで話題の記事。それぞれ、手元のモデルで動くか、外部のAIサービスへ送る作りかを書いています。`
  const hnList = data.hn.slice(0, 20).map((x) => `<li><b>${newsUrlOf(x) ? `<a href="${newsUrlOf(x)}#ref=${REF}-hn">${h(x.title_ja || x.title)}</a>` : h(x.title_ja || x.title)}</b><br><small>${h(x.title)}</small><br>${x.what ? `${h(x.what)}<br>` : ''}<small>${ymd(x.date)}・${num(x.points)}点・コメント${num(x.comments)}件　<a href="${attr(x.hn)}" rel="nofollow noopener" target="_blank">Hacker News</a>${x.url ? `　<a href="${attr(x.url)}" rel="nofollow noopener" target="_blank">元の記事</a>` : ''}</small></li>`).join('')
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">いま話題のAIエージェントの技術・毎日更新</p><h1>${NAME}</h1><p class="lead">${h(desc)}</p>${META('GitHub（★の数・README）・各社の発表・Hacker News', `いま話題のOSS ${num(repos.length)}件・これまでに話題になったOSS ${num(past.length)}件・大手の発表 ${launches.length}件`)}</div></section>
<div class="wrap">
<section class="ag-sec"><div class="ag-box"><p><b><a href="${SEC_URL}#ref=${REF}-index">AIエージェントとセキュリティ</a></b>　拡張機能のバックドアや情報の送信など、開発者の間で起きたことと、AIで弱点を点検するOSS（${secRepos.length}件）をまとめています。</p></div></section>
${kms.length ? `<section class="ag-sec"><h2>困りごとから探す <small><a href="${Q_BASE}/#ref=${REF}-index">${num(kms.length)}件の一覧</a></small></h2><div class="ag-needs">${kms.map((k) => `<a href="${qUrl(k.slug)}#ref=${REF}-index">${h(k.title)}</a>`).join('')}</div></section>` : ''}
<section class="ag-sec"><h2>目的から探す</h2><p class="lead2">やりたいことごとに、GitHubで話題になったOSSを、手元のモデルで動くか・ライセンスつきで比べています。</p><div class="ag-needs">${liveNeeds.map((n) => `<a href="${nUrl(n)}#ref=${REF}-index">${h(n.label)}<small>${num(needRepos[n.id].length)}件</small></a>`).join('')}</div></section>
<section class="ag-sec"><h2>大手の新しいエージェント</h2><div class="ag-grid">${launches.map((l) => launchCard(l, 'index')).join('')}</div></section>
<section class="ag-sec"><h2>GitHubで急に伸びているOSS <small>${top.length}件・★の伸びの順</small></h2><p class="lead2">直近45日に公開されたAIエージェント関連のリポジトリを、1日あたりの★の増え方で並べています。</p><div class="ag-grid">${top.map((r) => repoCard(r, 'index')).join('')}</div></section>
${past.length ? `<section class="ag-sec"><h2>これまでに話題になったOSS <small><a href="${ARC_URL}#ref=${REF}-index">${num(past.length)}件の一覧</a></small></h2><p class="lead2">公開から45日を過ぎたものは、★の多い順にこちらに残しています。</p><div class="ag-grid">${past.slice(0, 12).map((r) => pastCard(r, 'index')).join('')}</div></section>` : ''}
${data.hn.length ? `<section class="ag-sec"><h2>開発者の間の話題（Hacker News） <small>直近14日${newsAll.length ? `・<a href="${NEWS_BASE}/#ref=${REF}-index">これまでの${num(newsAll.length)}件</a>` : ''}</small></h2><div class="ag-box ag-hn"><ul>${hnList}</ul></div></section>` : ''}
${cta('index')}
<section class="ag-sec">${ABOUT}</section></div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: NAME, url, description: desc, dateModified: UPDATED },
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: top.slice(0, 10).map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: rUrl(r), name: r.repo })) }]
  const ogi = og({ name: 'index', title: 'いま話題のAIエージェント', sub: '大手の新製品と、GitHubで急に伸びているOSSを毎日', chips: launches.map((l) => l.name).concat(top.slice(0, 1).map(short)), badge: '毎日更新' })
  await write('index.html', shell(`${NAME}｜Grok Bot・dots と、GitHubで話題のエージェントOSS`, desc, url, body, ld, ogi, shareBox(`【${NAME}】${launches.map((l) => l.name).join('・')}と、GitHubで急に伸びているエージェントのOSSを毎日。手元のモデルで動くか、外部へ送る作りかつき。`, url, 'top')))
  urls.unshift(url)
  lastmod[url] = TODAY
}

await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc><lastmod>${lastmod[u] || TODAY}</lastmod></url>`).join('\n')}\n</urlset>\n`)
await fs.writeFile(path.join(root, 'outputs', 'agent-ogp-specs.json'), JSON.stringify(ogSpecs, null, 1))
console.log(`agent: 大手 ${launches.length}・OSS ${repos.length}/${data.repos.length}・これまで ${past.length}・HN ${data.hn.length}・計 ${urls.length} ページ → ${outDir}`)
