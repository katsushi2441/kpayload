/**
 * exbridge.jp/vuln/ — Kurage 悪用された脆弱性トラッカー（2026-12-21・利用者「/vuln/ で脆弱性のページを作って」）。
 *
 * 何のためか: 「chrome 脆弱性」「fortigate 脆弱性」「CVE-2025-55182」のように製品名や CVE 番号で調べる人に、
 * 実際の攻撃で悪用が確認された脆弱性（米国 CISA の KEV カタログ）を、CVE 1件1ページ・製品ごと・ベンダーごとに日本語で出す。
 * 守る側の情報だけを書く（悪用の手順・攻撃コード・PoC へのリンクは載せない。リンクは KEV の notes にあるベンダーの公表だけ）。
 * ベンダーをけなさない（件数はそのベンダーの製品が多く使われていることの裏返しでもある、と書く）。
 *
 * データ: data/vuln/items.json（scripts/vuln-fetch.py が毎日作る。KEV は CC0・NVD は米国政府の著作物）
 * 出力:   /home/kojima/work/exbridge_jp/vuln/{index.html, cve/<CVE>.html, p/<ベンダー--製品>.html, v/<ベンダー>.html, sitemap.xml}
 * 画像:   outputs/vuln-ogp-specs.json → scripts/make_vuln_ogp.py（一覧とベンダーごと。製品・CVE はベンダーの画像を使う）
 * 配置:   bash scripts/deploy.sh vuln
 *   npx tsx scripts/build-vuln.ts
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SITE } from './site'
import { TODAY, h, attr, shell as baseShell } from './page-shell'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = '/home/kojima/work/exbridge_jp/vuln'
const BASE = `${SITE}/vuln`
const REF = 'vuln'
const NAME = 'Kurage 悪用された脆弱性トラッカー'

type Cvss = { ver: string; score: number; sev: string; vector: string; src: string } | null
type Item = { cve: string; vendor: string; product: string; name: string; added: string; due: string; ransom: boolean; desc: string; desc_ja: string; action: string; action_ja: string; links: string[]; cwes: string[]; cvss: Cvss; published: string }
const data = JSON.parse(await fs.readFile(path.join(root, 'data', 'vuln', 'items.json'), 'utf8')) as { catalog_version: string; kev_released: string; fetched: string; nvd_count: number; items: Item[] }
const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x'

// ---------- 製品名・ベンダー名のゆれをそろえる（2026-12-21）
// KEV は同じ製品を「Core」「WordPress Core」のように書き分けるので、そのままだと同じ製品のページが2つできる。
// ここで1つにまとめ、まとめられた側の URL（公開・サイトマップ・IndexNow 済み）は消さずに「<正のページ>にまとめました」の
// 軽いページにして canonical を正へ向ける（301 は使わない決まり）。毎日の取り込みでも同じになるよう、表はビルドの中に置く。
// 1) ベンダー名の言い換え
const VENDOR_ALIAS: Record<string, string> = { 'QNAP Systems': 'QNAP' }
// 2) 製品名の言い換え（キーは「ベンダー|製品」を小文字で。値はそろえた製品名）。自動の規則（下の 3）で決まらないものだけ書く
const PRODUCT_ALIAS: Record<string, string> = {
  'aviatrix|aviatrix controller': 'Controllers',
  'sonicwall|sma1000 appliance': 'SMA1000 Appliances',
  'sonicwall|sma 100 appliances': 'SMA100 Appliances',
  'sonicwall|sma100': 'SMA100 Appliances',
  'sonicwall|sslvpn sma100': 'SMA100 Appliances',
}
// 3) 自動: 製品名の頭のベンダー名を取る・ハイフン/空白・末尾の s を無視して同じになるものは1つにまとめる。
//    正は「ベンダー名の付かない書き方」→ 短い方 → 文字順（件数で決めると日によって入れ替わるので使わない）
const rawItems = data.items.filter((x) => /^CVE-\d{4}-\d+$/.test(x.cve))
const merged = { prod: new Map<string, string>(), vend: new Map<string, string>() } // まとめられた側の slug → 正の slug
{
  const stripV = (v: string, p: string) => (p.toLowerCase().startsWith(v.toLowerCase() + ' ') ? p.slice(v.length + 1) : p)
  for (const x of rawItems) {
    const ov = x.vendor
    const op = x.product
    x.vendor = VENDOR_ALIAS[ov] || ov
    x.product = PRODUCT_ALIAS[`${ov}|${op}`.toLowerCase()] || PRODUCT_ALIAS[`${x.vendor}|${op}`.toLowerCase()] || op
    if (slug(ov) !== slug(x.vendor)) merged.vend.set(slug(ov), slug(x.vendor))
    ;(x as Item & { _raw: string; _rawName: string })._raw = `${slug(ov)}--${slug(op)}`
    ;(x as Item & { _rawProduct: string; _rawVendor: string })._rawProduct = op
    ;(x as Item & { _rawVendor: string })._rawVendor = ov
  }
  const norm = (x: Item) => `${slug(x.vendor)}|${slug(stripV(x.vendor, x.product)).replace(/-/g, '').replace(/s$/, '')}`
  const groups = new Map<string, Map<string, string>>() // norm → (製品の slug → 製品名)
  for (const x of rawItems) {
    const g = groups.get(norm(x)) || new Map<string, string>()
    g.set(slug(x.product), x.product)
    groups.set(norm(x), g)
  }
  const pick = new Map<string, string>() // norm → 正の製品名
  for (const [k, g] of groups) {
    const cands = [...g.entries()].sort(([sa, a], [sb, b]) => {
      const v = k.split('|')[0]
      const pa = sa.startsWith(v + '-') ? 1 : 0
      const pb = sb.startsWith(v + '-') ? 1 : 0
      return pa - pb || sa.length - sb.length || sa.localeCompare(sb)
    })
    pick.set(k, cands[0][1])
    if (g.size > 1) console.log(`vuln: 製品名をまとめる ${k} ← ${[...g.keys()].join(' / ')} → ${slug(cands[0][1])}`)
  }
  for (const x of rawItems) x.product = pick.get(norm(x))!
}
const items = rawItems.sort((a, b) => (b.added + b.cve).localeCompare(a.added + a.cve))

// ---------- 共通の部品
const vSlug = (x: { vendor: string }) => slug(x.vendor)
const pSlug = (x: { vendor: string; product: string }) => `${slug(x.vendor)}--${slug(x.product)}`
const cUrl = (x: Item) => `${BASE}/cve/${x.cve}.html`
const pUrl = (x: { vendor: string; product: string }) => `${BASE}/p/${pSlug(x)}.html`
const vUrl = (x: { vendor: string }) => `${BASE}/v/${vSlug(x)}.html`
const ymd = (s: string) => (s || '').replace(/^(\d{4})-(\d{2})-(\d{2}).*/, '$1年$2月$3日').replace(/年0/, '年').replace(/月0/, '月')
const num = (n: number) => n.toLocaleString('en-US')
const prodName = (x: { vendor: string; product: string }) => (x.product.toLowerCase().startsWith(x.vendor.toLowerCase()) ? x.product : `${x.vendor} ${x.product}`)

