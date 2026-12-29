/**
 * /vibeblog/ — VWorkブログ（GitHub Pages の /vwork/blog/）を exbridge.jp 配下に、
 * /ai-system/ や /oss/ と同じページ枠で出し直す。
 *
 * **対象は vwork/blog/ と、vwork/articles/ のうち人が書いた解説記事。**
 *   vwork には別物のブログが2つある（CLAUDE.md「vwork ブログ2種の違い（混同厳禁）」）。
 *     vwork/blog/     = VWorkブログ
 *     vwork/articles/ = AI OSS技術解説ブログ
 *   2026-09-26 に一度 articles/ の487本まで取り込んで公開してしまい、取り下げた。
 *   2026-10-02 ユーザー指示「/vibeblog/ の方が検索に強いので、AI OSS技術解説ブログも /vibeblog/ に」で再び入れた。
 *   混同しないよう、記事に「AI OSS技術解説」の区分を付け、一覧は /vibeblog/oss.html に分け、RSS には入れない。
 *   **Horizon が自動で集めて要約したAIニュースのまとめ（本文に「Horizonを使い」。514本中421本）は入れない。**
 *   大量の自動生成ページを exbridge.jp に載せると、ドメイン全体の評価を下げるおそれがあるため（入れるなら
 *   環境変数 VIBEBLOG_INCLUDE_HORIZON=1。ユーザー判断待ち）。
 *
 * なぜ移すか（2026-09-26 実測）:
 *   90日のGSCで、同じ会社なのにドメインで3倍以上の差が出ていた。
 *     exbridge.jp /ai-system/  2,972ページ 表示9,980 クリック449（表示のあるページ51%）
 *     kurage      /oss/        2,912ページ 表示5,229 クリック246（41%）
 *     GitHub Pages /vwork/       647ページ 表示  820 クリック 29（17%）
 *   1ページあたりのクリックは /ai-system/ が vwork の3.4倍。サイトマップは
 *   exbridge.jp 経由で取得済みなので、発見ではなくドメインとページの作りの差。
 *
 * データ: /home/kojima/work/vwork の articles/*.md と blog/*.md（frontmatter に
 *         seo_title・description・head_keyword が入っている前提。入れたのは
 *         vwork/scripts/seo_enrich_articles.py）
 * 出力:   dist/vibeblog/<slug>.html + k/<キーワード>.html + index.html + sitemap.xml
 *
 * 方針:
 *   - 本文は転載ではなく移設。正本をこちら側にするので canonical は exbridge.jp を指す。
 *     GitHub Pages 側の canonical も合わせて切り替えること（両方が正本だと共倒れする）。
 *   - 記事に無いことを足さない。要約も見出しも frontmatter にあるものだけを使う。
 *   - 画像は GitHub Pages に置いたままなので、相対パスを絶対URLに直す。
 */
import { ai2daysPanel, ai2daysCategoryForText } from './ai2days'
import fs from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { marked } from 'marked'

import { SITE, KURAGE } from './site'
import { TODAY, TODAY_JA, h, attr, visibleLength, fitLength, shell as baseShell } from './page-shell'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distRoot = path.join(root, 'dist', 'vibeblog')
const BASE = `${SITE}/vibeblog`
const VWORK = '/home/kojima/work/vwork'
const GHP = 'https://katsushi2441.github.io/vwork'


// 自社ページへのリンクの計測 ref を #ref=… に置き換える（2026-10-10）。?ref= だと Google が ref ごとに別のURLとして拾い、
// canonical があっても ref 付きのURLが検索結果に出て、評価が割れた。simpletrack は location.href ごと記録するので数えられる。
// chat.php だけはサーバー側で ?ref= を読むので替えない。
const OWN = /^https:\/\/(exbridge\.jp|kurage\.exbridge\.jp|kappstore\.exbridge\.jp|xb4g\.com|proto\.exbridge\.jp)\//
function hashRef(html: string): string {
  return html.replace(/href="([^"]+)"/g, (m, u: string) => {
    if (!OWN.test(u) || u.includes('/chat.php')) return m
    const mm = u.match(/^([^#]*?)([?&])ref=([^&#]*)(.*)$/)
    if (!mm) return m
    let [, base, sep, ref, rest] = mm
    // 残りのクエリ（&a=b）をつなぎ直す
    let q = ''
    let frag = ''
    const hi = rest.indexOf('#')
    // 目印（#form など）付きは、目印へ飛ぶ処理を入れてある xb4g だけ #目印&ref= にし、ほかは ?ref= のまま残す
    if (hi >= 0) { if (!u.startsWith('https://xb4g.com/')) return m; frag = rest.slice(hi + 1); rest = rest.slice(0, hi) }
    q = rest.startsWith('&') ? (sep === '?' ? '?' + rest.slice(1) : rest) : rest
    const b = base + q
    return `href="${b}#${frag ? frag + '&' : ''}ref=${ref}"`
  })
}

const SHELL = {
  refPrefix: 'exbridge-vibeblog',
  base: BASE,
  // AI OSS技術解説ブログの画像を使い回さない。VWork Blog 用に作ったもの
  // （exbridge_jp/scripts/make_vwork_blog_ogp.py）。
  ogImage: `${SITE}/images/vibeblog-ogp.png`,
  // 右上は ai-agent-automation.html と同じ3つ（2026-10-10 ユーザー指示）。右端に Kurage App Store（2026-11-13 ユーザー指示）
  topLinks: `<a href="${SITE}/ai-it-komon.html?ref=vibeblog-nav">AI-IT顧問</a><a href="${SITE}/ai-sns-komon.html?ref=vibeblog-nav">AI-SNS顧問</a><a href="${SITE}/sales-partner.html?ref=vibeblog-nav">代理店募集</a><a href="${KURAGE}/vibe-prototype.html?ref=vibeblog-nav">バイブプロトタイプ</a><a href="https://kappstore.exbridge.jp/?ref=vibeblog-nav">Kurage App Store</a>`,
  footerLinks: `<a href="${SITE}/company">会社概要</a>　<a href="${SITE}/contact.php?ref=exbridge-vibeblog">無料相談</a>　<a href="${BASE}/">記事一覧</a>　<a href="${BASE}/#search">記事を検索</a>　<a href="${BASE}/feed.xml">RSS</a>　<a href="${KURAGE}/oss/?ref=exbridge-vibeblog">業務OSSカタログ</a>　<a href="${SITE}/ai-system/?ref=exbridge-vibeblog">AIでできること</a>　<a href="https://www.exdirect.net/mind/ai-kiban#ref=vibeblog-foot">電子書籍『AIシステム基盤の作り方』</a>　<a href="https://www.exdirect.net/business/#ref=vibeblog-foot">非エンジニアのAI活用</a>　<a href="https://www.exdirect.net/business/prompt/#ref=vibeblog-foot">仕事で使えるAIへの頼み方</a>　<a href="${SITE}/system-development-cost.html?ref=exbridge-vibeblog">業務システムの受託開発（名古屋・概算見積無料）</a>`,
}
const shell = (t: string, d: string, u: string, b: string, l: unknown[], og?: string) =>
  baseShell(t, d, u, b, l, { ...SHELL, ogImage: og || SHELL.ogImage }).replace('</head>',
    `<link rel="alternate" type="application/rss+xml" title="バイブコーディング的仕事ブログ" href="${BASE}/feed.xml"></head>`)
    .replace('</body>', `${copyScript}</body>`)

/**
 * 「タイトルとURLをコピー」ボタンの動き。
 * navigator.clipboard は https と利用者の操作が要る。公開先は https なので通るが、
 * 拒否されることもあるので、そのときは隠した textarea + execCommand に落とす。
 * コピーする中身は data-copy に入れてあるので、ここで文字列を組み立て直さない
 * （題に引用符や改行が入ったときに壊れないようにするため）。
 */
const copyScript = `<script>
(function(){
  var DONE='コピーしました', FAIL='コピーできませんでした';
  function flash(b,msg){
    var l=b.querySelector('.vb-copy-label'), keep=b.getAttribute('data-orig')||l.textContent;
    b.setAttribute('data-orig',keep); b.setAttribute('data-done','1'); l.textContent=msg;
    clearTimeout(b._t); b._t=setTimeout(function(){ l.textContent=keep; b.removeAttribute('data-done'); },1800);
  }
  function legacy(text){
    var a=document.createElement('textarea');
    a.value=text; a.setAttribute('readonly','');
    a.style.position='fixed'; a.style.left='-9999px';
    document.body.appendChild(a); a.select();
    var ok=false; try{ ok=document.execCommand('copy'); }catch(e){}
    document.body.removeChild(a); return ok;
  }
  document.addEventListener('click', function(ev){
    var b=ev.target.closest && ev.target.closest('.vb-copy');
    if(!b) return;
    var text=b.getAttribute('data-copy')||'';
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){ flash(b,DONE); },
        function(){ flash(b, legacy(text)?DONE:FAIL); });
    } else {
      flash(b, legacy(text)?DONE:FAIL);
    }
  });
})();
</script>`

// 追記の日・本文以外を直した日・公開日のうち、いちばん新しい日
function lastMod(p: { date: string, updated: string, modified?: string }): string {
  return [p.date, p.updated, p.modified || ''].filter(Boolean).sort().pop() || ''
}

// 記事の本文（おすすめ書籍の欄が、本文で紹介している本を探すのに使う）
const BODY = new Map<string, string>()
type Post = {
  slug: string
  src: 'articles' | 'blog'
  date: string
  updated: string        // 追記した日（frontmatter の updated。無ければ空）
  modified: string       // 題名など本文以外を直した日（frontmatter の modified）。「追記」とは出さず、lastmod と dateModified だけに使う
  title: string          // 記事の見出し（h1）
  seoTitle: string       // <title> 用の短い題
  description: string
  headKeyword: string
  topics: string[]
  /** 経営者向けの拾い出し（frontmatter の pickup: [AI経営, …]）。一覧の検索欄の下のタグで絞り込む */
  pickup: string[]
  html: string           // 本文
  chars: number
  /** AI が読む窓口（/vibeblog/mcp）用: 本文の Markdown・タグ・印（<!-- ai-steps -->）の付いた手順 */
  md: string
  tags: string[]
  steps: string
}

/** frontmatter の1行を読む。値は "..." か素の文字列。配列は [a, b] 形式。 */
const fmGet = (fm: string, key: string): string => {
  const m = fm.match(new RegExp(`^${key}:\\s*(.*)$`, 'm'))
  if (!m) return ''
  return m[1].trim().replace(/^"(.*)"$/s, '$1').replace(/\\"/g, '"')
}
const fmList = (fm: string, key: string): string[] => {
  const m = fm.match(new RegExp(`^${key}:\\s*\\[(.*?)\\]`, 'ms'))
  if (!m) return []
  return m[1].split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean)
}

/**
 * 日本語の **強調** を先に <strong> へ直す。
 *
 * CommonMark では閉じる ** の直後が日本語（記号ではない文字）だと閉じ側と認識されず、
 * 「…OSS「Docmost」**を実際に」のような書き方が ** のまま画面に出る（635本中74本で発生）。
 * GitHub Pages の kramdown は通してくれるので、移設で見た目が壊れるのを防ぐ。
 * コードブロックとインラインコードは触らない。
 */
