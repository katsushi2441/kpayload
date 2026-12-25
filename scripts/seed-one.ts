/**
 * 手作りカタログ（data/oss-catalog.json）の1件だけを DB に入れ直す。
 *   npx tsx scripts/seed-one.ts <slug>
 * seed.ts は全件を入れ直すので、1件の文を直したときはこちらを使う。
 */
import 'dotenv/config'

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

import config from '../src/payload.config'
import type { OssProject } from '../src/payload-types'

const slug = process.argv[2]
if (!slug) { console.error('使い方: npx tsx scripts/seed-one.ts <slug>'); process.exit(1) }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
type SeedProject = Omit<OssProject, 'id' | 'createdAt' | 'updatedAt'>
const catalog = JSON.parse(await fs.readFile(path.join(root, 'data', 'oss-catalog.json'), 'utf8')) as SeedProject[]
const item = catalog.find((x) => String(x.slug) === slug)
if (!item) { console.error(`data/oss-catalog.json に ${slug} がありません`); process.exit(1) }
const payload = await getPayload({ config })
const existing = await payload.find({ collection: 'oss-projects', limit: 1, where: { slug: { equals: slug } } })
if (!existing.docs[0]) { console.error(`DB に ${slug} がありません（新規は seed.ts で）`); process.exit(1) }
await payload.update({ collection: 'oss-projects', id: existing.docs[0].id, data: item })
console.log(`Updated ${slug}`)
process.exit(0)