// 脆弱性の名前（英語）の末尾から、種類を日本語にする。当たらなければ「脆弱性」
const TYPES: [RegExp, string][] = [
  [/remote code execution/i, 'リモートでコードを実行される脆弱性'], [/privilege escalation|elevation of privilege/i, '権限昇格の脆弱性'],
  [/use[- ]after[- ]free/i, '解放後使用（Use-After-Free）の脆弱性'], [/os command injection/i, 'OSコマンドインジェクションの脆弱性'],
  [/command injection/i, 'コマンドインジェクションの脆弱性'], [/code injection/i, 'コードインジェクションの脆弱性'],
  [/sql injection/i, 'SQLインジェクションの脆弱性'], [/authentication bypass|bypass authentication/i, '認証回避の脆弱性'],
  [/missing authentication/i, '認証の欠如の脆弱性'], [/improper authentication/i, '認証の不備の脆弱性'],
  [/(path|directory) traversal/i, 'パストラバーサルの脆弱性'], [/deserialization/i, '信頼できないデータのデシリアライズの脆弱性'],
  [/cross[- ]site scripting|\bxss\b/i, 'クロスサイトスクリプティングの脆弱性'], [/cross[- ]site request forgery|\bcsrf\b/i, 'クロスサイトリクエストフォージェリの脆弱性'],
  [/server[- ]side request forgery|\bssrf\b/i, 'サーバーサイドリクエストフォージェリ（SSRF）の脆弱性'], [/type confusion/i, '型の取り違え（Type Confusion）の脆弱性'],
  [/heap[- ]based buffer overflow|heap overflow/i, 'ヒープバッファオーバーフローの脆弱性'], [/stack[- ]based buffer overflow/i, 'スタックバッファオーバーフローの脆弱性'],
  [/buffer overflow/i, 'バッファオーバーフローの脆弱性'], [/out[- ]of[- ]bounds? (memory )?write/i, '範囲外書き込みの脆弱性'], [/out[- ]of[- ]bounds? (memory )?read/i, '範囲外読み取りの脆弱性'],
  [/integer overflow/i, '整数オーバーフローの脆弱性'], [/memory corruption/i, 'メモリ破損の脆弱性'], [/race condition/i, '競合状態の脆弱性'],
  [/security feature bypass/i, 'セキュリティ機能のバイパスの脆弱性'], [/information disclosure|information exposure/i, '情報漏えいの脆弱性'],
  [/arbitrary file (upload|write)|unrestricted (file )?upload/i, '任意のファイルを書き込まれる脆弱性'], [/arbitrary file read/i, '任意のファイルを読み取られる脆弱性'],
  [/hard[- ]?coded (credential|password|cryptographic)|static credential/i, 'ハードコードされた認証情報の脆弱性'], [/incorrect authorization|improper authorization|missing authorization|improper access control/i, 'アクセス制御の不備の脆弱性'],
  [/denial[- ]of[- ]service/i, 'サービス妨害（DoS）の脆弱性'], [/spoofing/i, 'なりすましの脆弱性'], [/xml external entity|\bxxe\b/i, 'XML外部実体参照（XXE）の脆弱性'],
  [/open redirect/i, 'オープンリダイレクトの脆弱性'], [/improper input validation/i, '入力の検証不備の脆弱性'], [/sandbox (escape|bypass)/i, 'サンドボックスを抜けられる脆弱性'],
  // 2026-12-21 追加: 当たらずに「脆弱性」とだけ出ていた KEV の名前（362件）の語を多い順に足した。上の行が先に当たる
  [/privilege .*escalation/i, '権限昇格の脆弱性'],
  [/improper privilege management|privileged apis|privilege defined with unsafe|improper ownership management/i, '権限管理の不備の脆弱性'],
  [/remote command execution/i, 'リモートでコマンドを実行される脆弱性'], [/code execution/i, 'コードを実行される脆弱性'], [/command execution/i, 'コマンドを実行される脆弱性'],
  [/embedded malicious code/i, '悪意のあるコードが埋め込まれていた脆弱性'],
  [/protection mechanism failure|security (control )?bypass|aslr bypass|mark of the web .*bypass|mark of the web bypass/i, 'セキュリティ機能のバイパスの脆弱性'],
  [/template injection|template engine/i, 'テンプレートインジェクションの脆弱性'],
  [/eval injection|dynamically evaluated code|ognl.*injection|expression language injection|dynamically-managed code/i, 'コードインジェクションの脆弱性'],
  [/argument injection|argument delimiters|shell injection/i, 'コマンドインジェクションの脆弱性'],
  [/xml injection/i, 'XMLインジェクションの脆弱性'], [/data query logic/i, 'データの問い合わせへのインジェクションの脆弱性'], [/injection/i, 'インジェクションの脆弱性'],
  [/file inclusion/i, 'ファイルインクルージョンの脆弱性'],
  [/file (type )?upload|upload of file|configuration upload/i, '任意のファイルを書き込まれる脆弱性'],
  [/arbitrary file deletion/i, '任意のファイルを削除される脆弱性'],
  [/file download|file read|file disclosure|file access/i, '任意のファイルを読み取られる脆弱性'],
  [/files or directories accessible/i, 'ファイルやフォルダを外から読める脆弱性'],
  [/arbitrary read and write/i, '任意の読み書きができる脆弱性'], [/arbitrary write/i, '任意の書き込みができる脆弱性'],
  [/path transversal|path equivalence|limitation of a pathname|external control of file name or path/i, 'パストラバーサルの脆弱性'],
  [/access control|authorization bypass|unauthorized access|forced browsing|alternate (channel|path)|direct object reference/i, 'アクセス制御の不備の脆弱性'],
  [/certificate validation/i, '証明書の検証不備の脆弱性'], [/cryptographic signature/i, '署名の検証不備の脆弱性'],
  [/input validation|data validation|improper validation|invalid input|disallowed inputs|specified type of input/i, '入力の検証不備の脆弱性'],
  [/default password/i, '初期パスワードの脆弱性'], [/default (file )?permissions|permission assignment/i, '権限設定の不備の脆弱性'],
  [/insecure default|default configuration/i, '危険な初期設定の脆弱性'],
  [/null pointer/i, 'NULLポインタ参照の脆弱性'], [/pointer|double dereference/i, 'ポインタの扱いの不備の脆弱性'],
  [/double free/i, '二重解放（Double Free）の脆弱性'],
  [/bounds of a memory buffer|out[- ]of[- ]bounds?|boundary check|length parameter inconsistency/i, '範囲外アクセスの脆弱性'],
  [/memory overflow/i, 'バッファオーバーフローの脆弱性'], [/buffer corruption|object record corruption|null byte overwrite|malformed eps/i, 'メモリ破損の脆弱性'],
  [/uninitialized|memory initialization|missing initialization/i, '初期化していない値を使う脆弱性'],
  [/integer underflow/i, '整数アンダーフローの脆弱性'],
  [/memory exhaustion|memory leak|resource consumption|rapid reset/i, 'サービス妨害（DoS）の脆弱性'],
  [/resource management errors|resource shutdown/i, 'リソース管理の不備の脆弱性'],
  [/information leakage|exposure of (sensitive|core dump)|sensitive information|heap inspection/i, '情報漏えいの脆弱性'],
  [/cleartext storage|recoverable format|missing encryption|protected credentials/i, '機密情報の保護不備の脆弱性'],
  [/cryptographic weakness|encryption strength|weak pseudo-random|predictable numbers/i, '暗号の強度不足の脆弱性'],
  [/weak authentication|single-factor authentication|bypass remote login/i, '認証の不備の脆弱性'],
  [/integrity check/i, '完全性を確かめずにコードを取り込む脆弱性'], [/data authenticity|origin validation|verification of source/i, '送信元・データの検証不備の脆弱性'],
  [/format string/i, '書式文字列（Format String）の脆弱性'], [/smuggling/i, 'HTTPリクエストスマグリングの脆弱性'], [/prototype pollution/i, 'プロトタイプ汚染の脆弱性'],
  [/search path|dll hijacking|side loading|library loading/i, 'DLLの読み込み（検索パス）の脆弱性'],
  [/link following|symbolic link|link resolution/i, 'シンボリックリンクの扱いの不備の脆弱性'],
  [/session fixation/i, 'セッション固定の脆弱性'], [/unsafe reflection/i, '安全でないリフレクションの脆弱性'],
  [/escaping of output|encoded uri schemes/i, '出力のエスケープ不備の脆弱性'], [/improper neutralization/i, '特殊文字の無害化不備の脆弱性'],
  [/external control of|external variable modification|externally controlled reference|property binder/i, '外から内部の値を書き換えられる脆弱性'],
  [/functionality from untrusted control sphere/i, '信頼できない機能を取り込む脆弱性'],
  [/improper locking/i, '排他制御の不備の脆弱性'], [/resource transfer between spheres/i, 'リソースの受け渡しの不備の脆弱性'],
  [/exceptional conditions|exception handler|unchecked return value|unexpected status code|error condition without action|not failing securely/i, 'エラー処理の不備の脆弱性'],
  [/inappropriate implementation|incorrect implementation/i, '実装の不備の脆弱性'], [/improper isolation|compartmentalization|content validation escape/i, '分離の不備の脆弱性'],
  [/hidden functionality/i, '隠し機能の脆弱性'], [/http tunneling/i, 'HTTPトンネリングの脆弱性'], [/insufficient logging/i, 'ログの記録不足の脆弱性'],
  [/key past its expiration/i, '期限切れの鍵を使う脆弱性'], [/missing user interaction/i, '確認なしに危険な処理をする脆弱性'], [/security decision/i, 'セキュリティの判断を信頼できない入力に頼る脆弱性'],
  [/unspecified/i, '種類が公表されていない脆弱性'],
]
const typeJa = (x: Item) => (TYPES.find(([re]) => re.test(x.name)) || [null, '脆弱性'])[1]
const SEV: Record<string, string> = { CRITICAL: '緊急', HIGH: '重要', MEDIUM: '警告', LOW: '注意' }
const sevJa = (c: Cvss) => (c ? `CVSS ${c.score.toFixed(1)}（${SEV[c.sev.toUpperCase()] || c.sev}）` : 'CVSS の値なし')
const sevCls = (c: Cvss) => (c ? ({ CRITICAL: 'crit', HIGH: 'high', MEDIUM: 'med', LOW: 'low' } as Record<string, string>)[c.sev.toUpperCase()] || '' : '')