function jaBold(md: string): string {
  const keep: string[] = []
  const stash = (s: string) => `\u0000${keep.push(s) - 1}\u0000`
  let out = md
    .replace(/```[\s\S]*?```/g, (m) => stash(m))
    .replace(/`[^`\n]+`/g, (m) => stash(m))
  // 段落の中で改行をまたぐ書き方もあるので1行の改行は許す（空行は段落の切れ目なので許さない）
  out = out.replace(/\*\*((?:[^*\n]|\n(?!\s*\n)){1,400}?)\*\*/g,
                    (_, s: string) => `<strong>${s.replace(/\n/g, ' ')}</strong>`)
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[Number(i)])
}

// ほかのサイトへ移した記事（frontmatter の moved_to・2026-11-30）。X-Direct 向けの記事は exdirect.net/guide/ に移した
// （ユーザー「exdirect.net/guide/ に /vibeblog/ のようなブログ記事を投稿しよう。今日の記事も移動しよう」）。
// 301 は使わない（ブラウザが永続キャッシュして取り消せない）。元のURLには移転の案内だけのページを置き、canonical を移した先へ向ける。
// 一覧・キーワード・サイトマップ・RSS・関連記事には出さない。
type Moved = { slug: string; title: string; description: string; to: string }
const MOVED: Moved[] = []

/** AI が読む窓口に渡す本文。画像と記事どうしの相対リンクを公開の URL にし、手順の印（HTML のコメント）を外す */
function mcpMd(md: string, dir: 'articles' | 'blog'): string {
  return md
    .replace(/<!--\s*\/?ai-steps\s*-->\n?/g, '')
    .replace(/(\]\()assets\//g, dir === 'blog' ? `$1${BASE}/assets/` : `$1${GHP}/${dir}/assets/`)
    .replace(/(\]\()(\d{4}-\d{2}-\d{2}-[A-Za-z0-9._-]+\.html)/g, `$1${BASE}/$2`)
    .trim()
}

async function load(dir: 'articles' | 'blog'): Promise<Post[]> {
  // index.md は一覧ページ、README.md は説明。どちらも記事ではない
  const SKIP = new Set(['README.md', 'index.md'])
  const names = (await fs.readdir(path.join(VWORK, dir))).filter((n) => n.endsWith('.md') && !SKIP.has(n))
  const out: Post[] = []
  for (const n of names.sort()) {
    const raw = await fs.readFile(path.join(VWORK, dir, n), 'utf8')
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
    if (!m) continue
    const [, fm, bodyMd] = m
    const title = fmGet(fm, 'title')
    if (!title) continue
    // blog/ は published を持たないものがあるので、false のときだけ落とす
    if (/^published:\s*false\s*$/m.test(fm)) continue
    // Horizon の自動ニュースまとめは入れない（冒頭の説明）
    if (dir === 'articles' && /Horizonを使い/.test(bodyMd) && process.env.VIBEBLOG_INCLUDE_HORIZON !== '1') continue
    const slug = n.replace(/\.md$/, '')
    const movedTo = fmGet(fm, 'moved_to')
    if (/^https:\/\//.test(movedTo)) { MOVED.push({ slug, title, description: fmGet(fm, 'description'), to: movedTo }); continue }
    // 日付はファイル名の先頭から。日付の無いスラッグ（決まった URL を毎日書き換えるページ。例: nagoya-gakkyu-heisa）は
    // frontmatter の date（最終更新日）を使う（2026-10-09）
    const date = (slug.match(/^(\d{4}-\d{2}-\d{2})/) || [, ''])[1] || fmGet(fm, 'date').slice(0, 10)
    // 本文の先頭 h1 は frontmatter の title と重複するので落とす
    const md = jaBold(bodyMd.replace(/^#\s+.+\n+/, ''))
    let html = await marked.parse(md, { async: true, gfm: true, breaks: false })
    // 画像と記事間リンクの相対パスを直す。画像は GitHub Pages に置いたまま参照する
    html = html
      .replace(/(<img[^>]+src=")(?!https?:|\/)([^"]+)"/g, `$1${GHP}/${dir}/$2"`)
      .replace(/(<a[^>]+href=")(?!https?:|\/|#)(\d{4}-\d{2}-\d{2}-[^"]+)\.html"/g, `$1${BASE}/$2.html"`)
      // 本文が GitHub Pages の VWork Blog を指している箇所も移設先へ向ける。
      // articles/（AI OSS技術解説ブログ）へのリンクは別媒体なのでそのまま残す。
      .replace(new RegExp(`${GHP}/blog/([A-Za-z0-9._-]+)\\.html`, 'g'), `${BASE}/$1.html`)
      .replace(new RegExp(`${GHP}/blog/(?![A-Za-z0-9._-]+\\.html)`, 'g'), `${BASE}/`)
    html = subjectNotes(html)
    BODY.set(slug, html)
    out.push({
      slug, src: dir, date, title,
      // 追記した記事は updated に日付を書く。dateModified とサイトマップの lastmod に使う（2026-11-14）
      updated: fmGet(fm, 'updated').slice(0, 10),
      // 題名だけ直した記事は modified に日付を書く。本文に「追記」とは出さない（2026-12-27 題名を検索語に直した89本）
      modified: fmGet(fm, 'modified').slice(0, 10),
      seoTitle: fmGet(fm, 'seo_title') || title,
      description: fmGet(fm, 'description'),
      headKeyword: fmGet(fm, 'head_keyword'),
      topics: fmList(fm, 'topics'),
      pickup: fmList(fm, 'pickup'),
      html,
      chars: md.replace(/\s/g, '').length,
      md: mcpMd(bodyMd.replace(/^#\s+.+\n+/, ''), dir),
      tags: [...new Set([...fmList(fm, 'tags'), ...fmList(fm, 'topics')])],
      steps: [...bodyMd.matchAll(/<!--\s*ai-steps\s*-->([\s\S]*?)<!--\s*\/ai-steps\s*-->/g)].map((x) => mcpMd(x[1], dir).trim()).filter(Boolean).join('\n\n'),
    })
  }
  return out
}

// 同じスラッグが二度出てきたら先に読んだほうを残す（保険）。
const loaded = [...(await load('blog')), ...(await load('articles'))]
const seen = new Map<string, Post>()
const merged: string[] = []
for (const p of loaded) {
  if (seen.has(p.slug)) { merged.push(p.slug); continue }
  seen.set(p.slug, p)
}
// 同じ日付の記事は投稿した順（新しいものが上）に並べる（2026-11-13 ユーザー指示）。
// 投稿時刻は、vwork に記事のファイルが最初に commit された時刻。まだ commit していないものは今。
const postedAt = new Map<string, number>()
{
  const r = spawnSync('git', ['-C', VWORK, 'log', '--diff-filter=A', '--format=@%at', '--name-only', '--', 'blog', 'articles'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  let ts = 0
  for (const line of (r.stdout || '').split('\n')) {
    if (line.startsWith('@')) { ts = Number(line.slice(1)); continue }
    const m = line.match(/^(?:blog|articles)\/(.+)\.md$/)
    if (m && !postedAt.has(m[1])) postedAt.set(m[1], ts) // log は新しい順なので、最初に出たものが最後に追加された時刻
  }
}
const posted = (p: Post) => postedAt.get(p.slug) ?? Date.now() / 1000
const posts = [...seen.values()].sort((a, b) => (b.date || '').localeCompare(a.date || '') || posted(b) - posted(a))
const blogPosts = posts.filter((p) => p.src === 'blog')
const ossPosts = posts.filter((p) => p.src === 'articles')
const SECTION = { blog: 'VWork Blog', articles: 'AI OSS技術解説' } as const
// AI OSS技術解説の記事どうしのリンク（GitHub Pages の /articles/ や相対パス）を、移した記事はこちらへ向ける。
// 移していない記事（Horizon のまとめ等）へのリンクは GitHub Pages のまま残す
{
  const here = new Set(posts.map((p) => p.slug))
  for (const p of posts) {
    p.html = p.html
      .replace(new RegExp(`${GHP}/articles/([A-Za-z0-9._-]+)\\.html`, 'g'), (m, sl) => (here.has(sl) ? `${BASE}/${sl}.html` : m))
    if (p.src === 'articles') {
      p.html = p.html.replace(/(<a[^>]+href=")(?!https?:|\/|#)([A-Za-z0-9._-]+)\.html"/g,
        (m, pre, sl) => `${pre}${here.has(sl) ? `${BASE}/${sl}` : `${GHP}/articles/${sl}`}.html"`)
    }
  }
}

// 移した記事へのリンクは、移した先へ向ける（2026-11-30）
for (const p of posts) {
  for (const m of MOVED) p.html = p.html.split(`${BASE}/${m.slug}.html`).join(m.to)
}

// 関連記事の突き合わせにだけ使う。
// テーマ別の入口ページは作らない: 159本に対してキーワードが147語あり、
// 3本以上そろう語が1つしか無かった（「テーマから探す」が1個だけの飾りになる）。
const byKw = new Map<string, Post[]>()
for (const p of posts) {
  if (!p.headKeyword) continue
  byKw.set(p.headKeyword, [...(byKw.get(p.headKeyword) || []), p])
}

// 本文に出てくる言葉から、関係する国会トラッカー（xb4g.com/giin/tracker/）へつなぐ（2026-10-09）。
// トラッカーは検索で弱い（90日 クリック9）ので、評価のある exbridge.jp の記事からリンクを送る。
type Trk = { key: string; name: string; short?: string; words: string[]; seo_word?: string }
const TRACKERS: Trk[] = await fs.readFile('/home/kojima/work/xb4g/giin/data/trackers.json', 'utf8').then((s) => JSON.parse(s)).catch(() => [])
const nfk = (x: string) => x.normalize('NFKC')
function trackersForPost(p: Post): Trk[] {
  const text = nfk(p.title + ' ' + p.html.replace(/<[^>]+>/g, ' '))
  // 政治・行政の文脈がある記事だけ。「AIエージェント」は開発の記事に多く出るので、語だけで当てると
  // 103本の開発記事に「AIエージェントの安全と行政での利用」が付いた（2026-10-09）
  const civic = (text.match(/国会|政府|議員|法案|答弁|国の制度|自治体|行政|政策|省庁|条例|議会/g) || []).length
  if (civic < 3) return []
  const scored: Array<[Trk, number]> = []
  for (const t of TRACKERS) {
    if (p.html.includes(`/giin/tracker/${t.key}`)) continue   // 本文ですでにリンクしている
    let n = 0
    // 「レベル4」（自動運転）は「警戒レベル4」（避難情報）にも当たるので、ほかの意味でも使う語は当てない
    for (const w of [...t.words, t.seo_word || ''].filter((x) => x && !/^レベル\d$/.test(nfk(x)))) {
      const parts = nfk(w).split(/\s+/).filter(Boolean)
      if (!parts.every((x) => text.includes(x))) continue
      n += parts.length === 1 ? text.split(parts[0]).length - 1 : 1
    }
    if (n >= 3 || (n >= 1 && t.words.some((w) => nfk(p.title).includes(nfk(w).split(/\s+/)[0])))) scored.push([t, n])
  }
  return scored.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t)
}

