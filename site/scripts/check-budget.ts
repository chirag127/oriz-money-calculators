// Speed budget: every HTML page must load under 200 KB of gzipped JavaScript before user action.
// Counts scripts and module preloads in the HTML, Astro island component and renderer URLs, and
// every static import they pull in. Dynamic import() chunks (ECharts chart chunks, save scenario) load only
// when a tool runs, so they are not counted.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

const BUDGET_BYTES = 200 * 1024
const BASE = '/'
const dist = resolve(process.cwd(), process.argv[2] ?? 'dist')

if (!existsSync(dist)) {
  console.error('Missing dist/. Run npm run build first.')
  process.exit(1)
}

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return htmlFiles(full)
    return entry.name.endsWith('.html') ? [full] : []
  })
}

function toDistPath(url: string): string | null {
  if (!url.startsWith(BASE) || !url.endsWith('.js')) return null
  return join(dist, url.slice(BASE.length))
}

const STATIC_IMPORT = /(?:\bfrom|\bimport)\s*["'](\.{1,2}\/[^"']+\.js)["']/g
const gzipCache = new Map<string, number>()

function collect(file: string, seen: Set<string>): void {
  if (seen.has(file) || !existsSync(file)) return
  seen.add(file)
  const code = readFileSync(file, 'utf8')
  for (const match of code.matchAll(STATIC_IMPORT)) {
    const spec = match[1]
    if (spec) collect(resolve(dirname(file), spec), seen)
  }
}

function gzipSize(file: string): number {
  const cached = gzipCache.get(file)
  if (cached !== undefined) return cached
  const size = gzipSync(readFileSync(file)).byteLength
  gzipCache.set(file, size)
  return size
}

const URL_ATTR = /(?:src|href|component-url|renderer-url)="([^"]+\.js)"/g
let failed = false
const rows: string[] = []

for (const page of htmlFiles(dist)) {
  const html = readFileSync(page, 'utf8')
  const seen = new Set<string>()
  for (const match of html.matchAll(URL_ATTR)) {
    const path = match[1] ? toDistPath(match[1]) : null
    if (path) collect(path, seen)
  }
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1] ?? '')
    .filter((body) => !body.trim().startsWith('{') && !body.trim().startsWith('['))
    .join('\n')
  const inlineBytes = inline.length > 0 ? gzipSync(Buffer.from(inline)).byteLength : 0
  const total = [...seen].reduce((sum, file) => sum + gzipSize(file), inlineBytes)
  const ok = total <= BUDGET_BYTES
  if (!ok) failed = true
  rows.push(
    `${ok ? 'PASS' : 'FAIL'}  ${(total / 1024).toFixed(1).padStart(6)} KB  ${seen.size} files  ${relative(dist, page).replaceAll('\\', '/')}`,
  )
}

console.log(rows.join('\n'))
console.log(
  failed
    ? `Budget FAILED (limit ${BUDGET_BYTES / 1024} KB gzip per page)`
    : `Budget OK (limit ${BUDGET_BYTES / 1024} KB gzip per page)`,
)
process.exit(failed ? 1 : 0)