// 製品・ベンダーでまとめる
const byProd = new Map<string, Item[]>()
const byVend = new Map<string, Item[]>()
for (const x of items) {
  byProd.set(pSlug(x), [...(byProd.get(pSlug(x)) || []), x])
  byVend.set(vSlug(x), [...(byVend.get(vSlug(x)) || []), x])
  const raw = (x as Item & { _raw: string })._raw
  if (raw !== pSlug(x)) merged.prod.set(raw, pSlug(x))
}
for (const k of [...merged.prod.keys()]) if (byProd.has(k)) merged.prod.delete(k)
for (const k of [...merged.vend.keys()]) if (byVend.has(k)) merged.vend.delete(k)
// Google Chromium は部品ごとに製品ページが分かれる（KEV どおり）ので、部品同士をつなぐ
const isChromium = (x: { vendor: string; product: string }) => x.vendor === 'Google' && /^chrom(e|ium)\b/i.test(x.product)
const yearCounts = (list: Item[]) => {
  const c: Record<string, number> = {}
  for (const x of list) c[x.added.slice(0, 4)] = (c[x.added.slice(0, 4)] || 0) + 1
  return Object.entries(c).sort((a, b) => a[0].localeCompare(b[0]))
}
const yearBars = (list: Item[]) => {
  const yc = yearCounts(list)
  const max = Math.max(...yc.map(([, n]) => n), 1)
  return `<div class="vu-years">${yc.map(([y, n]) => `<div><span>${y}年</span><i style="width:${Math.max(4, Math.round((n / max) * 100))}%"></i><b>${n}件</b></div>`).join('')}</div>`
}

