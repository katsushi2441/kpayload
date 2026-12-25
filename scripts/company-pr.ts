// 自社の PR の欄（全トラッカー共通・2026-12-25 ユーザー「AIエージェント開発トラッカーにも、自社のサイト、サービス、mind、AIシステム基盤、もっとPRしようよ」
// 「電子書籍並べたり、AIシステム基盤のPDFのエリアとか、もっとビジュアル的にPR」「他のトラッカーにも同じようにPRして」）。
// 変わる数（価格の残り・件数）は書かない。CSS は kp- で閉じているので、どのトラッカーのページに入れても崩れない
import { SITE } from './site'

const CSS = `<style>
.kp-sec{margin:28px 0}.kp-sec h2{font-size:20px;margin:0 0 12px}
.kp-cta{background:#12202f;color:#e8f1f2;border-radius:14px;padding:18px 20px;font-size:14.5px;line-height:1.85;margin-bottom:12px}.kp-cta a{color:#7fe0d4;font-weight:800}
.kp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;margin-top:14px}
.kp-card{display:block;background:#fff;border:1px solid #d5dee8;border-left:5px solid #0a9a8f;border-radius:12px;padding:14px 16px;text-decoration:none;color:#12202f;min-width:0}.kp-card:hover{border-color:#0a9a8f}
.kp-card b{display:block;font-size:16.5px;overflow-wrap:anywhere}.kp-card i{display:block;font-style:normal;font-size:13px;color:#00687b;font-weight:800;margin:2px 0 6px}.kp-card p{margin:0;font-size:14px;line-height:1.75;color:#33414d}
.kp-note{font-size:13px;color:#5b6b78;line-height:1.7;margin:6px 0 0}
.kp-kiban{display:flex;flex-wrap:wrap;gap:20px;align-items:center;background:linear-gradient(135deg,#f2fbf9,#e6f4ff);border:2px solid #0a8f85;border-radius:16px;padding:20px;margin-bottom:16px}
.kp-kiban .pdf{flex:0 0 150px;display:block;border:1px solid #d5dee8;border-radius:8px;overflow:hidden;background:#fff;box-shadow:0 6px 18px rgba(10,60,80,.18);transform:rotate(-2deg)}.kp-kiban .pdf img{width:100%;height:auto;display:block}
.kp-kiban .tx{flex:1 1 280px;min-width:0}.kp-kiban .k{margin:0 0 4px;font-size:12px;font-weight:800;letter-spacing:.08em;color:#0a8f85}.kp-kiban h3{margin:0 0 8px;font-size:21px;line-height:1.45}.kp-kiban p{margin:0 0 12px;font-size:14.5px;line-height:1.85;color:#33414d}
.kp-btns{display:flex;flex-wrap:wrap;gap:8px}.kp-btns a{display:inline-flex;align-items:center;min-height:40px;padding:8px 16px;border-radius:999px;font-weight:800;font-size:14px;text-decoration:none;border:1px solid #0a726b;color:#0a726b;background:#fff}.kp-btns a.main{background:#0a726b;color:#fff}
.kp-shelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:14px;margin:8px 0 6px}.kp-shelf a{display:block;text-decoration:none;color:#12202f;min-width:0}
.kp-shelf img{width:100%;height:auto;aspect-ratio:5/8;object-fit:cover;border-radius:6px;border:1px solid #d5dee8;box-shadow:0 4px 12px rgba(18,32,47,.16);display:block;background:#fff;transition:transform .15s}.kp-shelf a:hover img{transform:translateY(-3px)}
.kp-shelf span{display:block;margin-top:6px;font-size:12.5px;line-height:1.5;font-weight:700;overflow-wrap:anywhere}
.kp-mindhead{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px;margin:6px 0 2px}.kp-mindhead b{font-size:17px}.kp-mindhead a{font-size:14px;font-weight:800;color:#00687b}
@media(max-width:520px){.kp-shelf{grid-template-columns:repeat(4,1fr);gap:8px}.kp-shelf span{font-size:10.5px}.kp-kiban .pdf{flex-basis:110px}}
</style>`
const DEFAULT_INTRO = 'このトラッカーは、名古屋のシステム開発会社 株式会社エクスブリッジが、AI に毎日集めさせて作っています。当社は、会社の業務をシステムにして、AI がそのシステムを読んだり書いたりできるようにする仕事をしています。'
// 当社の PR（2026-12-25 ユーザー「AIエージェント開発トラッカーにも、自社のサイト、サービス、mind、AIシステム基盤、もっとPRしようよ」）。
// 全ページ共通。変わる数（価格の残り・件数）は書かない
const PR = [
  ['AI業務システムを、エンジニアと2日でつくる', '2日(8時間)・愛知県内', '当社の業務システム1つのソースコードを土台に、御社の業務とデータに合わせて、AIから使える業務システムを目の前で一緒に開発します。作ったものはソースコードごと御社に残ります。', 'https://kappstore.exbridge.jp/ai-2days'],
  ['AI導入のお試し', '名古屋市内の会社さま', '何を作るか決まっていない段階から、現場と帳票を見せていただき、AIで作るべき業務システムをご提案します。初日のヒアリングと提案には費用をいただきません。', `${SITE}/nagoya-system-development.html`],
  ['Kurage App Store', '買い切りの業務システム', '受発注・在庫・台帳・問い合わせ管理など、当社が作った業務システムを、ソースコードつきの買い切りで販売しています。', 'https://kappstore.exbridge.jp/'],
  ['AI-IT顧問', '愛知県内の会社さま', '情報システム部門の役割を引き受け、業務のどこに AI を入れるか、どのシステムとつなぐかを一緒に決めて、導入まで進めます。', `${SITE}/ai-it-komon.html`],
  ['AIだけが仕事する会社', 'エクスブリッジのブログ', '通販の運営、システム開発、販売管理、会計まで、当社が毎日の仕事をチャットで AI に指示して回している仕組みを書いています。', `${SITE}/vibeblog/2026-12-06-ai-dake-ga-shigoto-suru-kaisha.html`],
]
const BOOKS = [  // 並べる電子書籍（AI と業務の本）。題名は Mind の本のページの題名の前半
  ['ai-kiban', 'AIシステム基盤の作り方'], ['copilot-mae', 'Copilot を入れる前に読む本'], ['gas-kikan-renkei', 'GASで社内システムはどこまで作れるのか'],
  ['it-vendor-fuman', 'ITベンダーへの不満と交渉術'], ['joho-roei-security', '情報漏えいから学ぶ情報セキュリティ'], ['genba-houtei-daichou', 'AI駆動 現場の法定台帳の始め方'],
  ['ai-jidai-content', 'AIに聞けば済む時代に、売れる電子書籍の条件'], ['it-kakumei-shiawase', 'IT革命で日本は幸せな社会になったのか'],
]
const MIND = 'https://www.exdirect.net/mind'
const KIBAN = (REF: string, ref: string) => `<div class="kp-kiban"><a class="pdf" href="${SITE}/pdf/ai-system-kiban.pdf#ref=${REF}-${ref}" target="_blank" rel="noopener"><img src="${SITE}/pdf/ai-system-kiban.png" alt="AIシステム基盤の説明資料（A4・1枚）" width="992" height="1404" loading="lazy"></a><div class="tx"><p class="k">ご提案</p><h3>AIシステム基盤を作りませんか</h3><p>Copilot・Gemini・ChatGPT を入れただけでは、業務は自動化されません。AIが受注・メール・会計などの業務システムを直接読んで、書いて、操作できる土台が要ります。話題のOSSも、その土台の部品になります。作り方を A4・1枚の資料と電子書籍にまとめました。</p><div class="kp-btns"><a class="main" href="${SITE}/pdf/ai-system-kiban.pdf#ref=${REF}-${ref}" target="_blank" rel="noopener">資料をPDFで開く（A4・1枚）</a><a href="${MIND}/ai-kiban#ref=${REF}-${ref}">電子書籍『AIシステム基盤の作り方』</a><a href="https://kappstore.exbridge.jp/ai-2days#ref=${REF}-${ref}">エンジニアと2日でつくる</a></div></div></div>`
const SHELF = (REF: string, ref: string) => `<div class="kp-mindhead"><b>AIと業務の電子書籍（X-Direct Kurage Mind）</b><a href="${MIND}/#ref=${REF}-${ref}">本をすべて見る →</a></div><div class="kp-shelf">${BOOKS.map(([b, t]) => `<a href="${MIND}/${b}#ref=${REF}-${ref}"><img src="${MIND}/pub/${b}/cover.jpg" alt="電子書籍『${t}』の表紙" width="960" height="1536" loading="lazy"><span>${t}</span></a>`).join('')}</div><p class="kp-note">AI が読める電子書籍です。購入すると届く URL を Claude Code に足すと、AI が本を読んで、本の中のシステムを入れる作業を一緒に進められます。あらゆる業種・事業の本を作り、本の中でその業種の会社を紹介しています（掲載無料）。</p>`
export const companyPr = (REF: string, ref: string, intro = DEFAULT_INTRO) => `${CSS}<section class="kp-sec"><h2>このトラッカーを作っている会社のサービス</h2><div class="kp-cta">${intro}<a href="${SITE}/contact.php#ref=${REF}-${ref}">相談する</a></div>${KIBAN(REF, ref)}${SHELF(REF, ref)}<div class="kp-grid">${PR.map(([t, k, d, u]) => `<a class="kp-card" href="${u}#ref=${REF}-${ref}"><b>${t}</b><i>${k}</i><p>${d}</p></a>`).join('')}</div></section>`

/** PHP（国会トラッカー xb4g/giin）・Python（健康トラッカー khealth）が読む書き出し。{REF} と {PAGE} を各ページで置き換える */
export const companyPrTemplate = (intro?: string) => companyPr('{REF}', '{PAGE}', intro)
