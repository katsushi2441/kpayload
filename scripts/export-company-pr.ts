// 自社の PR の欄（company-pr.ts）を、TypeScript で作っていないトラッカー向けに HTML で書き出す（2026-12-25）。
// 文面を直したら、これを流して各 repo に置き直す。 npx tsx scripts/export-company-pr.ts
import fs from 'node:fs'
import { companyPrTemplate } from './company-pr'
const OUT = [
  '/home/kojima/work/xb4g/giin/lib/company_pr.html',   // 国会トラッカー・政策の流れ（lib/ui.php の g_company_pr）
  '/home/kojima/work/khealth/scripts/company_pr.html', // 健康トラッカー（build_site.py の foot）
]
const html = '<!-- kpayload/scripts/company-pr.ts から書き出し（手で直さない） -->\n' + companyPrTemplate() + '\n'
for (const f of OUT) { fs.writeFileSync(f, html); console.log('書き出し', f, html.length) }