type OgSpec = { name: string; title: string; sub: string; chips: string[]; badge: string }
const ogSpecs: OgSpec[] = []
function og(spec: OgSpec): string {
  ogSpecs.push(spec)
  const v = crypto.createHash('sha1').update(JSON.stringify(spec)).digest('hex').slice(0, 8)
  return `${SITE}/images/vuln/${spec.name}.png?v=${v}`
}
const vendOg = new Map<string, string>()

const FOOT = `<a href="${SITE}/profile.html">会社概要</a>　<a href="${BASE}/">${NAME}</a>　<a href="${SITE}/agent/security.html#ref=${REF}-foot">AIエージェントとセキュリティ</a>　<a href="https://kappstore.exbridge.jp/#ref=${REF}-foot">Kurage App Store</a>　<a href="${SITE}/contact.php">お問い合わせ</a>`
const shell = (t: string, d: string, u: string, b: string, l: unknown[], ogImage: string) => baseShell(t, d, u, b, l, { refPrefix: REF, base: BASE, footerLinks: FOOT, ogImage, companyPr: true })

const CSS = `<style>
.hero .kicker::before{content:"";display:inline-block;width:26px;height:30px;margin-right:7px;vertical-align:-9px;background:url(https://kurage.exbridge.jp/images/kurage-mascot-cutout-300.webp) center/contain no-repeat}
.vu-sec{padding:24px 0 6px}.vu-sec>h2{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.vu-sec>h2 small{font-size:13px;color:var(--muted);font-weight:700}
.vu-lead{margin:0 0 12px;color:var(--muted);font-size:14.5px;line-height:1.8}
.vu-box{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:0 0 12px}
.vu-box dl{display:grid;grid-template-columns:9em minmax(0,1fr);gap:8px 12px;margin:0;font-size:14.5px}.vu-box dt{font-weight:800;color:var(--muted)}.vu-box dd{margin:0;overflow-wrap:anywhere}
.vu-box p{margin:6px 0;font-size:14.5px;line-height:1.85}.vu-box ul{margin:0;padding-left:1.2em}.vu-box li{font-size:14.5px;line-height:1.8;margin:4px 0;overflow-wrap:anywhere}
.vu-box .en{color:#5b6b70;font-size:13.5px;border-top:1px dotted var(--line);padding-top:8px;margin-top:8px}
.vu-box.warn{border-left:5px solid #c2410c}.vu-box.ok{border-left:5px solid #0a9a8f}
.vu-list{list-style:none;margin:0;padding:0}.vu-list li{border-top:1px solid var(--line);padding:10px 2px;font-size:14.5px;line-height:1.7}.vu-list li:first-child{border-top:0}
.vu-list a{font-weight:800;overflow-wrap:anywhere}.vu-list small{display:block;color:var(--muted)}
.vu-tag{display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:1px 9px;margin:0 6px 0 0;background:#eef2f5;color:#33414d}
.vu-tag.crit{background:#fde8e8;color:#a11}.vu-tag.high{background:#fff0e0;color:#9a4b00}.vu-tag.med{background:#fff8d6;color:#7a5d00}.vu-tag.low{background:#e6f4f6;color:#00687b}.vu-tag.rw{background:#12202f;color:#fff}
.vu-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px}
.vu-card{display:block;background:#fff;border:1px solid var(--line);border-left:5px solid #c2410c;border-radius:12px;padding:12px 14px;text-decoration:none;color:var(--ink);min-width:0}
.vu-card b{display:block;font-size:15.5px;overflow-wrap:anywhere}.vu-card span{font-size:13px;color:var(--muted)}
.vu-years div{display:grid;grid-template-columns:4.5em minmax(0,1fr) 4em;align-items:center;gap:8px;font-size:13.5px;margin:3px 0}.vu-years i{display:block;height:12px;background:#c2410c;border-radius:6px}.vu-years b{text-align:right}
.vu-cta{background:#12202f;color:#e8f1f2;border-radius:14px;padding:18px 20px;font-size:14.5px;line-height:1.85}.vu-cta a{color:#7fe0d4;font-weight:800}.vu-cta ul{margin:6px 0 0;padding-left:1.2em}
.vu-src{font-size:12.5px;color:var(--muted);line-height:1.8}
.hero .vu-meta{margin:10px 0 0;font-size:12.5px;line-height:1.8;opacity:.9;overflow-wrap:anywhere}.hero .vu-meta a{color:inherit}
@media(max-width:520px){.vu-box dl{grid-template-columns:1fr}.vu-box dd{margin:0 0 6px}}
</style>`

const SRC = `<section class="vu-sec"><p class="vu-src">出典: 米国 CISA「Known Exploited Vulnerabilities Catalog」（版 ${h(data.catalog_version)}・CC0 1.0）、米国 NIST「National Vulnerability Database（NVD）」の CVSS。取り込んだ日: ${ymd(data.fetched)}。日本語の説明は当社が機械で訳したもので、元の英語を併記しています。食い違うときは元の英語とベンダーの公表が正です。This product uses data from the NVD API but is not endorsed or certified by the NVD. CISA および DHS はこのページを推奨・承認していません。悪用の手順・攻撃コードは載せていません。</p></section>`
const DUE_NOTE = '対応の期限は、米国の連邦政府機関に CISA が求めている期限です（BOD 22-01）。日本の会社に法的な義務はありませんが、実際に攻撃に使われているものなので、同じくらいの早さで直す目安になります。'