// 記事の本文に出てくる業種・業務の言葉から、/solution/（業種・業務別の導入）と /outsourcing/（外注されがちな業務の内製化）へ
// つなぐ（2026-10-20 ユーザー指示「/solution/ と /outsourcing/ は検索からの入口としては期待せず、vibeblog の記事から案内する導線に回す」）。
// 検索からは 28日で /solution/ 9クリック・/outsourcing/ 0クリック。vibeblog は 107クリックで2ページ目40%。
type Lp = { url: string; label: string; name: string; note: string; words: string[]; strict?: boolean }
const GENERIC = /^(費用|システム|自社|アプリ|AI|ICT|代行|導入|管理|予約システム|ソフト|クラウド|無料|SaaS|スクール|マーケティング|効率化|FAQ|市場|調査|連携|評価|案件|IT|入力)$/i
// 語は業種・業務の名前そのもの（「・」で分けるだけ）。キーワードを空白で分けると「管理」「調査」のような
// どこにでも出る語で当たり、販売代理店の記事に短編ドラマ制作、SEOの記事にプロジェクト管理が付いた（2026-10-20 試行）
const lpWords = (...xs: string[]) => [...new Set(xs.flatMap((x) => nfk(x || '').replace(/[（(].*$/, '').split(/[・、／/]+/))
  .map((w) => w.trim().replace(/(事業所|会社|業者|全般)$/, '')).filter((w) => w.length >= 2 && !/\s/.test(w) && !GENERIC.test(w)))]
const LPS: Lp[] = [
  ...(await fs.readFile(path.join(process.cwd(), 'data', 'solution-list.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => []))
    .filter((x: any) => x.kind === 'industry' || x.kind === 'gyomu')
    .map((x: any) => ({ url: `${SITE}/solution/${x.slug}.html`, label: x.kind === 'industry' ? '業種別の導入' : '業務別の導入',
      name: x.name, note: `${x.name}の業務を、オープンソースと自社サーバーで仕組みにする進め方と費用`, words: lpWords(x.name) })),
  ...(await fs.readFile(path.join(process.cwd(), 'data', 'outsourcing-list.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => []))
    .map((x: any) => ({ url: `${SITE}/outsourcing/${x.slug}.html`, label: 'この仕事をAIで引き受けます', name: x.name,
      note: (x.auto || `${x.name}を外注せず、社内の仕組みで回す方法`).slice(0, 66), words: lpWords(x.name), strict: true })),
]
// 業種×業務のページ（/solution/<業種>/<業務>.html・527本）へのリンク（2026-11-06）。
// Googlebot は11/1〜6に exbridge.jp を1,204回読み、ブログ401回に対して /solution/ は5回だけで、業種×業務のページの多くが
// 「検出 - インデックス未登録」のままだった。よく読まれるブログの各記事から3本ずつ割り当て、527本すべてにブログからの入口を作る。
// 話題が合う組み合わせ（業種・業務の名前が題名か本文に出る）を優先し、残りはリンクの少ないページから順に埋める。
type Pair = { url: string; ind: string; g: string; indName: string; gName: string; pain: string }
const MATRIX = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'solution-matrix.json'), 'utf8')) as { gyomu: { slug: string; name: string; pain: string }[]; industries: { slug: string; name: string }[] }
const PAIRS: Pair[] = MATRIX.industries.flatMap((i) => MATRIX.gyomu
  .filter((g) => existsSync(path.join(process.cwd(), 'dist', 'solution', i.slug, `${g.slug}.html`)))
  .map((g) => ({ url: `${SITE}/solution/${i.slug}/${g.slug}.html`, ind: i.slug, g: g.slug, indName: i.name, gName: g.name, pain: g.pain || '' })))
const IND_W = new Map(MATRIX.industries.map((i) => [i.slug, lpWords(i.name)]))
const G_W = new Map(MATRIX.gyomu.map((g) => [g.slug, lpWords(g.name)]))
const PAIR_PICK = new Map<string, Pair[]>()
{
  const used = new Map<string, number>(PAIRS.map((x) => [x.url, 0]))
  const need: Post[] = []
  for (const p of posts) {
    const t = nfk(p.title + ' ' + (p.headKeyword || '') + ' ' + p.html.replace(/<[^>]+>/g, ' '))
    const hitI = MATRIX.industries.filter((i) => (IND_W.get(i.slug) || []).some((w) => t.includes(w))).map((i) => i.slug)
    const hitG = MATRIX.gyomu.filter((g) => (G_W.get(g.slug) || []).some((w) => t.includes(w))).map((g) => g.slug)
    const cand = PAIRS.filter((x) => (hitI.includes(x.ind) && hitG.includes(x.g)))
      .concat(PAIRS.filter((x) => hitG.includes(x.g) && !hitI.includes(x.ind)), PAIRS.filter((x) => hitI.includes(x.ind) && !hitG.includes(x.g)))
    const pick: Pair[] = []
    for (const x of cand.sort((a, b) => (used.get(a.url)! - used.get(b.url)!))) {
      if (pick.length >= 3) break
      if (!pick.some((y) => y.url === x.url) && !p.html.includes(x.url.replace(SITE, ''))) pick.push(x)
    }
    pick.forEach((x) => used.set(x.url, used.get(x.url)! + 1))
    PAIR_PICK.set(p.slug, pick)
    if (pick.length < 3) need.push(p)
  }
  // 足りない分は、リンクの少ないページから順に（同じ点数なら一覧の順）
  for (const p of need) {
    const pick = PAIR_PICK.get(p.slug)!
    const rest = [...PAIRS].sort((a, b) => (used.get(a.url)! - used.get(b.url)!) || PAIRS.indexOf(a) - PAIRS.indexOf(b))
    for (const x of rest) {
      if (pick.length >= 3) break
      if (!pick.some((y) => y.url === x.url)) { pick.push(x); used.set(x.url, used.get(x.url)! + 1) }
    }
  }
  const zero = [...used.values()].filter((n) => n === 0).length
  console.log(`  業種×業務のページへのリンク: ${PAIRS.length}本中 ブログからのリンクが0本のページ ${zero}`)
}

function lpsForPost(p: Post): Lp[] {
  const text = nfk(p.title + ' ' + p.html.replace(/<[^>]+>/g, ' '))
  const title = nfk(p.title + ' ' + (p.headKeyword || ''))
  const scored: Array<[Lp, number]> = []
  for (const l of LPS) {
    if (p.html.includes(l.url.replace(SITE, ''))) continue   // 本文ですでにリンクしている
    const n = l.words.reduce((s, w) => s + (text.split(w).length - 1), 0)
    // 題名か記事のキーワードに出るか、本文に6回以上。4回だと OSS 日本語化の記事すべてに「翻訳」が、
    // 取引ボットの記事に「市場調査」が付いた（2026-10-20 試行）
    // 外注の内製化（/outsourcing/）は題名かキーワードに業務名が出る記事だけ（OSS日本語化の記事の「翻訳」で当たった）
    if ((!l.strict && n >= 6) || l.words.some((w) => title.includes(w))) scored.push([l, n + (l.words.some((w) => title.includes(w)) ? 10 : 0)])
  }
  return scored.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([l]) => l)
}

const dateJa = (d: string) => d.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$1年$2月$3日')
/** 一覧の行に使う短い日付。「2026年09月21日」は幅を食って2行に折れる。 */
const dateDot = (d: string) => d.replace(/-/g, '.')

const styles = () => `<style>
.crumb{font-size:12.5px;color:#5f7078;margin:14px 0 6px}
h1{font-size:26px;line-height:1.5;margin:6px 0 8px}
.meta{font-size:12.5px;color:#5f7078;margin:0 0 14px}
.meta span+span::before{content:"／";margin:0 7px;color:#b9cbd0}
.vb-eyecatch{margin:14px 0 18px}
.vb-eyecatch img{display:block;width:100%;max-width:100%;height:auto;aspect-ratio:1200/630;border-radius:12px;border:1px solid #e3eaec}
.lead{background:#f3faf9;border:1px solid #dcebe9;border-radius:10px;padding:12px 14px;
  font-size:14px;color:#425560;line-height:1.9;margin:0 0 20px}
.post{font-size:15px;line-height:1.95;color:#283a42}
.post h2{font-size:19px;padding-left:11px;border-left:4px solid #0a9a8f;margin:30px 0 10px;line-height:1.5}
.post h3{font-size:16.5px;margin:22px 0 8px;color:#1d3038}
.post p{margin:0 0 14px}
.post ul,.post ol{margin:0 0 14px;padding-left:22px}
.post li{margin-bottom:5px}
.post a{color:#0a726b}
.post img{max-width:100%;height:auto;border:1px solid #dcebe9;border-radius:8px;display:block;margin:12px 0}
.post pre{background:#10232a;color:#e6f2f0;border-radius:10px;padding:14px 16px;overflow-x:auto;
  font-size:13px;line-height:1.7;margin:0 0 16px}
.post code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13.5px}
.post :not(pre)>code{background:#eef6f5;color:#0a5c56;border-radius:5px;padding:1px 5px}
.post :not(pre)>code,.post a{overflow-wrap:anywhere}
.post blockquote{margin:0 0 16px;padding:10px 14px;background:#f7fafa;border-left:4px solid #b9cbd0;color:#5f7078;font-size:14px}
.post table{width:100%;border-collapse:collapse;font-size:13.5px;margin:0 0 16px}
.post th,.post td{border:1px solid #dcebe9;padding:7px 10px;text-align:left}
.post th{background:#f3faf9}
.tablewrap{overflow-x:auto}
/* 共有用のコピーボタン。外部ライブラリを足さずに済む範囲で作る */
.vb-share{margin:0 0 18px}
.vb-copy{display:inline-flex;align-items:center;gap:8px;background:#fff;
  border:1.5px solid #dcebe9;border-radius:99px;padding:8px 16px;
  font:inherit;font-size:13px;font-weight:700;color:#0a726b;cursor:pointer;
  transition:border-color .15s,background .15s}
.vb-copy:hover{border-color:#0a9a8f;background:#f3faf9}
.vb-copy:focus-visible{outline:2px solid #0a9a8f;outline-offset:2px}
.vb-copy::before{content:"";width:14px;height:14px;flex:none;
  border:1.5px solid currentColor;border-radius:3px;
  box-shadow:3px -3px 0 -1.5px #fff, 3px -3px 0 0 currentColor}
.vb-copy[data-done="1"]{border-color:#0a9a8f;background:#e8f6f4}
.vb-copy[data-done="1"]::before{box-shadow:none;border:none;
  width:12px;height:7px;border-left:2px solid currentColor;
  border-bottom:2px solid currentColor;transform:rotate(-45deg);margin-bottom:3px}
section{margin:26px 0}
section h2{font-size:18.5px;padding-left:11px;border-left:4px solid #0a9a8f;margin:0 0 10px}
.idx{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:11px}
.vb-answer{margin:18px 0 6px;padding:14px 18px;border-left:5px solid #0a9a8f;border-radius:10px;background:#f1faf7}.vb-answer h2{margin:0 0 6px;font-size:18px;line-height:1.5;border:0;padding:0}.vb-answer p{margin:0;font-size:15.5px;line-height:1.8}
.vb-faq h3{font-size:16px;margin:18px 0 4px}
.vb-promo{margin:26px 0;padding:14px 16px;border:1px solid #bcecd3;border-radius:12px;background:#f1faf7}.vb-promo-h{margin:0 0 10px;font-weight:900;font-size:14.5px;color:#0a726b}.vb-promo-i{display:flex;gap:12px;align-items:center;text-decoration:none;color:inherit;padding:8px 0;border-top:1px dotted #cfe3df}.vb-promo-i:first-of-type{border-top:0}.vb-promo-i img{flex:none;width:160px;height:auto;aspect-ratio:480/252;border-radius:8px;border:1px solid #e3eaec}.vb-promo-i span{font-size:13.5px;line-height:1.5;color:#52636b}.vb-promo-i b{display:block;font-size:15px;color:#17242b;margin-bottom:2px}@media(max-width:480px){.vb-promo-i img{width:120px}}
.lcard{display:block;background:#fff;border:1px solid #dcebe9;border-radius:12px;padding:13px 15px;text-decoration:none;transition:.15s}
.lcard:hover{border-color:#0a9a8f;transform:translateY(-2px)}
.lc-m{font-size:11px;font-weight:800;color:#0a9a8f;letter-spacing:.03em;margin-bottom:3px}
.lc-t{font-weight:800;font-size:14.5px;color:#1d3038;margin-bottom:4px;line-height:1.55}
.lc-d{font-size:12.5px;color:#5f7078;line-height:1.65}
/* 索引のヘッダ。VWork の2つの意味を並べて、1段落の塊にしない */
.vb-head{margin:10px 0 30px;background:none;color:inherit;padding:0}
.vb-head .vb-eyebrow{font-size:11.5px;font-weight:800;letter-spacing:.14em;color:#0a9a8f;margin:0 0 6px}
.vb-head h1{font-size:34px;letter-spacing:.01em;margin:0 0 8px}
.vb-head .lead{font-size:19px;font-weight:800;line-height:1.5;color:#17323d;margin:0 0 12px}
.vb-head .vb-tag{font-size:14.5px;color:#5f7078;margin:0 0 18px}
.vb-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.vb-def{background:#fff;border:1px solid #dcebe9;border-radius:12px;padding:14px 16px}
.vb-def .vb-dn{font-size:13px;font-weight:800;color:#0a726b;margin-bottom:5px}
.vb-def p{font-size:13px;color:#5f7078;line-height:1.8;margin:0}
/* 見出しの間隔。前は空白が空きすぎて、何が塊なのか分からなかった */
.vb-latest,.vb-archive{margin:26px 0}
.vb-archive h2 .vb-cnt{font-size:12px;font-weight:700;color:#5f7078;background:#eef6f5;
  border-radius:99px;padding:3px 10px;margin-left:10px;vertical-align:2px}
/* 同じ大きさのカードを159個並べると壁になるので、7本目からは行で見せる */
.vb-rows{list-style:none;margin:0;padding:0;
  columns:2;column-gap:34px;column-rule:1px solid #e7f0ef}
.vb-rows li{break-inside:avoid;border-bottom:1px solid #e7f0ef}
.vb-rows a{display:flex;gap:12px;align-items:baseline;padding:9px 2px;text-decoration:none;color:#1d3038}
.vb-rows a:hover{color:#0a726b}
.vb-rows time{flex:none;font-size:11.5px;color:#8aa2a8;font-variant-numeric:tabular-nums;
  width:66px;letter-spacing:.01em}
.vb-rows .vb-rt{font-size:13.5px;line-height:1.65;font-weight:600}
.cta{background:#f3faf9;border:1px solid #dcebe9;border-radius:14px;padding:18px}
.ctarow{display:flex;flex-wrap:wrap;gap:9px;margin-top:12px}
.btn{display:inline-block;background:#0a9a8f;color:#fff;font-weight:800;font-size:13.5px;padding:10px 17px;border-radius:99px;text-decoration:none}
.btn.sub{background:#fff;color:#0a726b;border:1px solid #0a9a8f}
.btn:hover{filter:brightness(1.07)}
@media(max-width:820px){.vb-two{grid-template-columns:1fr}.vb-rows{columns:1}}
@media(max-width:640px){h1{font-size:21px}.vb-head h1{font-size:26px}
  .post{font-size:14.5px}.post h2{font-size:17px}
  .vb-rows a{flex-wrap:wrap;gap:2px}.vb-rows time{width:auto}}
.vb-top{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:24px;align-items:start}
.vb-author{background:#fff;border:1px solid #dfe8ec;border-radius:12px;padding:12px}
.vb-acards{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.vb-acard{display:flex;flex-direction:column;align-items:center;text-align:center;text-decoration:none;color:#17242b;padding:8px 4px;border-radius:10px;background:#f6f9fa}
.vb-acard img{display:block;width:84px;height:84px;object-fit:cover;border-radius:10px;border:1px solid #dfe8ec;background:#fff}
.vb-acard img.vb-akg{object-fit:contain;padding:4px;box-sizing:border-box}
.vb-arole{margin-top:6px;font-size:11px;letter-spacing:.08em;color:#5f7078}
.vb-acard b{font-size:14px;margin-top:2px}
.vb-asub{font-size:11.5px;color:#0b6fa8}
.vb-abio{font-size:13px;line-height:1.75;color:#3a4a52;margin:10px 2px}
.vb-alink{display:flex;justify-content:space-between;gap:8px;padding:8px 10px;margin-top:6px;border:1px solid #17242b;border-radius:8px;color:#17242b;text-decoration:none;font-size:13px;font-weight:700}
.vb-alink span{color:#e0831a}
.vb-book{margin-top:12px;padding-top:10px;border-top:1px dashed #dfe8ec}
.vb-subj{margin:14px 0 6px;padding:8px 12px;border-left:3px solid #9aa9b5;background:#f5f8fa;font-size:13.5px;line-height:1.7;color:#3c4a55}.vb-book .vb-subj{margin:6px 0;font-size:12px}li>span.vb-subj{display:block;margin:4px 0 6px}
.vb-bk{display:block;font-size:11px;font-weight:800;letter-spacing:.08em;color:#0a8f85;margin:0 2px 6px}
.vb-bka{display:flex;gap:12px;align-items:flex-start;text-decoration:none;color:#17242b}
.vb-bka img{width:84px;height:auto;flex:none;border:1px solid #dfe8ec;border-radius:4px;box-shadow:0 3px 10px rgba(20,38,50,.15);background:#fff}
.vb-bkb{display:flex;flex-direction:column;gap:4px;min-width:0}
.vb-bka b{font-size:14.5px;line-height:1.45}
.vb-bkp{font-size:12px;line-height:1.65;color:#4a5a61}
.vb-bkl{font-size:12.5px;font-weight:700;color:#b35c00}
.vb-bkl span{margin-left:4px}
.vb-bka:hover b{color:#b35c00}
.vb-mbook{display:none}
@media (max-width:900px){.vb-mbook{display:block;margin:4px 0 14px;padding:10px 12px;background:#fff;border:1px solid #dfe8ec;border-radius:12px}.vb-mbook .vb-book{margin-top:0;padding-top:0;border-top:0}.vb-mbook .vb-bka img{width:72px}}
.vb-social{margin:28px 0 8px;padding:16px 18px;background:#f4f8fd;border:1px solid #dbe6f3;border-radius:12px}
.vb-social h2{font-size:18px;margin:0 0 6px}
.vb-social>p{font-size:14px;line-height:1.8;margin:0 0 12px}
.vb-sbox{display:flex;gap:14px;align-items:center}
.vb-sban{flex:0 0 330px}
.vb-sban img{display:block;width:100%;height:auto;border-radius:8px}
.vb-scap{margin:0 0 6px;font-size:13.5px;font-weight:700}
.vb-giin{display:flex;flex-wrap:wrap;gap:4px}
.vb-giin img{display:block;width:34px;height:34px;border-radius:50%;object-fit:cover;border:1px solid #cfdbe8;background:#fff}
.vb-smore{margin:8px 0 0;font-size:13px}
/* 記事の上：看板を小さくして左、プロフィールを右（2026-11-27 ユーザー指示） */
.vb-ahead{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:24px;align-items:start}
.vb-ahead .vb-eyecatch{max-width:560px}
.vb-aside{position:sticky;top:12px}
.vb-aside .vb-acard img{width:72px;height:72px}
.vb-byline{margin:-6px 0 12px}
.vb-byline a{display:inline-flex;align-items:center;gap:8px;color:#3a4a52;text-decoration:none;font-size:13px;line-height:1.5}
.vb-byline img{width:28px;height:28px;border-radius:50%;object-fit:cover;border:1px solid #dfe8ec;flex:0 0 auto}
.vb-byline b{color:#17242b}
.vb-ai{margin:26px 0 8px;padding:14px 18px;border:1px solid #cfe3e1;border-radius:12px;background:#f4faf9}
.vb-ai h2{margin:0 0 6px;font-size:17px}
.vb-ai p{margin:6px 0;font-size:14px}
.vb-ai pre{margin:8px 0;padding:10px 12px;white-space:pre-wrap;word-break:break-all;background:#12232e;color:#e8f1f5;border-radius:8px;font-size:13px}
.vb-ai pre code{background:none;color:inherit;padding:0}
.vb-apost{margin:26px 0 8px}
.vb-apost .vb-author{display:grid;grid-template-columns:300px minmax(0,1fr);gap:4px 18px;align-items:start}
.vb-apost .vb-acards{grid-row:span 5}
.vb-aoffer{display:flex;gap:14px;align-items:flex-start;margin-top:12px;padding:12px;border:2px solid #0a8f85;border-radius:12px;background:#f2fbf9;color:#17242b;text-decoration:none}
.vb-aoffer img{width:96px;height:auto;flex:none;border:1px solid #dfe8ec;border-radius:6px;background:#fff}
.vb-aobody{display:flex;flex-direction:column;gap:4px;min-width:0}
.vb-aok{font-size:11px;font-weight:800;letter-spacing:.08em;color:#0a8f85}
.vb-aoffer b{font-size:16px;line-height:1.45}
.vb-aop{font-size:13px;line-height:1.75;color:#3a4a52}
.vb-aol{align-self:flex-start;margin-top:2px;padding:6px 12px;border-radius:8px;background:#0a8f85;color:#fff;font-size:13px;font-weight:700;text-decoration:none}
.vb-aols{display:flex;flex-wrap:wrap;gap:8px;margin-top:2px}
.vb-aols .vb-aol{margin-top:0}
.vb-aol2{background:#fff;color:#0a8f85;border:2px solid #0a8f85;padding:4px 10px}
.vb-aoffer a.vb-aimg{flex:none;line-height:0}
.vb-aol span{margin-left:6px}
@media (max-width:600px){.vb-aoffer{gap:10px;padding:10px}.vb-aoffer img{width:58px}.vb-aoffer b{font-size:15px}}
.vb-apost .vb-abio{margin:2px 0 4px}
@media (max-width:900px){.vb-ahead{display:block}.vb-ahead .vb-eyecatch{max-width:none}.vb-aside{display:none}.vb-top{grid-template-columns:minmax(0,1fr)}.vb-apost .vb-author{display:block}.vb-sbox{display:block}.vb-sban{display:block;margin:0 0 10px}}
</style>`

const ctaBlock = `
<section class="cta">
  <h2>読んで、自分でやるか任せるか</h2>
  <p>記事のとおりに進めて詰まったら、そこから先は任せてください。名古屋の会社です。概算見積は無料です。</p>
  <div class="ctarow">
    <a class="btn" href="${KURAGE}/vibe-oss.html?ref=exbridge-vibeblog">OSS導入・カスタマイズを頼む</a>
    <a class="btn" href="${KURAGE}/vibe-prototype.html?ref=exbridge-vibeblog">動くプロトタイプを1営業日で</a>
    <a class="btn sub" href="https://kappstore.exbridge.jp/?ref=exbridge-vibeblog">オンプレミスの業務システムを見る</a>
    <a class="btn sub" href="${SITE}/contact.php?ref=exbridge-vibeblog">人に相談する（無料・Zoom可）</a>
  </div>
  <p class="note" style="margin-top:10px">名古屋で頼むなら：<a href="${SITE}/system-kaihatsu-nagoya.html#ref=exbridge-vibeblog-cta">システム開発 名古屋（頼み方と料金）</a>　<a href="${SITE}/homepage-seisaku-nagoya.html#ref=exbridge-vibeblog-cta">ホームページ制作 名古屋</a></p>
</section>
<section class="cta" style="margin-top:12px;background:#fff">
  <h2>開発会社・IT販売の方へ</h2>
  <p>この記事に出てくるシステムは、御社の案件で売ったり、御社の製品に組み込んだりできます。ソースコードは MIT ライセンスで、御社のブランドでの販売もできます。販売手数料は、バイブプロトタイプ制作で1件9万円、バイブOSSで1件3万円（いずれも税別）、App Store の製品は本体価格の10%です。登録無料・ノルマなし。</p>
  <div class="ctarow">
    <a class="btn sub" href="${KURAGE}/reseller.html?ref=vibeblog-reseller">販売代理店の条件を見る</a>
  </div>
</section>`

// 記事の本文の途中に、AI-SNS顧問への案内をバナー付きで入れる（2026-10-23 ユーザー指示）。
// 最初は検索流入のある記事（data/vibeblog-promo.json）だけだったが、全記事に広げた。位置は3つ目の見出しの直前（見出しが少なければ本文の真ん中の段落の後）
const PROMO = new Set<string>((JSON.parse(readFileSync(path.join(root, 'data', 'vibeblog-promo.json'), 'utf8')).slugs || []) as string[])
const promoBlock = (slug: string) => {
  const r = `vibeblog-promo-${slug}`
  const item = (href: string, img: string, t: string, d: string) =>
    `<a class="vb-promo-i" href="${attr(href)}"><img src="${attr(img)}" width="480" height="252" alt="" loading="lazy" decoding="async"><span><b>${h(t)}</b>${h(d)}</span></a>`
  return `<aside class="vb-promo"><p class="vb-promo-h">SNSの発信を、問い合わせや採用につなげたい会社の方へ</p>` +
    item(`${BASE}/2026-10-23-sns-unyou-daikou-erabikata.html#ref=${r}`, `${SITE}/images/vibeblog-promo/sns-daikou-480.webp`,
      'SNS運用代行で成果が出ない4つの理由', '頼む前に確かめたい5つの質問') +
    item(`${SITE}/ai-sns-komon.html#ref=${r}`, `${SITE}/images/vibeblog-promo/ai-sns-komon-480.webp`,
      'AI-SNS顧問（X運用 × ホームページ × Webシステム）', '開発会社が、SNSから来た人が見るページまで作ります') +
    `</aside>`
}
// 2026-10-23 全記事に広げた（ユーザー「頼む立場の人が少ないページでも認知させる必要がある」）。PROMO の一覧は使わない
const PROMO_SKIP = new Set(['2026-10-23-sns-unyou-daikou-erabikata'])
// 「〇〇とは？」への直接の答えとよくある質問（2026-10-23）。scripts/vibeblog-answers.py が gemma4 で記事の本文だけから作る。
// Copilot に引用されていたのは問いに直接答えるページだった（Bing AI Performance）。毎週書き換わる日付なしのページは対象外
type Ans = { q: string; a: string; faq: { q: string; a: string }[] }
const ANSWERS = JSON.parse(existsSync(path.join(root, 'data', 'vibeblog-answers.json')) ? readFileSync(path.join(root, 'data', 'vibeblog-answers.json'), 'utf8') : '{}') as Record<string, Ans>
const hasOwnFaq = (p: Post) => /<h2[^>]*>\s*よくある質問\s*<\/h2>/.test(p.html)
// 記事の最初の画面に「答え」を置く（AI は冒頭の断定文を引用する。2026-11-04）。中身は data/vibeblog-answers.json（vibeblog-answers.py）
const answerBox = (p: Post) => { const x = ANSWERS[p.slug]; return x ? `<section class="vb-answer"><p style="margin:0 0 4px;font-size:12px;font-weight:800;color:#0a7f78;letter-spacing:.04em">この記事の答え</p><h2>${h(x.q)}</h2><p>${h(x.a)}</p></section>` : '' }
const faqBlock = (p: Post) => { const x = ANSWERS[p.slug]; return x && x.faq.length && !hasOwnFaq(p) ? `<section class="vb-faq"><h2>よくある質問</h2>${x.faq.map((f) => `<h3>${h(f.q)}</h3><p>${h(f.a)}</p>`).join('')}</section>` : '' }
// セキュリティの記事には、AI-SNS顧問の代わりに「ホームページの点検を頼む」入口を入れる（2026-11-02 ユーザー指示）。
// ブログの読者はニュースを読みに来た人で、商品や月額の顧問は一歩が大きすぎた（10/1〜11/2 で858人→問い合わせページ1人）。
// 点検の依頼は contact.php?topic=shindan（件名【点検の依頼】）。記事の題名を本文の頭に入れて、どの記事から来たかを残す
const SEC_WORDS = ['セキュリティ', '不正アクセス', '脆弱性', 'サイバー攻撃', 'ランサムウェア', '情報漏えい', '改ざん']
const isSecurityPost = (p: Post) => {
  const head = p.title + ' ' + p.topics.join(' ')
  if (SEC_WORDS.some((w) => head.includes(w))) return true
  const body = p.html.replace(/<[^>]+>/g, '')
  return SEC_WORDS.reduce((n, w) => n + body.split(w).length - 1, 0) >= 10
}
const shindanBlock = (p: Post) => {
  const r = `vibeblog-shindan-${p.slug}`
  const href = `${SITE}/contact.php?topic=shindan&subject=${encodeURIComponent(`ブログ「${p.title}」を読みました。`)}#ref=${r}`
  return `<aside class="vb-promo"><p class="vb-promo-h">御社のホームページは、大丈夫ですか</p>` +
    `<p style="margin:0 0 12px;font-size:14px;line-height:1.7;color:#52636b">ふつうの訪問者がページを開くのと同じ、外から見える範囲だけで、ホームページのセキュリティを点検します。URLを書いて送っていただければ、早めに手を入れたほうがよい点を、担当からメールでお知らせします。攻撃にあたる検査はしません。</p>` +
    `<a class="btn" style="color:#fff" href="${attr(href)}">ホームページの点検を頼む</a></aside>`
}
const withPromo = (p: Post) => {
  if (PROMO_SKIP.has(p.slug)) return p.html
  const block = isSecurityPost(p) ? shindanBlock(p) : promoBlock(p.slug)
  const parts = p.html.split(/(?=<h2[\s>])/)
  if (parts.length >= 4) return parts.slice(0, 3).join('') + block + parts.slice(3).join('')
  const ps = p.html.split(/(?<=<\/p>)/)
  const at = Math.max(1, Math.floor(ps.length / 2))
  return ps.slice(0, at).join('') + block + ps.slice(at).join('')
}

const card = (href: string, meta: string, title: string, desc: string) =>
  `<a class="lcard" href="${attr(href)}"><div class="lc-m">${h(meta)}</div>` +
  `<div class="lc-t">${h(title)}</div><div class="lc-d">${h(desc)}</div></a>`

/**
 * 記事ごとのトップ画像（note の見出し画像にあたる）。scripts/make_vibeblog_eyecatch.py が
 * exbridge_jp/images/vibeblog/<slug>.png に作り、同じ名前で exbridge.jp に置く。
 * 画像が無い記事は共通の OGP に戻す（画像を作る前にビルドしても壊れない）。
 */
const EYECATCH_DIR = '/home/kojima/work/exbridge_jp/images/vibeblog'
{
  // 無い画像だけ作る（既存は触らない）。失敗してもビルドは止めず、その記事は共通OGPに戻る
  const r = spawnSync('/usr/bin/python3', [path.join(root, 'scripts', 'make_vibeblog_eyecatch.py')], { encoding: 'utf8' })
  const last = (r.stdout || '').trim().split('\n').pop()
  console.log(r.status === 0 ? `  ${last}` : `  ！トップ画像の生成に失敗: ${(r.stderr || '').slice(-300)}`)
}
// 画像の中身が変わったら URL も変わるよう、末尾に版（中身のハッシュ8桁）を付ける。
// 同じ URL のままだと、X などは前に取った画像（題名だけの絵）を出し続ける（2026-10-16 数字の画像に替えたとき）
const eyecatch = (slug: string): string | null => {
  const f = path.join(EYECATCH_DIR, `${slug}.png`)
  if (!existsSync(f)) return null
  const v = createHash('md5').update(readFileSync(f)).digest('hex').slice(0, 8)
  return `${SITE}/images/vibeblog/${slug}.png?v=${v}`
}

/** AI が読む窓口（/vibeblog/mcp・2026-12-22）。記事の下に、つなぎ方と頼み方を出す */
const MCP_URL = `${BASE}/mcp`
const MCP_ADD = `claude mcp add --transport http vibeblog ${MCP_URL}`
function aiReadBox(p: Post): string {
  const ask = p.steps
    ? `${p.slug} の手順を読んで、私の環境で進めて`
    : `${p.slug} を読んで、うちの会社ならどう使えるか教えて`
  return `<section class="vb-ai"><h2>この記事を、お使いの AI に読ませる</h2>
<p>${p.steps
    ? 'この記事には、AI 向けの手順があります。お使いの AI（Claude Code など）をこのブログにつなぐと、AI が手順を読み、確認を取りながらお手元で進めます。'
    : 'お使いの AI（Claude Code など）をこのブログにつなぐと、AI が記事を探して本文を読み、質問に答えられます。'}</p>
<pre><code>${h(MCP_ADD)}</code></pre>
<p>つないだあとの頼み方の例：「${h(ask)}」　<a href="${MCP_URL}#ref=vibeblog-ai-${attr(p.slug)}">つなぎ方のくわしい説明</a></p>
</section>`
}

function postHtml(p: Post, idx: number): string {
  // <title> は全角32で切れる。seo_title がそれを超えていたら記事の題より短いほうを採る
  const title = fitLength(32, p.seoTitle, p.title)
  const desc = p.description || `${p.title}。株式会社エクスブリッジ（名古屋）の実務記録です。`
  const url = `${BASE}/${p.slug}.html`
  const sib = byKw.get(p.headKeyword) || []
  const rel = sib.filter((x) => x.slug !== p.slug).slice(0, 6)
  const same = p.src === 'articles' ? ossPosts : blogPosts
  const si = same.indexOf(p)
  const prev = same[si + 1]
  const next = same[si - 1]
  const img = eyecatch(p.slug)

  const ld = [{
    '@context': 'https://schema.org', '@type': 'BlogPosting', '@id': `${url}#article`,
    headline: p.title, description: desc, url, inLanguage: 'ja',
    datePublished: p.date || undefined, dateModified: lastMod(p) || undefined,
    keywords: [p.headKeyword, ...p.topics].filter(Boolean).join(', '),
    articleSection: SECTION[p.src],
    wordCount: p.chars,
    image: img ? { '@type': 'ImageObject', url: img, width: 1200, height: 630 } : undefined,
    author: { '@type': 'Person', '@id': 'https://kurage.exbridge.jp/#bittensorman', name: '小嶋篤', alternateName: 'BittensorMan',
      url: 'https://kurage.exbridge.jp/', jobTitle: '代表取締役', worksFor: { '@id': `${SITE}/#organization` },
      sameAs: ['https://x.com/xb_bittensor'] },
    publisher: { '@id': `${SITE}/#organization` },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
  }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'バイブコーディング的仕事ブログ', item: `${BASE}/` },
      ...(p.src === 'articles' ? [{ '@type': 'ListItem', position: 3, name: 'AI OSS技術解説', item: `${BASE}/oss.html` }] : []),
      { '@type': 'ListItem', position: p.src === 'articles' ? 4 : 3, name: p.title, item: url },
    ],
  }]
  // 本文に動画（<video src="….mp4" poster="…">）があれば VideoObject も出す（動画検索。2日シリーズの PV など・2026-12-06）
  {
    const vm = p.html.match(/<video\b[^>]*\bsrc="(https:\/\/[^"]+\.mp4)"[^>]*>/)
    const pm = vm ? vm[0].match(/\bposter="(https:\/\/[^"]+)"/) : null
    if (vm && pm && p.date) {
      (ld as any[]).push({ '@context': 'https://schema.org', '@type': 'VideoObject', name: p.title, description: desc,
        thumbnailUrl: pm[1], contentUrl: vm[1], uploadDate: `${p.date}T09:00:00+09:00`, inLanguage: 'ja',
        publisher: { '@id': `${SITE}/#organization` } })
    }
  }
  // 「## よくある質問」の下に「### 質問」と答えの段落が並ぶ記事は FAQPage も出す（AEO。2026-10-02）。
  // 見えている本文から組むので、構造化データと本文がずれない
  {
    const sec = p.html.split(/<h2[^>]*>\s*よくある質問\s*<\/h2>/)[1]
    if (sec) {
      const part = sec.split(/<h2[^>]*>/)[0]
      const strip = (x: string) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
      const qa: Array<{ q: string; a: string }> = []
      for (const m of part.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3|$)/g)) {
        const q = strip(m[1]); const a = strip(m[2])
        if (q && a) qa.push({ q, a })
      }
      if (qa.length >= 2) {
        (ld as unknown[]).push({ '@context': 'https://schema.org', '@type': 'FAQPage',
          mainEntity: qa.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) })
      }
    }
  }
  // 本文によくある質問が無い記事は、作った答えとよくある質問を FAQPage に入れる（画面にも同じものを出す）
  if (ANSWERS[p.slug] && !hasOwnFaq(p)) {
    const x = ANSWERS[p.slug]
    const qa = [{ q: x.q, a: x.a }, ...x.faq]
    ;(ld as unknown[]).push({ '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: qa.map((y) => ({ '@type': 'Question', name: y.q, acceptedAnswer: { '@type': 'Answer', text: y.a } })) })
  }

  const body = `
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">ホーム</a> ／ <a href="${BASE}/">バイブコーディング的仕事ブログ</a>${p.src === 'articles' ? ` ／ <a href="${BASE}/oss.html">AI OSS技術解説</a>` : ''}</nav>
<div class="vb-ahead"><div class="vb-aheadl">
${img ? `<figure class="vb-eyecatch"><img src="${attr(img)}" width="1200" height="630" alt="${attr(p.title)}" loading="eager" decoding="async"></figure>` : ''}
<h1>${h(p.title)}</h1>
<p class="meta">${p.src === 'articles' ? '<span>AI OSS技術解説</span>' : ''}${p.date ? `<span>${h(dateJa(p.date))}</span>` : ''}${p.updated && p.updated !== p.date ? `<span>${h(dateJa(p.updated))}追記</span>` : ''}<span>約${Math.round(p.chars / 400) || 1}分で読めます</span>${
    p.headKeyword ? `<span>${h(p.headKeyword)}</span>` : ''}</p>
<p class="vb-byline"><a href="https://kurage.exbridge.jp/#ref=vibeblog-byline"><img src="https://kurage.exbridge.jp/images/bittensorman-96.webp" width="96" height="96" alt="" loading="eager"><span>書いた人 <b>小嶋 篤</b>（BittensorMan）・株式会社エクスブリッジ 代表取締役</span></a></p>
${desc ? `<p class="lead">${h(desc)}</p>` : ''}
<div class="vb-share">
  <button type="button" class="vb-copy" data-copy="${attr(`${p.title}\n${url}`)}">
    <span class="vb-copy-label">タイトルとURLをコピー</span></button>
</div>
</div>
<div class="vb-aside">${authorBox(false, p.slug)}</div>
<div class="vb-mbook">${bookPick(p.slug)}</div>
</div>
${answerBox(p)}
<article class="post">${withPromo(p)}${bookLine(p.slug)}${/2days/.test(p.slug) ? '' : ai2daysPanel(`vibeblog-2days-${p.slug}`, ai2daysCategoryForText(`${p.title} ${(p.topics || []).join(' ')}`), undefined)}${faqBlock(p)}</article>
${aiReadBox(p)}
<section class="vb-apost"><h2>この記事を書いた人</h2>${authorBox(true)}</section>
${(() => {
  const ts = trackersForPost(p)
  return ts.length ? `<section>
  <h2>この話題を国会で追う（国会トラッカー）</h2>
  <p class="note">国会会議録から、だれが質問し、政府が何と答えたかを日付つきで並べています。</p>
  <div class="idx">${ts.map((t) => card(`https://xb4g.com/giin/tracker/${t.key}?ref=vibeblog-tracker-${p.slug}`, '国会トラッカー', t.name, `「${t.short || t.name}」の国会の質疑と政府の答弁`)).join('')}</div>
</section>` : ''
})()}

${(() => {
  const ls = lpsForPost(p)
  return ls.length ? `<section>
  <h2>この記事の業務を、自社の仕組みにするなら</h2>
  <p class="note">業種・業務ごとに、オープンソースを土台に社内で回す進め方と費用をまとめています。</p>
  <div class="idx">${ls.map((l) => card(`${l.url}#ref=vibeblog-lp-${p.slug}`, l.label, l.name, l.note)).join('')}</div>
</section>` : ''
})()}

${(() => {
  const ps = PAIR_PICK.get(p.slug) || []
  return ps.length ? `<section>
  <h2>業種・業務ごとに、自社用のシステムを考える</h2>
  <p class="note">業種と業務の組み合わせごとに、よくある悩み、オープンソースや当社の業務アプリでの解き方、費用をまとめています。</p>
  <div class="idx">${ps.map((x) => card(`${x.url}#ref=vibeblog-pair-${p.slug}`, x.indName, `${x.indName}の${x.gName}`, (x.pain || `${x.indName}の${x.gName}を、自社の仕組みにする進め方と費用`).slice(0, 66))).join('')}</div>
</section>` : ''
})()}

${rel.length ? `<section>
  <h2>「${h(p.headKeyword)}」の他の記事</h2>
  <div class="idx">${rel.map((r) => card(`${BASE}/${r.slug}.html`, dateJa(r.date), r.title, r.description.slice(0, 66))).join('')}</div>
</section>` : ''}

${(prev || next) ? `<section>
  <h2>前後の記事</h2>
  <div class="idx">${[next, prev].filter(Boolean).map((r) =>
    card(`${BASE}/${r!.slug}.html`, dateJa(r!.date), r!.title, r!.description.slice(0, 66))).join('')}</div>
</section>` : ''}
${ctaBlock}
</main>`
  return shell(title, desc, url, body + styles(), ld, img || undefined)
}

/**
 * 記事のキーワード検索（2026-11-22 ユーザー指示「キーワード検索できるようにできないか」）。
 * 静的なサイトなので、組み立てるときに search-index.json（題名・説明・検索キーワード・タグ・本文の見出し）を書き出し、
 * 一覧のページの検索欄に入力したときに初めて読んでその場で絞り込む。本文そのものは入れない（ファイルを軽くするため）。
 * 検索語は URL の #q= に入れる（?q= だと Google が別ページとして拾うので使わない）。
 */
// 検索の JavaScript は scripts/vibeblog-search.js に普通に書く（テンプレート文字列に入れるとバックスラッシュが消えて正規表現が壊れた）
const SEARCH_JS = await fs.readFile(path.join(root, 'scripts', 'vibeblog-search.js'), 'utf8')
const SEARCH_JS_VER = (await import('node:crypto')).createHash('sha1').update(SEARCH_JS).digest('hex').slice(0, 8)
/**
 * 経営者が読む記事のタグ（2026-12-07 ユーザー指示「経営者が読むべき記事をタグですぐ検索できるように。
 * タグをクリックしたら OGP 画像とともに記事の一覧が出るように」）。
 * 記事の frontmatter に pickup: [AI経営, AIシステム基盤・AI導入] のように書くと、そのタグに入る。
 * タグの並びは PICKUP_ORDER。ここに無い名前を書いた記事があれば、後ろに足して出す。
 * 押したときの一覧は search.js が search-index.json（m＝タグ・i＝トップ画像）から作る。URL は #tag=。
 */
const PICKUP_ORDER = ['AI経営', 'AIシステム基盤・AI導入', 'システム開発の費用', 'AI-IT顧問', '業務システムの事例', 'バイブコーディング']
function pickupChips(): string {
  const cnt = new Map<string, number>()
  for (const p of posts) for (const t of p.pickup) cnt.set(t, (cnt.get(t) || 0) + 1)
  const names = [...PICKUP_ORDER.filter((t) => cnt.has(t)), ...[...cnt.keys()].filter((t) => !PICKUP_ORDER.includes(t))]
  if (!names.length) return ''
  const all = posts.filter((p) => p.pickup.length).length
  return `<div class="vb-pick" id="vbpick"><span class="vb-pick-l">経営者が読む記事</span>` +
    `<a class="vb-chip" href="#tag=${encodeURIComponent('すべて')}" data-tag="すべて">すべて<b>${all}</b></a>` +
    names.map((t) => `<a class="vb-chip" href="#tag=${encodeURIComponent(t)}" data-tag="${attr(t)}">${h(t)}<b>${cnt.get(t)}</b></a>`).join('') + `</div>`
}
function searchUi(): string {
  return `<style>
.vb-search{margin:14px 0 6px;scroll-margin-top:170px}
.vb-search input{width:100%;box-sizing:border-box;padding:12px 14px;font-size:16px;border:2px solid #e0831a;border-radius:10px;background:#fff}
.vb-search input:focus{outline:none;border-color:#b35c00;box-shadow:0 0 0 3px rgba(224,131,26,.18)}
.vb-pick{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:12px 0 4px}
.vb-pick-l{font-size:13px;font-weight:800;color:#b35c00;margin-right:2px}
.vb-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border:1px solid #e0831a;border-radius:999px;background:#fff;color:#8a4600;font-size:13.5px;font-weight:800;text-decoration:none;line-height:1.3}
.vb-chip b{font-size:11.5px;font-weight:700;color:#a0703a;background:#fdf1df;border-radius:999px;padding:1px 7px}
.vb-chip:hover{background:#fff6ea}
.vb-chip.on{background:#e0831a;color:#fff;border-color:#e0831a}
.vb-chip.on b{background:rgba(255,255,255,.25);color:#fff}
.vb-sres .vs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;margin-top:6px}
.vb-sres a.vs-c{display:block;border:1px solid #e6dcc9;border-radius:12px;background:#fff;overflow:hidden;text-decoration:none;color:#17242b}
.vb-sres a.vs-c:hover{border-color:#e0831a;box-shadow:0 4px 14px rgba(20,38,50,.10)}
.vb-sres .vs-c img{display:block;width:100%;height:auto;aspect-ratio:1200/630;object-fit:contain;background:#f5f8f9;border-bottom:1px solid #eee5d4}
.vb-sres .vs-cb{padding:10px 12px 12px}
.vb-sres .vs-c .vs-t{font-size:14.5px}
.vb-sres .vs-x{display:inline-block;margin-left:10px;font-size:12.5px;color:#b35c00;cursor:pointer;text-decoration:underline}
@media (max-width:560px){.vb-sres .vs-grid{grid-template-columns:minmax(0,1fr)}}
.vb-sres{margin-top:8px}
.vb-sres .vs-n{font-size:13px;color:#5f7078;margin:4px 2px 8px}
.vb-sres a.vs-i{display:block;padding:10px 12px;margin:0 0 8px;border:1px solid #e6dcc9;border-radius:10px;background:#fff;text-decoration:none;color:#17242b}
.vb-sres a.vs-i:hover{border-color:#e0831a}
.vb-sres .vs-t{font-weight:800;line-height:1.5}
.vb-sres .vs-m{font-size:12px;color:#7a8a91;margin-top:2px}
.vb-sres .vs-d{font-size:13px;color:#4a5a61;margin-top:4px;line-height:1.6}
.vb-sres mark{background:#ffe59a;color:inherit;padding:0 1px;border-radius:2px}
</style>
<script src="${BASE}/search.js?v=${SEARCH_JS_VER}" defer></script>`
}

// 書いている人の紹介欄（2026-11-27 ユーザー指示「誰が書いてるかわかりにくい」。kurage.exbridge.jp のトップ右上と同じ形）
// 記事の最後の「この記事を書いた人」にだけ、AIシステム基盤×AI-IT顧問契約の提案を出す（2026-11-28 ユーザー指示「提案を拡散させたい」）。
// ブログには価格を書かない決まりなので、料金は書かずに AI-IT顧問のページへ案内する。
const KIBAN_OFFER = `<div class="vb-aoffer"><a class="vb-aimg" href="https://exbridge.jp/ai-it-komon.html#ref=vibeblog-author-kiban"><img src="https://exbridge.jp/pdf/ai-system-kiban.png" width="992" height="1404" alt="AIシステム基盤の説明資料（A4）" loading="lazy"></a><span class="vb-aobody"><span class="vb-aok">ご提案</span><b>AIシステム基盤を、AI-IT顧問契約で作りませんか</b><span class="vb-aop">Copilot・Gemini・ChatGPT を入れただけでは、業務は自動化されません。AIが受注・メール・会計などの業務システムを直接操作できる土台を、AI-IT顧問契約の中で、御社の業務に合わせて作っていきます。業務システムは1つ平均3時間で作れます。</span><span class="vb-aols"><a class="vb-aol" href="https://exbridge.jp/ai-it-komon.html#ref=vibeblog-author-kiban">AI-IT顧問契約を見る<span>→</span></a><a class="vb-aol vb-aol2" href="https://kappstore.exbridge.jp/ai-2days#ref=vibeblog-author-kiban-2days">AI業務システムを2日で作る<span>→</span></a></span></span></div>
  <a class="vb-alink" href="https://exbridge.jp/pdf/ai-system-kiban.pdf#ref=vibeblog-author-kiban" target="_blank" rel="noopener">AIシステム基盤の資料（A4・1枚・PDF）<span>→</span></a>
  <a class="vb-alink" href="https://www.exdirect.net/mind/ai-kiban#ref=vibeblog-author-book">電子書籍『AIシステム基盤の作り方』（下書きを読む・応援する）<span>→</span></a>`
// 右のプロフィール欄のおすすめ書籍（2026-12-16 ユーザー指示「おすすめ書籍として、AIシステム基盤の作り方、表紙画像付きで」）
const BOOK_PICK = `<div class="vb-book"><span class="vb-bk">おすすめ書籍</span>
  <a class="vb-bka" href="https://www.exdirect.net/mind/ai-kiban#ref=vibeblog-side-book"><img src="https://www.exdirect.net/mind/pub/ai-kiban/cover.jpg" width="960" height="1536" alt="電子書籍『AIシステム基盤の作り方』の表紙" loading="lazy"><span class="vb-bkb"><b>AIシステム基盤の作り方</b><span class="vb-bkp">AIが受注・メール・会計などの業務システムを直接操作できる土台の作り方を、当社の実例で書いた電子書籍です。</span><span class="vb-bkl">本のページを見る<span>→</span></span></span></a>
</div>`
// 実在の方を取り上げた本へのリンクのすぐ上に、了承の有無の一文（2026-12-26 利用者「ブログから書籍リンクしてるところのすぐ上にも」）。
// 文は kmind/scripts/book_subjects.php（本ごとの JSON の subject）。記事ごとに、その本への最初のリンクを含む段落・リストの上に1回だけ。
// 右のおすすめ書籍の欄にも同じ一文を出す。
var SUBJECTS: Record<string, string> | null | undefined  // var: 記事の組み立て（この行より上）から先に呼ばれる
function subjects(): Record<string, string> {
  if (SUBJECTS) return SUBJECTS
  try { SUBJECTS = JSON.parse(spawnSync('php', [path.join(process.cwd(), '..', 'kmind', 'scripts', 'book_subjects.php')], { encoding: 'utf8' }).stdout || '{}') } catch { SUBJECTS = {} }
  return SUBJECTS!
}
function subjectNotes(html: string): string {
  const S = subjects(), done = new Set<string>()
  const notes = (blk: string, tag: string) => [...blk.matchAll(/https:\/\/www\.exdirect\.net\/mind\/([a-z0-9-]+)/g)].map((m) => m[1])
    .filter((sl) => S[sl] && !done.has(sl) && (done.add(sl), true)).map((sl) => `<${tag} class="vb-subj">${h(S[sl])}</${tag}>`).join('')
  return html.replace(/<(p|ul|ol|blockquote)>[\s\S]*?<\/\1>/g, (blk, tag) => {
    // リストは項目ごとに、その項目の頭へ（本が並ぶリストで一文が重ならないように）
    if (tag === 'ul' || tag === 'ol') return blk.replace(/<li>([\s\S]*?)<\/li>/g, (li, inner) => { const x = notes(inner, 'span'); return x ? `<li>${x}${inner}</li>` : li })
    const x = notes(blk, 'p')
    return x ? x + '\n' + blk : blk
  })
}
// おすすめ書籍の欄は、記事が Mind の本の「この本のもとになった記事」に載っていればその本、ほかは上の BOOK_PICK（2026-12-22 利用者「おすすめ書籍の欄、その形で替えて」）。
// 対応は kmind/scripts/vibeblog_books.php、題名と公開かどうかは /mind/llms.txt（公開の本だけ）。取れなければ全記事 BOOK_PICK のまま。
const MIND_BOOKS: Record<string, { slug: string; feature: string }> = (() => {
  try { return JSON.parse(spawnSync('php', [path.join(process.cwd(), '..', 'kmind', 'scripts', 'vibeblog_books.php')], { encoding: 'utf8' }).stdout || '{}') } catch { return {} }
})()
const MIND_TITLES: Record<string, string> = await fetch('https://www.exdirect.net/mind/llms.txt').then((r) => r.ok ? r.text() : '').catch(() => '')
  .then((t) => Object.fromEntries([...t.matchAll(/^- \[(.+?)\]\(https:\/\/www\.exdirect\.net\/mind\/([a-z0-9-]+)\)/gm)].map((m) => [m[2], m[1]])))
const MIND_INFO: Record<string, { feature: string; seo: string }> = (() => {
  try { return JSON.parse(spawnSync('php', [path.join(process.cwd(), '..', 'kmind', 'scripts', 'vibeblog_books.php'), '--books'], { encoding: 'utf8' }).stdout || '{}') } catch { return {} }
})()
// 記事の本。対応に載っていない記事は、本文でいちばん多く紹介している本（同じ数なら先に出た本）にする（2026-12-30。
// 本の紹介記事なのに、欄だけ別の本のままの記事が140本あった）
function bookOf(slug: string): { slug: string; feature: string } | null {
  const m = MIND_BOOKS[slug]
  if (m) return m.slug !== 'ai-kiban' && MIND_TITLES[m.slug] ? m : null
  const n = new Map<string, number>()
  for (const x of (BODY.get(slug) || '').matchAll(/exdirect\.net\/mind\/([a-z0-9-]+)/g)) if (MIND_INFO[x[1]] && MIND_TITLES[x[1]] && !['ai-kiban', 'mind-vision'].includes(x[1])) n.set(x[1], (n.get(x[1]) || 0) + 1)
  const top = [...n].sort((a, b) => b[1] - a[1])[0]
  return top ? { slug: top[0], feature: MIND_INFO[top[0]].feature } : null
}
// 本文の最後に、本のページへの文字のリンクを1行。リンクの文字は検索に出す題名（無ければ本の題名）。本文に同じ本のリンクがあれば出さない（2026-12-30）
function bookLine(slug: string): string {
  const b = bookOf(slug)
  if (!b || new RegExp(`exdirect\\.net/mind/${b.slug}(?![a-z0-9-])`).test(BODY.get(slug) || '')) return ''
  const s = subjects()[b.slug]
  return `${s ? `<p class="vb-subj">${h(s)}</p>` : ''}<p class="vb-bookline">この話題の電子書籍：<a href="https://www.exdirect.net/mind/${b.slug}#ref=vibeblog-body-book-${b.slug}">${h(MIND_INFO[b.slug]?.seo || MIND_TITLES[b.slug])}</a></p>`
}
function bookPick(slug = ''): string {
  const b = bookOf(slug)
  if (!b) return BOOK_PICK
  const t = MIND_TITLES[b.slug]
  return `<div class="vb-book"><span class="vb-bk">おすすめ書籍</span>${subjects()[b.slug] ? `\n  <p class="vb-subj">${h(subjects()[b.slug])}</p>` : ''}
  <a class="vb-bka" href="https://www.exdirect.net/mind/${b.slug}#ref=vibeblog-side-book-${b.slug}"><img src="https://www.exdirect.net/mind/pub/${b.slug}/cover.jpg" width="960" height="1536" alt="${attr(`電子書籍『${t}』の表紙`)}" loading="lazy"><span class="vb-bkb"><b>${h(t)}</b>${b.feature ? `<span class="vb-bkp">${h(b.feature)}</span>` : ''}<span class="vb-bkl">本のページを見る<span>→</span></span></span></a>
</div>`
}
function authorBox(offer = false, slug = ''): string {
  return `<aside class="vb-author" aria-label="書いている人">
  <div class="vb-acards">
    <a class="vb-acard" href="https://x.com/xb_bittensor" target="_blank" rel="noopener"><img src="https://kurage.exbridge.jp/images/bittensorman.webp" width="400" height="400" alt="BittensorMan（小嶋 篤）のアイコン" loading="eager"><span class="vb-arole">書いている人</span><b>小嶋 篤</b><span class="vb-asub">BittensorMan ・ @xb_bittensor</span></a>
    <a class="vb-acard" href="https://kappstore.exbridge.jp/#ref=vibeblog-author"><img class="vb-akg" src="https://kurage.exbridge.jp/images/kurage-mascot-cutout-300.webp" width="300" height="339" alt="Kurage のマスコットキャラクター" loading="eager"><span class="vb-arole">開発しているシステム</span><b>Kurage</b><span class="vb-asub">Kurage App Store</span></a>
  </div>
  <p class="vb-abio">株式会社エクスブリッジ代表取締役。1995年から業務システムを作り、いまは名古屋で、AIとシステム開発で社会の課題を解くシステムを開発しています。AIだけが仕事する会社で、もう一度、株式上場を目指しています。このブログには、その仕事でやったこと・測ったこと・やめたことを、そのまま書いています。</p>
  <a class="vb-alink" href="https://kurage.exbridge.jp/#ref=vibeblog-author">プロフィールと開発しているシステム<span>→</span></a>
  <a class="vb-alink" href="${SITE}/profile.html#ref=vibeblog-author">運営：株式会社エクスブリッジ（名古屋・2004年設立）<span>→</span></a>
  ${offer ? KIBAN_OFFER : bookPick(slug)}
</aside>`
}

// フォロワーポータルの欄（2026-11-27 ユーザー指示：exdirect.net/supplier の部分を新着の下に）。
// 数字は手で書かず data-xb（/js/xb-stats.js が /xb_stats.php の最新値に置き換える）。顔の一覧は作るたびに social.json から。
const SOCIAL = await fetch('https://exbridge.jp/kfollowers/social.json').then((r) => r.ok ? r.json() : null).catch(() => null) as
  { account?: { followers?: number }; counts?: Record<string, number>; giin?: Array<{ name: string; sub: string; avatar: string; url: string }> } | null
function followerBox(): string {
  const c = SOCIAL?.counts || {}
  const giin = SOCIAL?.giin || []
  const n = (k: string, v?: number) => `<span data-xb="${k}">${v == null ? '' : v.toLocaleString('en-US')}</span>`
  const asof = `${new Date().getFullYear()}年${new Date().getMonth() + 1}月`
  return `<section class="vb-social">
  <h2>国会議員${n('giin', c.giin)}人がフォローする X 公式アカウント</h2>
  <p>このブログを書いている当社の X 公式アカウント <a href="https://x.com/xb_bittensor" target="_blank" rel="noopener">@xb_bittensor</a> は、2010年から運用し、フォロワー${n('x_followers', SOCIAL?.account?.followers)}人。党首・大臣を含む国会議員${n('giin', c.giin)}人、首長${n('shucho', c.shucho)}人、フォロワー1万人を超えるインフルエンサー${n('influencers', c.influencers)}人、企業${n('companies', c.companies)}社にフォローされています（<span data-xb="asof">${asof}</span>時点）。</p>
  <div class="vb-sbox">
    <a class="vb-sban" href="https://exbridge.jp/kfollowers/#ref=vibeblog-top"><img src="https://exbridge.jp/kfollowers/assets/banner.png" width="1500" height="500" alt="@xb_bittensor のフォロワーを紹介する Kurage フォロワーポータル" loading="lazy"></a>
    ${giin.length ? `<div class="vb-sbody"><p class="vb-scap">@xb_bittensor をフォローしている国会議員（${n('giin', c.giin)}人）</p>
    <div class="vb-giin">${giin.map((g) => `<a href="${attr(g.url)}" rel="nofollow noopener" target="_blank" title="${attr(`${g.name}（${g.sub}）`)}"><img src="${attr(g.avatar)}" alt="${attr(`${g.name}（${g.sub}）`)}" width="34" height="34" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.style.display='none'"></a>`).join('')}</div>
    <p class="vb-smore"><a href="https://exbridge.jp/kfollowers/#ref=vibeblog-top">Kurage フォロワーポータルで、フォローしてくださっている方々を見る</a></p></div>` : ''}
  </div>
</section>
<script defer src="/js/xb-stats.js"></script>`
}

function indexHtml(): string {
  const url = `${BASE}/`
  // ブログの題は「バイブコーディング的仕事ブログ」。VWork Blog はこの媒体の名前として
  // 他サイトのリンク集に載っているので、眉見出しに残す（2026-09-26 指示）。
  const title = fitLength(32, 'バイブコーディング的仕事ブログ｜VWork Blog', 'バイブコーディング的仕事ブログ')
  // VWork には「バイブコーディングのフレームワーク VWork」と
  // 「バイブコーディングで仕事をすること（VWork）」の2つの意味がある。
  // どちらか片方に寄せた言い方をしない。
  const desc = `AIだけが仕事する会社で、もう一度、株式上場を目指す、バイブコーディング的仕事ブログ。フレームワーク VWork と、バイブコーディングでやった仕事の解説・考察（${blogPosts.length}本）と、オープンソースのAIを動かして解説したAI OSS技術解説（${ossPosts.length}本）を公開しています。株式会社エクスブリッジ（名古屋）。`
  const ld = [{
    '@context': 'https://schema.org', '@type': 'Blog', '@id': `${url}#blog`,
    url, name: 'バイブコーディング的仕事ブログ', alternateName: 'VWork Blog',
    description: desc, inLanguage: 'ja',
    publisher: { '@id': `${SITE}/#organization` },
    blogPost: posts.slice(0, 100).map((p) => ({
      '@type': 'BlogPosting', headline: p.title, url: `${BASE}/${p.slug}.html`, datePublished: p.date || undefined,
    })),
  }]
  const lead = blogPosts.slice(0, 6)
  const rest = blogPosts.slice(6)
  const body = `
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">ホーム</a> ／ バイブコーディング的仕事ブログ</nav>

<style>.vb-head .lead{background:none;border:0;padding:0;box-shadow:none}</style>
<header class="vb-head">
<div class="vb-top">
<div class="vb-topl">
  <p class="vb-eyebrow">VWork Blog ・ 株式会社エクスブリッジ（名古屋）</p>
  <h1>バイブコーディング的仕事ブログ</h1>
  <p class="lead">AIだけが仕事する会社で、もう一度、株式上場を目指す</p>
  <p class="vb-tag">バイブコーディングでやったことを、そのまま書いています。現在 <strong>${blogPosts.length}本</strong>（ほかに AI OSS技術解説 ${ossPosts.length}本）。
    <a href="${BASE}/feed.xml" style="display:inline-block;margin-left:8px;padding:2px 10px;border:1px solid #e0831a;border-radius:999px;color:#b35c00;font-size:13px;font-weight:800;text-decoration:none;white-space:nowrap">RSS で新着を受け取る</a></p>
  <div class="vb-search" id="search">
    <input id="vbq" data-base="${BASE}" type="search" inputmode="search" autocomplete="off" aria-label="記事をキーワードで探す"
      placeholder="キーワードで記事を探す（例：相対性理論、カブアンド、OSS、補助金）">
    ${pickupChips()}
    <div id="vbr" class="vb-sres" aria-live="polite"></div>
  </div>
  <div class="vb-two">
    <div class="vb-def">
      <div class="vb-dn">VWork（フレームワーク）</div>
      <p>AIにシステムを作らせるための、当社の作り方そのもの。手順・型・ひっかかった所を書きます。</p>
    </div>
    <div class="vb-def">
      <div class="vb-dn">VWork（仕事のやり方）</div>
      <p>その作り方で実際にやった仕事の解説と考察。何を測り、何をやめたかまで書きます。</p>
    </div>
  </div>
</div>
${authorBox()}
</div>
</header>

<section class="vb-latest">
  <h2>新しい記事</h2>
  <div class="idx">${lead.map((p) =>
    card(`${BASE}/${p.slug}.html`, dateJa(p.date), p.title, p.description.slice(0, 82))).join('')}</div>
</section>

${followerBox()}

${ossPosts.length ? `<section class="vb-latest">
  <h2>AI OSS技術解説（新しい順）</h2>
  <p style="font-size:13.5px;color:#5f7078;margin:0 0 10px">オープンソースのAI・業務ソフトを、実際に動かして日本語で解説した記事です。<a href="${BASE}/oss.html">${ossPosts.length}本すべてを見る</a></p>
  <div class="idx">${ossPosts.slice(0, 6).map((p) =>
    card(`${BASE}/${p.slug}.html`, dateJa(p.date), p.title, p.description.slice(0, 82))).join('')}</div>
</section>` : ''}

<section class="vb-archive">
  <h2>これまでの記事<span class="vb-cnt">${rest.length}本</span></h2>
  <ol class="vb-rows">${rest.map((p) => `<li><a href="${BASE}/${attr(p.slug)}.html">` +
    `<time datetime="${attr(p.date)}">${h(dateDot(p.date))}</time>` +
    `<span class="vb-rt">${h(p.title)}</span></a></li>`).join('')}</ol>
</section>

${ctaBlock}
</main>${searchUi()}`
  return shell(title, desc, url, body + styles(), ld)
}

await fs.rm(distRoot, { recursive: true, force: true })
await fs.mkdir(distRoot, { recursive: true })
for (let i = 0; i < posts.length; i++) {
  await fs.writeFile(path.join(distRoot, `${posts[i].slug}.html`), hashRef(postHtml(posts[i], i)), 'utf8')
}
// 本文の画像（vwork/blog/assets/）を /vibeblog/assets/ に写す。
// これが無くて、画像入りの記事は /vibeblog/ で画像が全部404だった（2026-09-28 に発見。9/09・7/31 の記事も）。
{
  const want = new Set<string>()
  for (const p of posts) for (const m of p.html.matchAll(/\/vibeblog\/assets\/([^"'?#\s)]+)/g)) want.add(decodeURIComponent(m[1]))
  if (want.size) await fs.mkdir(path.join(distRoot, 'assets'), { recursive: true })
  for (const f of want) {
    const src = path.join(VWORK, 'blog', 'assets', f)
    if (!existsSync(src)) { console.warn(`画像が見つかりません: blog/assets/${f}`); continue }
    await fs.mkdir(path.dirname(path.join(distRoot, 'assets', f)), { recursive: true })
    await fs.copyFile(src, path.join(distRoot, 'assets', f))
  }
  console.log(`本文の画像: ${want.size}枚を assets/ へ`)
}
await fs.writeFile(path.join(distRoot, 'index.html'), hashRef(indexHtml()), 'utf8')
// 移した記事の元のURLには、移転の案内だけのページを置く（canonical は移した先）
for (const m of MOVED) {
  const body = `<main class="wrap" style="max-width:760px;margin:40px auto;padding:0 16px"><h1 style="font-size:24px;line-height:1.5">${h(m.title)}</h1>`
    + `<p>この記事は、X-Direct（株式会社エクスブリッジの工具・機械・業務用品の通販サイト）のブログに移しました。</p>`
    + `<p style="margin:24px 0"><a href="${h(m.to)}" style="display:inline-block;padding:12px 20px;background:#0a7f78;color:#fff;border-radius:8px;font-weight:700;text-decoration:none">移した先で記事を読む</a></p>`
    + `<p style="word-break:break-all;color:#555">${h(m.to)}</p><p><a href="${BASE}/">バイブコーディング的仕事ブログの記事一覧</a></p></main>`
  await fs.writeFile(path.join(distRoot, `${m.slug}.html`), shell(`${m.title}（移転しました）`, m.description, m.to, body, []), 'utf8')
}
{
  const strip = (x: string) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
  const si = posts.map((p) => ({
    s: p.slug, t: p.title, d: p.description, k: p.headKeyword || '', g: p.topics,
    h: [...p.html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map((m) => strip(m[1])).filter(Boolean).slice(0, 24),
    dt: p.date, o: p.src === 'articles' ? 1 : 0,
    ...(p.pickup.length ? { m: p.pickup, i: eyecatch(p.slug) || '' } : {}),
  }))
  await fs.writeFile(path.join(distRoot, 'search-index.json'), JSON.stringify(si), 'utf8')
  await fs.writeFile(path.join(distRoot, 'search.js'), SEARCH_JS, 'utf8')
  console.log(`検索用ファイル: ${si.length}本`)
}
// AI が読む窓口（/vibeblog/mcp）。一覧 mcp-data/index.json と、記事ごとの本文 mcp-data/<slug>.json を書き出し、PHP を写す。
// mcp-data/ は PHP だけが読む（.htaccess で外から開けない。本文の写しを検索に出さない）
{
  const dir = path.join(distRoot, 'mcp-data')
  await fs.mkdir(dir, { recursive: true })
  const strip = (x: string) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
  const idx = posts.map((p) => ({
    s: p.slug, t: p.title, d: p.description, k: p.headKeyword || '', g: [...new Set([...p.tags, ...p.pickup])],
    h: [...p.html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map((m) => strip(m[1])).filter(Boolean).slice(0, 24),
    dt: p.date, ...(p.steps ? { a: 1 } : {}),
  }))
  await fs.writeFile(path.join(dir, 'index.json'), JSON.stringify(idx), 'utf8')
  const keep = new Set(['index.json', '.htaccess'])
  for (const p of posts) {
    keep.add(`${p.slug}.json`)
    await fs.writeFile(path.join(dir, `${p.slug}.json`), JSON.stringify({ slug: p.slug, md: p.md, steps: p.steps }), 'utf8')
  }
  for (const n of await fs.readdir(dir)) if (!keep.has(n)) await fs.unlink(path.join(dir, n))
  await fs.writeFile(path.join(dir, '.htaccess'),
    '<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nOrder allow,deny\nDeny from all\n</IfModule>\n', 'utf8')
  const here = path.dirname(fileURLToPath(import.meta.url))
  for (const n of ['mcp.php', 'blog_mcp_core.php']) await fs.copyFile(path.join(here, 'vibeblog-mcp', n), path.join(distRoot, n))
  await fs.writeFile(path.join(distRoot, 'mcp-guide.html'), hashRef(mcpGuideHtml(posts.filter((p) => p.steps))), 'utf8')
  console.log(`AI が読む窓口: ${idx.length}本（手順つき ${idx.filter((x) => 'a' in x).length}本）`)
}

/** AI が読む窓口の案内（/vibeblog/mcp をブラウザで開いたとき。mcp.php がこの HTML を出す） */
function mcpGuideHtml(withSteps: Post[]): string {
  const url = MCP_URL
  const title = 'このブログを AI に読ませる（MCP）'
  const desc = 'バイブコーディング的仕事ブログは、お使いの AI（Claude Code など）から読めます。AI が記事を探して本文を読み、記事に書いた手順を、確認を取りながらお手元で進めます。つなぎ方と、AI ができることをまとめました。'
  const body = `
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">ホーム</a> ／ <a href="${BASE}/">バイブコーディング的仕事ブログ</a></nav>
<h1>${h(title)}</h1>
<div class="vb-share">
  <button type="button" class="vb-copy" data-copy="${attr(`${title}｜バイブコーディング的仕事ブログ\n${url}`)}">
    <span class="vb-copy-label">タイトルとURLをコピー</span></button>
</div>
<p class="lead">${h(desc)}</p>
<article class="post">
<h2>つなぎ方</h2>
<p>つなぐ先は次の URL です。MCP（Streamable HTTP）で、鍵は要りません。</p>
<pre><code>${h(url)}</code></pre>
<p>Claude Code なら、次の1行でつながります。</p>
<pre><code>${h(MCP_ADD)}</code></pre>
<p>ほかの AI でも、MCP のサーバーを URL で足せるものなら、同じ URL を登録すれば使えます。</p>
<h2>AI ができること</h2>
<table><thead><tr><th>道具</th><th>できること</th></tr></thead><tbody>
<tr><td><code>blog_search</code></td><td>言葉・タグ・日付で記事を探す</td></tr>
<tr><td><code>blog_read</code></td><td>記事1本の本文を読む</td></tr>
<tr><td><code>blog_steps</code></td><td>記事に書いた手順（コマンド・設定・確かめ方）だけを読む</td></tr>
</tbody></table>
<p>読むだけの窓口です。この窓口が、あなたの機械で何かを実行することはありません。</p>
<h2>頼み方の例</h2>
<ul>
<li>「ブログから、保守契約について書いた記事を探して、要点を教えて」</li>
<li>「この記事を読んで、うちの会社ならどこから始めればいいか考えて」</li>
<li>「この記事の手順を読んで、私の環境で進めて」</li>
</ul>
<h2>記事の手順を AI に進めてもらう</h2>
<p>手順として返すのは、書き手が「AI 向けの手順」として印を付けた記事だけです。昔の記事に書いたコマンドは、今は通らないものもあるので、印の無い記事は読むだけにしています。</p>
<p>手順には、何をするか、どこが変わるか、どう確かめるかを書いています。AI は進める前に内容を示して確認を取ります。進めるのはあなたの手元の AI で、決めるのはあなたです。</p>
${withSteps.length ? `<h2>AI 向けの手順がある記事</h2>
<ul>${withSteps.slice(0, 30).map((p) => `<li><a href="${BASE}/${attr(p.slug)}.html">${h(p.title)}</a></li>`).join('')}</ul>` : ''}
</article>
${ctaBlock}
</main>`
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${url}#page`, name: title, description: desc, url, inLanguage: 'ja',
    isPartOf: { '@id': `${SITE}/#website` }, publisher: { '@id': `${SITE}/#organization` } }]
  return shell(title, desc, url, body + styles(), ld)
}

/** AI OSS技術解説の一覧（/vibeblog/oss.html）。VWork Blog の一覧と混ぜない */
function ossIndexHtml(): string {
  const url = `${BASE}/oss.html`
  const title = 'AI OSS技術解説｜オープンソースのAIを動かして日本語で解説'
  const desc = `オープンソースのAI・業務ソフトを実際に動かし、日本語で導入の手順とつまずく所を解説した記事を${ossPosts.length}本まとめています。株式会社エクスブリッジ（名古屋）。`
  const ld = [{
    '@context': 'https://schema.org', '@type': 'CollectionPage', url, name: title, description: desc, inLanguage: 'ja',
    isPartOf: { '@type': 'Blog', '@id': `${BASE}/#blog` }, publisher: { '@id': `${SITE}/#organization` },
  }, {
    '@context': 'https://schema.org', '@type': 'ItemList', name: 'AI OSS技術解説', numberOfItems: ossPosts.length,
    itemListElement: ossPosts.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${BASE}/${p.slug}.html`, name: p.title })),
  }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'バイブコーディング的仕事ブログ', item: `${BASE}/` },
      { '@type': 'ListItem', position: 3, name: 'AI OSS技術解説', item: url }] }]
  const body = `
<main class="wrap">
<nav class="crumb"><a href="${SITE}/">ホーム</a> ／ <a href="${BASE}/">バイブコーディング的仕事ブログ</a> ／ AI OSS技術解説</nav>
<header class="vb-head">
  <p class="vb-eyebrow">AI OSS技術解説 ・ 株式会社エクスブリッジ（名古屋）</p>
  <h1>AI OSS技術解説</h1>
  <p class="vb-tag"><strong>AI OSS技術解説とは、</strong>オープンソースのAI・業務ソフトを当社が実際に動かし、日本語で導入の手順とつまずく所を解説した記事です。現在 <strong>${ossPosts.length}本</strong>。</p>
</header>
<section class="vb-latest">
  <h2>新しい記事</h2>
  <div class="idx">${ossPosts.slice(0, 6).map((p) => card(`${BASE}/${p.slug}.html`, dateJa(p.date), p.title, p.description.slice(0, 82))).join('')}</div>
</section>
<section class="vb-archive">
  <h2>すべての記事<span class="vb-cnt">${ossPosts.length}本</span></h2>
  <ol class="vb-rows">${ossPosts.map((p) => `<li><a href="${BASE}/${attr(p.slug)}.html">` +
    `<time datetime="${attr(p.date)}">${h(dateDot(p.date))}</time>` +
    `<span class="vb-rt">${h(p.title)}</span></a></li>`).join('')}</ol>
</section>
${ctaBlock}
</main>`
  return shell(fitLength(32, title, 'AI OSS技術解説'), desc, url, body + styles(), ld)
}
if (ossPosts.length) await fs.writeFile(path.join(distRoot, 'oss.html'), hashRef(ossIndexHtml()), 'utf8')

const sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${BASE}/</loc><lastmod>${TODAY}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>
<url><loc>${BASE}/mcp</loc><lastmod>${TODAY}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>
${ossPosts.length ? `<url><loc>${BASE}/oss.html</loc><lastmod>${ossPosts[0].date || TODAY}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>` : ''}
${posts.map((p) => `<url><loc>${BASE}/${p.slug}.html</loc><lastmod>${lastMod(p) || TODAY}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`).join('\n')}
</urlset>`
await fs.writeFile(path.join(distRoot, 'sitemap.xml'), sm, 'utf8')

// GitHub Pages 側の canonical をこちらへ向け替えるための対応表。
// 元URL（articles/ と blog/ の両方）→ /vibeblog/ の1本。
const canonMap: Record<string, string> = {}
for (const p of loaded) canonMap[`${GHP}/${p.src}/${p.slug}.html`] = `${BASE}/${p.slug}.html`
await fs.writeFile(path.join(distRoot, 'canonical-map.json'), JSON.stringify(canonMap, null, 1), 'utf8')
// GitHub Pages 側（vwork/_layouts/default.html）が canonical を向け替える記事の一覧。
// AI OSS技術解説のうち移した記事だけ。新しい解説記事を足したら、vwork を commit/push すると向け替わる（2026-10-02）
{
  const moved = loaded.filter((p) => p.src === 'articles').map((p) => p.slug).sort()
  await fs.mkdir(path.join(VWORK, '_data'), { recursive: true })
  await fs.writeFile(path.join(VWORK, '_data', 'vibeblog_moved_articles.yml'),
    '# /vibeblog/ に移した AI OSS技術解説の記事（2026-10-02〜）。canonical をあちらへ向ける。\n' +
    '# kpayload/scripts/build-vibeblog.ts が書き出す（Horizon の自動ニュースまとめは含まない）\n' +
    moved.map((x) => `- ${x}\n`).join(''), 'utf8')
}

// RSS。xb4g.com は VWork Blog の新着をRSSで拾う作りなので、移設先でも同じ口を用意する
// （無いと xb4g のブログ欄が GitHub Pages の古いURLを指したままになる）。
const rfc822 = (d: string) => (d ? new Date(`${d}T09:00:00+09:00`).toUTCString() : new Date().toUTCString())
const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>バイブコーディング的仕事ブログ</title>
<link>${BASE}/</link>
<atom:link href="${BASE}/feed.xml" rel="self" type="application/rss+xml"/>
<description>${h(`バイブコーディングのフレームワーク VWork と、バイブコーディングでやった仕事の解説・考察。株式会社エクスブリッジ（名古屋）。`)}</description>
<language>ja</language>
<lastBuildDate>${rfc822(blogPosts[0]?.date || TODAY)}</lastBuildDate>
${blogPosts.slice(0, 50).map((p) => `<item>
<title><![CDATA[${p.title}]]></title>
<link>${BASE}/${p.slug}.html</link>
<guid isPermaLink="true">${BASE}/${p.slug}.html</guid>
<pubDate>${rfc822(p.date)}</pubDate>
<description><![CDATA[${p.description}]]></description>
</item>`).join('\n')}
</channel>
</rss>`
await fs.writeFile(path.join(distRoot, 'feed.xml'), feed, 'utf8')
// 関連する記事の一覧（kurage_web/vibeblog_related.php と build-static.ts が読む。2026-11-04 AI が引用するページからブログへ内部リンクを張るため）
const related = posts.map((p) => ({ slug: p.slug, title: p.title, desc: p.description.slice(0, 120), date: p.date, src: p.src, tags: p.topics }))
await fs.writeFile(path.join(distRoot, 'related.json'), JSON.stringify(related), 'utf8')
await fs.writeFile(path.join(root, 'data', 'vibeblog-related.json'), JSON.stringify(related, null, 1), 'utf8')

const long = posts.filter((p) => visibleLength(fitLength(32, p.seoTitle, p.title)) > 32).length
console.log(`vibeblog: 記事${posts.length}ページ + index/feed/sitemap（移した記事の案内 ${MOVED.length}本）`)
console.log(`  元は${loaded.length}本。本文が同一の重複${merged.length}本を1本にまとめた`)
console.log(`  canonical-map.json: ${Object.keys(canonMap).length}件（GitHub側の向け替え用・sitemapには入れない）`)
console.log(`  titleが全角32を超えたまま: ${long}本`)
console.log(`  descriptionが空: ${posts.filter((p) => !p.description).length}本`)
process.exit(0)
