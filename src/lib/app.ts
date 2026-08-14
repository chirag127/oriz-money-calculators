/**
 * app.ts — the client-side dashboard controller (vanilla TS island).
 * Wires the CRUD module + analysis engine to the DOM. localStorage-backed.
 * Loaded only in the browser; static content renders without it (no-JS safe).
 */
import { addHolding, addLiability, deleteHolding, deleteLiability } from './crud'
import { analyze, portfolioXirr } from './networth'
import { compactInr, inr, pct } from './format'
import { clearPortfolio, exportJson, importFile, loadPortfolio, savePortfolio } from './store'
import type { AssetClass, Holding, Liability, LiabilityKind, Portfolio } from './types'

const ASSET_CLASSES: { value: AssetClass; label: string }[] = [
  { value: 'indian-equity', label: 'Indian Equity' },
  { value: 'mutual-fund', label: 'Mutual Fund' },
  { value: 'us-equity', label: 'US Equity' },
  { value: 'gold', label: 'Gold' },
  { value: 'silver', label: 'Silver' },
  { value: 'fd', label: 'Fixed Deposit' },
  { value: 'rd', label: 'Recurring Deposit' },
  { value: 'epf', label: 'EPF' },
  { value: 'ppf', label: 'PPF' },
  { value: 'nps', label: 'NPS' },
  { value: 'savings', label: 'Savings' },
  { value: 'cash', label: 'Cash' },
  { value: 'crypto', label: 'Crypto' },
  { value: 'real-estate', label: 'Real Estate' },
  { value: 'bond', label: 'Bond' },
  { value: 'other', label: 'Other' },
]

const LIABILITY_KINDS: { value: LiabilityKind; label: string }[] = [
  { value: 'home-loan', label: 'Home Loan' },
  { value: 'personal-loan', label: 'Personal Loan' },
  { value: 'car-loan', label: 'Car Loan' },
  { value: 'education-loan', label: 'Education Loan' },
  { value: 'credit-card', label: 'Credit Card' },
  { value: 'other-loan', label: 'Other Loan' },
]

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)
const el = (tag: string, attrs: Record<string, string> = {}, text?: string) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
  if (text != null) e.textContent = text
  return e
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)

let portfolio: Portfolio = loadPortfolio()

function persist() {
  savePortfolio(portfolio)
  render()
}

function optionList(items: { value: string; label: string }[]): string {
  return items.map((i) => `<option value="${i.value}">${i.label}</option>`).join('')
}

function num(id: string): number {
  return Number.parseFloat(($(`#${id}`) as HTMLInputElement)?.value ?? '') || 0
}
function str(id: string): string {
  return ($(`#${id}`) as HTMLInputElement)?.value.trim() ?? ''
}

// ── Rendering ──────────────────────────────────────────────────────────────
function render() {
  renderSummary()
  renderAllocation()
  renderHoldings()
  renderLiabilities()
}

function stat(label: string, value: string, cls = ''): HTMLElement {
  const box = el('div', { class: 'stat' })
  box.append(el('div', { class: 'stat-label' }, label))
  box.append(el('div', { class: `stat-value num ${cls}` }, value))
  return box
}

function renderSummary() {
  const s = analyze(portfolio)
  const x = portfolioXirr(portfolio)
  const host = $('#summary')
  if (!host) return
  host.innerHTML = ''
  host.append(stat('Net worth', inr(s.netWorth), s.netWorth >= 0 ? 'gain' : 'loss'))
  host.append(stat('Total invested', inr(s.totalInvested)))
  host.append(stat('Current value', inr(s.totalCurrent)))
  host.append(stat('Liabilities', inr(s.totalLiabilities), 'loss'))
  host.append(stat('Return', `${inr(s.absoluteReturn)} · ${pct(s.returnPct)}`, s.absoluteReturn >= 0 ? 'gain' : 'loss'))
  host.append(stat('Idle cash', pct(s.idleCashPct)))
  host.append(stat('Portfolio XIRR', x == null ? '—' : pct(x)))
  host.append(stat('Holdings', String(portfolio.holdings.length)))

  const flags = $('#flags')
  if (flags) {
    flags.innerHTML = ''
    if (s.concentrationFlags.length) {
      flags.append(el('strong', {}, 'Concentration risk: '))
      flags.append(
        document.createTextNode(
          s.concentrationFlags.map((f) => `${f.name} (${pct(f.weight)})`).join(', ') + ' — single holding above 25% of assets.',
        ),
      )
      flags.hidden = false
    } else {
      flags.hidden = true
    }
  }
}