// ---------- AI の検索に出典として引かれる形（2026-12-21）。冒頭に答えの1〜2文、見出しの下に出典・最終更新日・件数、構造化データに出典と更新日。全ページ共通
const KEV_URL = 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog'
const nvdUrl = (cve: string) => `https://nvd.nist.gov/vuln/detail/${cve}`
const META = (extra: string, nvd = 'https://nvd.nist.gov/') => `<p class="vu-meta">出典: <a href="${KEV_URL}" rel="noopener">CISA KEV</a>（版 ${h(data.catalog_version)}）・<a href="${attr(nvd)}" rel="noopener">NVD</a>／最終更新日: <time datetime="${h(data.fetched)}">${ymd(data.fetched)}</time>／${extra}</p>`
const LD_SRC = (cve?: string) => [{ '@type': 'Dataset', name: 'Known Exploited Vulnerabilities Catalog', creator: { '@type': 'GovernmentOrganization', name: 'Cybersecurity and Infrastructure Security Agency (CISA)' }, url: KEV_URL, version: data.catalog_version, license: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  { '@type': 'Dataset', name: 'National Vulnerability Database', creator: { '@type': 'GovernmentOrganization', name: 'National Institute of Standards and Technology (NIST)' }, url: cve ? nvdUrl(cve) : 'https://nvd.nist.gov/' }]
const DATASET_REF = { '@type': 'Dataset', '@id': `${BASE}/#dataset`, name: '悪用が確認された脆弱性（CISA KEV）の日本語の一覧', url: `${BASE}/` }
/** CVE のページの冒頭の答え（データだけから組む）。 */
const cveLead = (x: Item) => `${x.cve} は ${prodName(x)} の${typeJa(x)}です。米国 CISA が${ymd(x.added)}に「実際の攻撃で悪用が確認された脆弱性（KEV）」に登録しました。`
  + `${x.cvss ? `深刻度は CVSS ${x.cvss.score.toFixed(1)}（${SEV[x.cvss.sev.toUpperCase()] || x.cvss.sev}・${x.cvss.src === 'NVD' ? 'NVD' : '報告元'}の評価）。` : ''}${x.ransom ? 'ランサムウェアでの利用も確認されています。' : ''}米国の連邦政府機関に求められている対応の期限は${ymd(x.due)}です。`

const cta = (ref: string) => `<section class="vu-sec"><div class="vu-cta"><b>自社のサイトやサーバーに、古い部品が残っていないか</b>
<ul><li><a href="https://kappstore.exbridge.jp/app.php?id=a96e95e176b48800#ref=${REF}-${ref}">Kurage Security Check</a>（URL を入れるだけで、ホームページの外から見える守り・古い PHP や WordPress・既知の脆弱性がある部品を重い順に出す。<a href="https://proto.exbridge.jp/kseccheck/#ref=${REF}-${ref}">デモ</a>・<a href="https://github.com/katsushi2441/kseccheck">GitHub</a>）</li>
<li><a href="https://kappstore.exbridge.jp/app.php?id=9dd7d5be638f9cb8#ref=${REF}-${ref}">Kurage Security Watch</a>（レンタルサーバーのサイトが書き換えられていないかを毎時見張り、見つけたらメールで知らせる。<a href="https://proto.exbridge.jp/ksecwatch/#ref=${REF}-${ref}">デモ</a>・<a href="https://github.com/katsushi2441/ksecwatch">GitHub</a>）</li>
<li>本『<a href="https://www.exdirect.net/mind/joho-roei-security#ref=${REF}-${ref}">GMOと国民民主党の情報漏えいから学ぶ情報セキュリティ</a>』（実際の漏えいの経緯から、中小企業が先に確かめておくこと）</li></ul>
相談は <a href="${SITE}/contact.php">お問い合わせ</a> から。名古屋のシステム開発会社・株式会社エクスブリッジが運営しています。</div></section>`

const row = (x: Item, ref: string, showProd = true) => `<li><a href="${cUrl(x)}#ref=${REF}-${ref}">${h(x.cve)}</a>　${showProd ? `${h(prodName(x))} の` : ''}${h(typeJa(x))}<small><span class="vu-tag ${sevCls(x.cvss)}">${h(sevJa(x.cvss))}</span>${x.ransom ? '<span class="vu-tag rw">ランサムウェアで利用</span>' : ''}KEV 登録 ${ymd(x.added)}</small></li>`

async function write(rel: string, html: string) {
  const f = path.join(outDir, rel)
  await fs.mkdir(path.dirname(f), { recursive: true })
  await fs.writeFile(f, html)
}
const urls: string[] = []
const lastmod: Record<string, string> = {}

// ---------- ベンダーの画像（先に決める）
for (const [vs, list] of byVend) {
  const v = list[0].vendor
  vendOg.set(vs, og({ name: `v-${vs}`, title: v, sub: `悪用が確認された脆弱性 ${list.length}件`, chips: [`最新 ${ymd(list[0].added)}`, `製品 ${new Set(list.map(pSlug)).size}`, list.some((x) => x.ransom) ? 'ランサムウェアで利用あり' : ''], badge: 'CISA KEV' }))
}

// ---------- CVE ごと
for (const x of items) {
  const url = cUrl(x)
  const pn = prodName(x)
  const same = (byProd.get(pSlug(x)) || []).filter((y) => y.cve !== x.cve)
  const title = `${x.cve}｜${pn}の${typeJa(x)}（悪用を確認・CISA KEV）`
  const desc = `${x.cve} は ${pn} の${typeJa(x)}です。米国 CISA が${ymd(x.added)}に「実際に悪用が確認された脆弱性」に登録しました。${x.cvss ? `深刻度は ${sevJa(x.cvss)}。` : ''}${x.ransom ? 'ランサムウェアでの利用も確認されています。' : ''}対処はベンダーの公表に従ってください。`
  const checks: string[] = []
  if (/end-of-life|discontinue/i.test(x.action)) checks.push('サポートが終わった製品、または直し方が出ていない場合は、使うのをやめるか、ネットワークから切り離すことが求められています。社内に残っていないかを先に洗い出してください。')
  checks.push(`社内やお客様向けの環境で ${h(pn)} を使っているかを確かめ、使っていればベンダーの公表に書かれた版に上げるか、回避策を入れてください。`)
  if (x.ransom) checks.push('ランサムウェアの攻撃で使われたことが確認されています。直すのと合わせて、バックアップが別の場所に取れているか、戻せるかを確かめてください。')
  if (x.cvss && /AV:N/.test(x.cvss.vector)) checks.push('ネットワーク越しに狙える種類です（CVSS の攻撃元区分がネットワーク）。インターネットに出している機器・サービスから優先して確かめてください。')
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}｜悪用が確認された脆弱性</p><h1>${h(x.cve)}</h1><p class="lead">${h(cveLead(x))}</p>${META(`KEV 全${num(items.length)}件`, nvdUrl(x.cve))}</div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › <a href="${vUrl(x)}">${h(x.vendor)}</a> › <a href="${pUrl(x)}">${h(pn)}</a> › ${h(x.cve)}</p>
<section class="vu-sec"><h2>要点</h2><div class="vu-box"><dl>
<dt>CVE</dt><dd>${h(x.cve)}</dd><dt>製品</dt><dd><a href="${pUrl(x)}">${h(pn)}</a>（<a href="${vUrl(x)}">${h(x.vendor)}</a>）</dd>
<dt>脆弱性の名前</dt><dd>${h(x.name)}</dd>
<dt>深刻度</dt><dd><span class="vu-tag ${sevCls(x.cvss)}">${h(sevJa(x.cvss))}</span>${x.cvss ? `<br><small>CVSS ${h(x.cvss.ver)}・${h(x.cvss.vector)}・${x.cvss.src === 'NVD' ? 'NVD が評価' : '報告元（CNA）が評価'}</small>` : ''}</dd>
${x.cwes.length ? `<dt>弱点の種類</dt><dd>${x.cwes.map((c) => h(c)).join('・')}</dd>` : ''}
<dt>KEV への登録日</dt><dd>${ymd(x.added)}</dd><dt>対応の期限</dt><dd>${ymd(x.due)}<br><small>${DUE_NOTE}</small></dd>
<dt>ランサムウェア</dt><dd>${x.ransom ? '<span class="vu-tag rw">利用が確認されている</span>' : '確認されていない（不明）'}</dd>
${x.published ? `<dt>CVE の公開日</dt><dd>${ymd(x.published)}（NVD）</dd>` : ''}
</dl></div></section>
<section class="vu-sec"><h2>どんな脆弱性か</h2><div class="vu-box">${x.desc_ja ? `<p>${h(x.desc_ja)}</p><p class="en" lang="en">${h(x.desc)}</p>` : `<p lang="en">${h(x.desc)}</p>`}</div></section>
<section class="vu-sec"><h2>求められている対処</h2><div class="vu-box ok">${x.action_ja ? `<p>${h(x.action_ja)}</p><p class="en" lang="en">${h(x.action)}</p>` : `<p lang="en">${h(x.action)}</p>`}<p>具体的な直し方（上げる版・回避策）は、ベンダーの公表に従ってください。</p></div></section>
${x.links.length ? `<section class="vu-sec"><h2>ベンダーの公表</h2><div class="vu-box"><ul>${x.links.map((u) => `<li><a href="${attr(u)}" rel="nofollow noopener" target="_blank">${h(u)}</a></li>`).join('')}</ul><p class="vu-src">CISA のカタログに載っているリンクです。</p></div></section>` : ''}
<section class="vu-sec"><h2>会社で確かめること</h2><div class="vu-box warn"><ul>${checks.map((c) => `<li>${c}</li>`).join('')}</ul></div></section>
${same.length ? `<section class="vu-sec"><h2>${h(pn)} のほかの悪用された脆弱性 <small><a href="${pUrl(x)}">${same.length + 1}件の一覧</a></small></h2><div class="vu-box"><ul class="vu-list">${same.slice(0, 10).map((y) => row(y, `cve-${x.cve}`, false)).join('')}</ul></div></section>` : ''}
${cta(`cve-${x.cve}`)}
${SRC}</div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, url, description: desc, datePublished: x.added, dateModified: data.fetched, about: { '@type': 'SoftwareApplication', name: pn, manufacturer: x.vendor }, isBasedOn: LD_SRC(x.cve), isPartOf: DATASET_REF },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: NAME, item: `${BASE}/` }, { '@type': 'ListItem', position: 2, name: x.vendor, item: vUrl(x) }, { '@type': 'ListItem', position: 3, name: pn, item: pUrl(x) }, { '@type': 'ListItem', position: 4, name: x.cve, item: url }] }]
  await write(`cve/${x.cve}.html`, shell(title, desc, url, body, ld, vendOg.get(vSlug(x))!))
  urls.push(url)
  lastmod[url] = x.added
}

