/**
 * ニュース→2日シリーズの回の対応表（scripts/ai2days.ts の NEWS_TO_EPISODE）を、kappstore の /news（PHP）用に JSON で書き出す（2026-12-06）。
 *   npx tsx scripts/export-ai2days-news-rules.ts   → kappstore/public/kapp_2days_news_rules.json（書き出したら kappstore に送る）
 * 表を直したら、これを流して送り直す（PHP 側に語を書き写さない）。
 */
import { writeFileSync } from 'node:fs'
import { ai2daysNewsRulesForPhp } from './ai2days'
const out = '/home/kojima/work/kappstore/public/kapp_2days_news_rules.json'
writeFileSync(out, JSON.stringify(ai2daysNewsRulesForPhp(), null, 1) + '\n')
console.log('書き出し', out)
