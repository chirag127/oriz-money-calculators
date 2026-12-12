// Fetches machine-readable official rates into data/*.json.
// On any failure the last good JSON is kept and the script exits non-zero.

import { X509Certificate } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import https from 'node:https'
import tls from 'node:tls'

// nsiindia.gov.in serves no intermediate certificate. Fetch it from the
// AIA URL in the leaf certificate and trust it next to the default roots.
let nsiCa
// Follow AIA "CA Issuers" links up from the leaf issuer (YE2 -> Root YE cross-sign)
// so the chain reaches a root bundled with Node.
async function nsiAgentCa() {
  if (nsiCa) return nsiCa
  const extra = []
  let url = 'http://ye2.i.lencr.org/'
  for (let i = 0; i < 4 && url; i++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) })
    if (!res.ok) throw new Error(`CA cert ${url} -> HTTP ${res.status}`)
    const cert = new X509Certificate(Buffer.from(await res.arrayBuffer()))
    extra.push(cert.toString())
    if (cert.issuer === cert.subject) break
    url = (cert.infoAccess || '').match(/CA Issuers - URI:(\S+)/)?.[1]
  }
  nsiCa = [...tls.rootCertificates, ...extra]
  return nsiCa
}
async function getNsi(url, hops = 0) {
  const ca = await nsiAgentCa()
  return new Promise((resolve, reject) => {
    const req = https.get(url, { ca, headers: { 'user-agent': UA }, timeout: 45000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops < 5) {
        res.resume()
        return resolve(getNsi(new URL(res.headers.location, url).href, hops + 1))
      }
      if (res.statusCode !== 200) {
        res.resume()
        return reject(new Error(`${url} -> HTTP ${res.statusCode}`))
      }
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (c) => {
        body += c
      })
      res.on('end', () => resolve(body))
    })
    req.on('timeout', () => req.destroy(new Error(`${url} timeout`)))
    req.on('error', reject)
  })
}

const UA = 'Mozilla/5.0 (oriz-finance data job)'
const text = (html) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')

async function get(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': UA },
    redirect: 'follow',
    signal: AbortSignal.timeout(45000),
  })
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`)
  return res.text()
}

function pct(t, label, min, max) {
  const m = t.match(new RegExp(`${label}\\s*:\\s*([0-9]+(?:\\.[0-9]+)?)\\s*%`, 'i'))
  if (!m) throw new Error(`missing ${label}`)
  const v = Number(m[1])
  if (!(v >= min && v <= max)) throw new Error(`${label}=${v} out of range`)
  return v
}

async function rbi() {
  const url = 'https://www.rbi.org.in/'
  const t = text(await get(url))
  return {
    source_url: url,
    as_of: new Date().toISOString().slice(0, 10),
    as_of_note: 'RBI home page Current Rates box on the fetch date',
    rates: {
      policy_repo_rate: pct(t, 'Policy Repo Rate', 2, 12),
      standing_deposit_facility_rate: pct(t, 'Standing Deposit Facility Rate', 2, 12),
      marginal_standing_facility_rate: pct(t, 'Marginal Standing Facility Rate', 2, 13),
      bank_rate: pct(t, 'Bank Rate', 2, 13),
      fixed_reverse_repo_rate: pct(t, 'Fixed Reverse Repo Rate', 1, 10),
      crr: pct(t, 'CRR', 0, 15),
      slr: pct(t, 'SLR', 10, 30),
    },
  }
}

// NSI "Interest Rate Since Inception" pages; the last row is the current rate.
const NSI = { ppf: 178, ssy: 179, kvp: 180, scss: 181, nsc: 182, mis: 183, rd: 184 }
const DATE = String.raw`\d{1,2}[-.]\d{1,2}[-.]\d{4}`
async function nsiOne(key, id) {
  const url = `https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=${id}`
  const t = text(await getNsi(url))
  const end = t.indexOf('Back to Top')
  if (end < 0) throw new Error(`${key}: table end not found`)
  const re = new RegExp(`(${DATE})\\s*(?:to|TO)\\s*(${DATE})\\s*([0-9]+(?:\\.[0-9]+)?)`, 'g')
  const rows = [...t.slice(0, end).matchAll(re)]
  if (!rows.length) throw new Error(`${key}: no rate rows`)
  const [, from, to, r] = rows.at(-1)
  const rate = Number(r)
  if (!(rate >= 3 && rate <= 12)) throw new Error(`${key}: rate ${rate} out of range`)
  return { rate, period_from: from, period_to: to, source_url: url }
}
async function smallSavings() {
  const schemes = {}
  for (const [k, id] of Object.entries(NSI)) schemes[k] = await nsiOne(k, id)
  return {
    source_url: 'https://www.nsiindia.gov.in/',
    as_of: schemes.ppf.period_to,
    as_of_note: 'Rates valid up to this date per NSI rate tables',
    schemes,
  }
}

let failed = 0
for (const [file, fn] of [
  ['rbi-rates.json', rbi],
  ['small-savings.json', smallSavings],
]) {
  const path = new URL(`../data/${file}`, import.meta.url)
  try {
    const data = { ...(await fn()), fetched_at: new Date().toISOString() }
    let old = null
    try {
      old = JSON.parse(await readFile(path, 'utf8'))
    } catch {}
    const strip = (o) => JSON.stringify({ ...o, fetched_at: 0, as_of: 0 })
    if (old && strip(old) === strip(data)) {
      console.log(`${file}: unchanged`)
      continue
    }
    await writeFile(path, `${JSON.stringify(data, null, 2)}\n`)
    console.log(`${file}: written`)
  } catch (e) {
    failed++
    console.error(`${file}: FAILED, kept last good file: ${e.message}`)
  }
}
process.exit(failed ? 1 : 0)