// ---------- 製品ごと
for (const [ps, list] of byProd) {
  const x0 = list[0]
  const url = pUrl(x0)
  const pn = prodName(x0)
  const rw = list.filter((x) => x.ransom).length
  const crit = list.filter((x) => x.cvss?.sev?.toUpperCase() === 'CRITICAL').length
  const title = `${pn} の脆弱性 ${list.length}件｜悪用が確認されたもの（CISA KEV）`
  const desc = `${pn} で、実際の攻撃に悪用が確認された脆弱性（米国 CISA の KEV）は${list.length}件。最新は${ymd(x0.added)}登録の ${x0.cve}（${typeJa(x0)}）。${rw ? `ランサムウェアでの利用が確認されたもの${rw}件。` : ''}CVE ごとの深刻度・対応の期限・対処を日本語で並べています。`
  const others = [...(byVend.get(vSlug(x0)) || [])].filter((y) => pSlug(y) !== ps)
  const chromeParts = isChromium(x0) ? [...new Map(others.filter(isChromium).map((y) => [pSlug(y), y])).values()].sort((a, b) => byProd.get(pSlug(b))!.length - byProd.get(pSlug(a))!.length) : []
  const otherProds = [...new Map(others.filter((y) => !chromeParts.includes(y) && !(isChromium(x0) && isChromium(y))).map((y) => [pSlug(y), y])).values()].slice(0, 12)
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}｜製品ごと</p><h1>${h(pn)} の悪用された脆弱性</h1><p class="lead">${h(desc)}</p>${META(`この製品 ${list.length}件（KEV 全${num(items.length)}件）`)}</div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › <a href="${vUrl(x0)}">${h(x0.vendor)}</a> › ${h(pn)}</p>
<section class="vu-sec"><h2>数字で見る</h2><div class="vu-box"><dl><dt>件数</dt><dd>${list.length}件（KEV 版 ${h(data.catalog_version)}）</dd><dt>深刻度「緊急」</dt><dd>${crit}件</dd><dt>ランサムウェアで利用</dt><dd>${rw}件</dd><dt>最初の登録</dt><dd>${ymd(list[list.length - 1].added)}</dd><dt>最新の登録</dt><dd>${ymd(x0.added)}</dd></dl></div>
<h3 style="font-size:15px;margin:14px 0 6px">KEV に登録された年ごとの件数</h3>${yearBars(list)}</section>
<section class="vu-sec"><h2>脆弱性の一覧 <small>新しい順</small></h2><div class="vu-box"><ul class="vu-list">${list.map((x) => row(x, `p-${ps}`, false)).join('')}</ul></div></section>
<section class="vu-sec"><h2>会社で確かめること</h2><div class="vu-box warn"><ul><li>${h(pn)} を社内やお客様向けの環境で使っているかを確かめ、使っていれば各 CVE のページにあるベンダーの公表の版に上げてください。</li><li>件数が多いのは、その製品が広く使われ、狙われやすいことの表れでもあります。件数だけで製品の良し悪しは決まりません。</li><li>${DUE_NOTE}</li></ul></div></section>
${chromeParts.length ? `<section class="vu-sec"><h2>同じ Chromium（Chrome）のほかの部品 <small>${chromeParts.length}部品</small></h2><p class="vu-lead">KEV では Chrome・Chromium の脆弱性が部品（V8・Blink・WebGL など）ごとに別の製品として載っています。どれも Chrome・Edge など Chromium を使うブラウザを新しい版に上げれば直ります。</p><div class="vu-grid">${chromeParts.map((y) => `<a class="vu-card" href="${pUrl(y)}#ref=${REF}-p-${ps}"><b>${h(prodName(y))}</b><span>${byProd.get(pSlug(y))!.length}件・最新 ${ymd(byProd.get(pSlug(y))![0].added)}</span></a>`).join('')}</div></section>` : ''}
${otherProds.length ? `<section class="vu-sec"><h2>${h(x0.vendor)} のほかの製品</h2><div class="vu-grid">${otherProds.map((y) => `<a class="vu-card" href="${pUrl(y)}#ref=${REF}-p-${ps}"><b>${h(prodName(y))}</b><span>${byProd.get(pSlug(y))!.length}件・最新 ${ymd(byProd.get(pSlug(y))![0].added)}</span></a>`).join('')}</div></section>` : ''}
${cta(`p-${ps}`)}
${SRC}</div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url, description: desc, dateModified: x0.added, about: { '@type': 'SoftwareApplication', name: pn, manufacturer: x0.vendor }, isBasedOn: LD_SRC(), isPartOf: DATASET_REF },
    { '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.slice(0, 30).map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: cUrl(x), name: x.cve })) }]
  await write(`p/${ps}.html`, shell(title, desc, url, body, ld, vendOg.get(vSlug(x0))!))
  urls.push(url)
  lastmod[url] = x0.added
}