function bar(slices: { key: string; value: number; weight: number }[], host: HTMLElement) {
  host.innerHTML = ''
  if (!slices.length) {
    host.append(el('p', { class: 'muted' }, 'No holdings yet.'))
    return
  }
  const palette = ['#0f9d8c', '#2563eb', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#dc2626']
  const track = el('div', { class: 'alloc-bar', role: 'img', 'aria-label': 'Allocation by ' + (host.dataset.label ?? '') })
  slices.forEach((sl, i) => {
    const seg = el('span', { class: 'alloc-seg' })
    seg.style.width = `${(sl.weight * 100).toFixed(2)}%`
    seg.style.background = palette[i % palette.length]
    seg.title = `${sl.key}: ${pct(sl.weight)}`
    track.append(seg)
  })
  host.append(track)
  const legend = el('ul', { class: 'alloc-legend' })
  slices.forEach((sl, i) => {
    const li = el('li')
    const dot = el('span', { class: 'dot' })
    dot.style.background = palette[i % palette.length]
    li.append(dot)
    li.append(el('span', { class: 'lg-key' }, sl.key))
    li.append(el('span', { class: 'lg-val num' }, `${pct(sl.weight)} · ${compactInr(sl.value)}`))
    legend.append(li)
  })
  host.append(legend)
}

function renderAllocation() {
  const s = analyze(portfolio)
  const cat = $('#alloc-category')
  const cls = $('#alloc-class')
  const sec = $('#alloc-sector')
  const cap = $('#alloc-cap')
  if (cat) bar(s.byCategory, cat)
  if (cls) bar(s.byAssetClass, cls)
  if (sec) bar(s.bySector, sec)
  if (cap) bar(s.byMarketCap, cap)
}

function renderHoldings() {
  const s = analyze(portfolio)
  const tbody = $('#holdings-body')
  if (!tbody) return
  tbody.innerHTML = ''
  if (!portfolio.holdings.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="muted">No holdings yet. Add one below or load the sample.</td></tr>'
    return
  }
  const byId = new Map(s.holdings.map((h) => [h.id, h]))
  for (const h of portfolio.holdings) {
    const p = byId.get(h.id)!
    const tr = el('tr')
    tr.innerHTML =
      `<td>${esc(h.name)}<div class="cell-sub muted">${esc(labelFor(h.assetClass))}${h.sector ? ' · ' + esc(h.sector) : ''}</div></td>` +
      `<td class="num">${h.quantity}</td>` +
      `<td class="num">${inr(p.invested)}</td>` +
      `<td class="num">${inr(p.current)}</td>` +
      `<td class="num ${p.pnl >= 0 ? 'gain' : 'loss'}">${inr(p.pnl)}</td>` +
      `<td class="num ${p.pnl >= 0 ? 'gain' : 'loss'}">${pct(p.pnlPct)}</td>`
    const actions = el('td')
    const del = el('button', { class: 'btn btn-danger btn-sm', type: 'button' }, 'Delete')
    del.addEventListener('click', () => {
      portfolio = deleteHolding(portfolio, h.id)
      persist()
    })
    actions.append(del)
    tr.append(actions)
    tbody.append(tr)
  }
}

function renderLiabilities() {
  const tbody = $('#liabilities-body')
  if (!tbody) return
  tbody.innerHTML = ''
  if (!portfolio.liabilities.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="muted">No liabilities.</td></tr>'
    return
  }
  for (const l of portfolio.liabilities) {
    const tr = el('tr')
    tr.innerHTML =
      `<td>${esc(l.name)}<div class="cell-sub muted">${esc(labelForLiability(l.kind))}</div></td>` +
      `<td class="num loss">${inr(l.outstanding)}</td>` +
      `<td class="num">${l.emi ? inr(l.emi) : '—'}</td>`
    const actions = el('td')
    const del = el('button', { class: 'btn btn-danger btn-sm', type: 'button' }, 'Delete')
    del.addEventListener('click', () => {
      portfolio = deleteLiability(portfolio, l.id)
      persist()
    })
    actions.append(del)
    tr.append(actions)
    tbody.append(tr)
  }
}

const labelFor = (v: AssetClass) => ASSET_CLASSES.find((a) => a.value === v)?.label ?? v
const labelForLiability = (v: LiabilityKind) => LIABILITY_KINDS.find((a) => a.value === v)?.label ?? v

// ── Wiring ───────────────────────────────────────────────────────────────
function init() {
  const acSel = $('#h-assetClass') as HTMLSelectElement | null
  if (acSel) acSel.innerHTML = optionList(ASSET_CLASSES)
  const lkSel = $('#l-kind') as HTMLSelectElement | null
  if (lkSel) lkSel.innerHTML = optionList(LIABILITY_KINDS)

  $('#holding-form')?.addEventListener('submit', (e) => {
    e.preventDefault()
    const name = str('h-name')
    if (!name) return
    const data: Omit<Holding, 'id'> = {
      name,
      assetClass: acSel?.value as AssetClass,
      quantity: num('h-quantity') || 1,
      avgCost: num('h-avgCost'),
    }
    const price = num('h-currentPrice')
    if (price) data.currentPrice = price
    const sector = str('h-sector')
    if (sector) data.sector = sector
    const amfi = str('h-amfiCode')
    if (amfi) data.amfiCode = amfi
    const date = str('h-purchaseDate')
    if (date) data.purchaseDate = date
    const cap = str('h-marketCap')
    if (cap && cap !== 'na') data.marketCap = cap as Holding['marketCap']
    ;[portfolio] = addHolding(portfolio, data)
    ;($('#holding-form') as HTMLFormElement).reset()
    persist()
  })

  $('#liability-form')?.addEventListener('submit', (e) => {
    e.preventDefault()
    const name = str('l-name')
    if (!name) return
    const data: Omit<Liability, 'id'> = {
      name,
      kind: lkSel?.value as LiabilityKind,
      outstanding: num('l-outstanding'),
    }
    const emi = num('l-emi')
    if (emi) data.emi = emi
    ;[portfolio] = addLiability(portfolio, data)
    ;($('#liability-form') as HTMLFormElement).reset()
    persist()
  })

  $('#export-btn')?.addEventListener('click', () => exportJson(portfolio))

  $('#import-input')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    try {
      portfolio = await importFile(file)
      persist()
    } catch (err) {
      alert('Import failed: ' + (err as Error).message)
    }
  })

  $('#sample-btn')?.addEventListener('click', async () => {
    try {
      const res = await fetch(import.meta.env.BASE_URL + 'holdings.sample.json')
      portfolio = await importFile(new File([await res.text()], 'sample.json'))
      persist()
    } catch (err) {
      alert('Could not load sample: ' + (err as Error).message)
    }
  })

  $('#clear-btn')?.addEventListener('click', () => {
    if (confirm('Delete all holdings and liabilities from this browser? This cannot be undone.')) {
      clearPortfolio()
      portfolio = loadPortfolio()
      render()
    }
  })

  render()
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
else init()