// ---------- まとめられた側の製品・ベンダー（URL は残し、正のページへのリンクだけの軽いページ。canonical は正へ・サイトマップに入れない）
const mergedPage = async (rel: string, oldRaw: string, toRaw: string, toUrl: string, toName: string, ogImage: string, what: string) => {
  const names = toRaw && toRaw !== oldRaw ? `「${oldRaw}」と「${toRaw}」` : `「${oldRaw}」など`
  const title = `${toName} の悪用された脆弱性（このページは「${toName}」にまとめました）`
  const desc = `米国 CISA の KEV で、同じ${what}が${names}の別の名前で載っていたため、悪用された脆弱性は「${toName}」の1ページにまとめました。`
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}</p><h1>${h(toName)} にまとめました</h1><p class="lead">${h(desc)}</p></div></section>
<div class="wrap"><section class="vu-sec"><div class="vu-box ok"><p>この${what}の悪用された脆弱性は、<a href="${toUrl}#ref=${REF}-merged"><b>${h(toName)} の悪用された脆弱性</b></a> にまとめて載せています。</p></div></section>
<section class="vu-sec"><p><a href="${BASE}/">${NAME}</a> に戻る</p></section></div>`
  await write(rel, shell(title, desc, toUrl, body, [], ogImage))
}
type RawItem = Item & { _raw: string; _rawProduct: string; _rawVendor: string }
for (const [from, to] of merged.prod) {
  const x0 = byProd.get(to)![0]
  const src = items.find((y) => (y as RawItem)._raw === from) as RawItem
  const dst = items.find((y) => (y as RawItem)._raw === to) as RawItem | undefined
  const sameProd = src._rawProduct.toLowerCase() === (dst?._rawProduct || x0.product).toLowerCase()
  const oldRaw = sameProd ? `${src._rawVendor} ${src._rawProduct}` : src._rawProduct
  const toRaw = sameProd ? `${dst ? dst._rawVendor : x0.vendor} ${dst?._rawProduct || x0.product}` : dst?._rawProduct || ''
  await mergedPage(`p/${from}.html`, oldRaw, toRaw, pUrl(x0), prodName(x0), vendOg.get(vSlug(x0))!, '製品')
}
for (const [from, to] of merged.vend) {
  const x0 = byVend.get(to)![0]
  await mergedPage(`v/${from}.html`, Object.keys(VENDOR_ALIAS).find((k) => slug(k) === from) || from, x0.vendor, vUrl(x0), x0.vendor, vendOg.get(to)!, 'ベンダー')
}

// ---------- ベンダーごと
const vendors = [...byVend.entries()].sort((a, b) => b[1].length - a[1].length)
for (const [vs, list] of vendors) {
  const x0 = list[0]
  const url = vUrl(x0)
  const prods = [...new Map(list.map((y) => [pSlug(y), y])).values()].sort((a, b) => byProd.get(pSlug(b))!.length - byProd.get(pSlug(a))!.length)
  const rw = list.filter((x) => x.ransom).length
  const title = `${x0.vendor} の脆弱性 ${list.length}件｜悪用が確認された製品別の一覧（CISA KEV）`
  const desc = `${x0.vendor} の製品で、実際の攻撃に悪用が確認された脆弱性（米国 CISA の KEV）は${list.length}件・${prods.length}製品（${prods.slice(0, 3).map(prodName).join('・')}など）。最新は${ymd(x0.added)}登録の ${x0.cve}。製品ごと・CVE ごとに、深刻度・対応の期限・対処を日本語で並べています。`
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">${NAME}｜ベンダーごと</p><h1>${h(x0.vendor)} の悪用された脆弱性</h1><p class="lead">${h(desc)}</p>${META(`このベンダー ${list.length}件・${prods.length}製品（KEV 全${num(items.length)}件）`)}</div></section>
<div class="wrap"><p class="crumb" style="font-size:13px;color:var(--muted);padding:14px 0 0"><a href="${BASE}/">${NAME}</a> › ${h(x0.vendor)}</p>
<section class="vu-sec"><h2>数字で見る</h2><div class="vu-box"><dl><dt>件数</dt><dd>${list.length}件・${prods.length}製品</dd><dt>ランサムウェアで利用</dt><dd>${rw}件</dd><dt>最新の登録</dt><dd>${ymd(x0.added)}（${h(x0.cve)}）</dd></dl><p class="vu-src">件数が多いのは、そのベンダーの製品が広く使われ、狙われやすいことの表れでもあります。件数だけで良し悪しは決まりません。</p></div>
<h3 style="font-size:15px;margin:14px 0 6px">KEV に登録された年ごとの件数</h3>${yearBars(list)}</section>
<section class="vu-sec"><h2>製品ごと <small>${prods.length}製品・件数の多い順</small></h2><div class="vu-grid">${prods.map((y) => `<a class="vu-card" href="${pUrl(y)}#ref=${REF}-v-${vs}"><b>${h(prodName(y))}</b><span>${byProd.get(pSlug(y))!.length}件・最新 ${ymd(byProd.get(pSlug(y))![0].added)}</span></a>`).join('')}</div></section>
<section class="vu-sec"><h2>新しく登録された脆弱性 <small>新しい順・${Math.min(30, list.length)}件</small></h2><div class="vu-box"><ul class="vu-list">${list.slice(0, 30).map((x) => row(x, `v-${vs}`)).join('')}</ul></div></section>
${cta(`v-${vs}`)}
${SRC}</div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url, description: desc, dateModified: x0.added, isBasedOn: LD_SRC(), isPartOf: DATASET_REF },
    { '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: prods.length, itemListElement: prods.slice(0, 30).map((y, i) => ({ '@type': 'ListItem', position: i + 1, url: pUrl(y), name: prodName(y) })) }]
  await write(`v/${vs}.html`, shell(title, desc, url, body, ld, vendOg.get(vs)!))
  urls.push(url)
  lastmod[url] = x0.added
}

// ---------- 一覧（トップ）
{
  const url = `${BASE}/`
  const rw = items.filter((x) => x.ransom).length
  const desc = `実際の攻撃で悪用が確認された脆弱性（米国 CISA の KEV カタログ・${num(items.length)}件・${byVend.size}ベンダー・${byProd.size}製品）を、CVE ごと・製品ごと・ベンダーごとに日本語で並べています。最新は${ymd(items[0].added)}登録の ${items[0].cve}（${prodName(items[0])}）。深刻度・対応の期限・ランサムウェアでの利用・対処を毎日更新。`
  const body = `${CSS}<section class="hero"><div class="wrap"><p class="kicker">毎日更新・米国 CISA の KEV カタログから</p><h1>${NAME}</h1><p class="lead">${h(desc)}</p>${META(`収録 ${num(items.length)}件・${byVend.size}ベンダー・${byProd.size}製品`)}</div></section>
<div class="wrap">
<section class="vu-sec"><div class="vu-box"><p><b>KEV（Known Exploited Vulnerabilities）とは</b>　米国の CISA（サイバーセキュリティ・インフラストラクチャ安全保障庁）が、<b>実際の攻撃で悪用されたことを確かめた脆弱性</b>だけを載せているカタログです。脆弱性は毎年数万件見つかりますが、ここに載るのはその一部で、「まず直すべきもの」の目安として世界中で使われています。米国の連邦政府機関には期限までに直す義務があります。</p></div></section>
<section class="vu-sec"><h2>数字で見る</h2><div class="vu-box"><dl><dt>件数</dt><dd>${num(items.length)}件（版 ${h(data.catalog_version)}）</dd><dt>ベンダー・製品</dt><dd>${byVend.size}ベンダー・${byProd.size}製品</dd><dt>ランサムウェアで利用</dt><dd>${num(rw)}件</dd></dl></div><h3 style="font-size:15px;margin:14px 0 6px">KEV に登録された年ごとの件数</h3>${yearBars(items)}</section>
<section class="vu-sec"><h2>新しく登録された脆弱性 <small>新しい順・40件</small></h2><div class="vu-box"><ul class="vu-list">${items.slice(0, 40).map((x) => row(x, 'index')).join('')}</ul></div></section>
<section class="vu-sec"><h2>ベンダーごと <small>${byVend.size}社・件数の多い順</small></h2><div class="vu-grid">${vendors.map(([vs, list]) => `<a class="vu-card" href="${vUrl(list[0])}#ref=${REF}-index"><b>${h(list[0].vendor)}</b><span>${list.length}件・${new Set(list.map(pSlug)).size}製品・最新 ${ymd(list[0].added)}</span></a>`).join('')}</div></section>
${cta('index')}
${SRC}</div>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: NAME, url, description: desc, dateModified: TODAY },
    { '@context': 'https://schema.org', '@type': 'Dataset', '@id': `${BASE}/#dataset`, name: '悪用が確認された脆弱性（CISA KEV）の日本語の一覧', description: desc, url, inLanguage: 'ja', size: `${num(items.length)}件`, version: data.catalog_version, license: 'https://creativecommons.org/publicdomain/zero/1.0/', isBasedOn: LD_SRC(), citation: [KEV_URL, 'https://nvd.nist.gov/'], dateModified: data.fetched, creator: { '@type': 'Organization', name: '株式会社エクスブリッジ' } }]
  const ogi = og({ name: 'index', title: '悪用された脆弱性', sub: `CISA KEV ${num(items.length)}件を CVE・製品・ベンダーごとに日本語で`, chips: [`${byVend.size}ベンダー`, `${byProd.size}製品`, '毎日更新'], badge: 'CISA KEV' })
  await write('index.html', shell(`${NAME}｜CISA KEV ${num(items.length)}件を製品別に日本語で`, desc, url, body, ld, ogi))
  urls.unshift(url)
  lastmod[url] = data.fetched
}

await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc><lastmod>${lastmod[u] || TODAY}</lastmod></url>`).join('\n')}\n</urlset>\n`)
await fs.writeFile(path.join(root, 'outputs', 'vuln-ogp-specs.json'), JSON.stringify(ogSpecs, null, 1))
console.log(`vuln: まとめた製品 ${merged.prod.size}・ベンダー ${merged.vend.size}／種類なし ${items.filter((x) => typeJa(x) === '脆弱性').length}件`)
console.log(`vuln: CVE ${items.length}・製品 ${byProd.size}・ベンダー ${byVend.size}・計 ${urls.length} ページ（訳あり ${items.filter((x) => x.desc_ja).length}）→ ${outDir}`)
