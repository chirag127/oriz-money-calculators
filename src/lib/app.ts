/**
 * app.ts — client-side dashboard controller (vanilla TS island).
 * Wires the untouched CRUD + analysis engine to a dashboard-first, auto-fill-first UI.
 * localStorage-backed. Static hero renders without JS (no-JS safe).
 */
import { addHolding, addLiability, deleteHolding, deleteLiability, parse, updateHolding, updateLiability } from './crud'
import { analyze, portfolioXirr } from './networth'
import { compactInr, inr, pct } from './format'
import { clearPortfolio, exportJson, loadPortfolio, savePortfolio } from './store'
import { loadHistory, monthDelta, recordSnapshot } from './history'
import { area, colorize, dataTable, donut, type Slice } from './charts'
import type { AssetClass, Holding, Liability, LiabilityKind, MarketCap, Portfolio } from './types'
import type { AllocationSlice } from './networth'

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
const CASH_LIKE: AssetClass[] = ['fd', 'rd', 'epf', 'ppf', 'nps', 'savings', 'cash', 'real-estate']
const CAT_LABEL: Record<string, string> = {
  equity: 'Equity', debt: 'Debt', 'gold-silver': 'Gold & Silver', cash: 'Cash',
  crypto: 'Crypto', 'real-estate': 'Real Estate', other: 'Other',
}
const labelFor = (v: AssetClass) => ASSET_CLASSES.find((a) => a.value === v)?.label ?? v
const labelForLiability = (v: LiabilityKind) => LIABILITY_KINDS.find((a) => a.value === v)?.label ?? v

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

let portfolio: Portfolio = loadPortfolio()
let allocDim: 'category' | 'assetClass' | 'sector' | 'marketCap' = 'category'
let sortKey = ''
let sortDir: 1 | -1 = -1
const collapsedGroups = new Set<string>()

function persist(record = true) {
  savePortfolio(portfolio)
  if (record) recordSnapshot(analyze(portfolio))
  render()
}

// ── Theme toggle ────────────────────────────────────────────────────────────
function initTheme() {
  $('#theme-toggle')?.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme')
    const sysDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const isDark = cur ? cur === 'dark' : sysDark
    const next = isDark ? 'light' : 'dark'
    document.documentElement.setAttribute('data-theme', next)
    try { localStorage.setItem('nw-theme', next) } catch {}
    if (!portfolio.holdings.length && !portfolio.liabilities.length) return
    render()
  })
}

// ── Render orchestration ─────────────────────────────────────────────────────
function render() {
  const has = portfolio.holdings.length > 0 || portfolio.liabilities.length > 0
  ;($('#hero-empty') as HTMLElement).hidden = has
  ;($('#hero-data') as HTMLElement).hidden = !has
  for (const id of ['insights-sec', 'alloc-sec', 'holdings-sec', 'liab-sec', 'manage-sec']) {
    ;($(`#${id}`) as HTMLElement).hidden = !has
  }
  if (!has) return
  const s = analyze(portfolio)
  renderHero(s)
  renderInsights(s)
  renderAllocation(s)
  renderTrend(s)
  renderHoldings(s)
  renderLiabilities()
}

function renderHero(s: ReturnType<typeof analyze>) {
  const host = $('#hero-data')!
  const hist = loadHistory()
  const delta = monthDelta(hist)
  const xirr = portfolioXirr(portfolio)
  const updated = portfolio.updatedAt ? relTime(portfolio.updatedAt) : '—'
  const deltaHtml = delta
    ? `<span class="delta-chip ${delta.abs > 0 ? 'up' : delta.abs < 0 ? 'down' : 'flat'}">${delta.abs >= 0 ? '▲' : '▼'} ${inr(Math.abs(delta.abs))} · ${delta.abs >= 0 ? '+' : ''}${pct(delta.pct)} · 30d</span>`
    : hist.length <= 1
      ? `<span class="delta-chip flat">history builds as you use it</span>`
      : ''
  host.innerHTML = `
    <div>
      <p class="label">NET WORTH</p>
      <div class="display-xl mono ${s.netWorth >= 0 ? 'gain' : 'loss'} copy-nw" id="nw-number" title="Click to copy" tabindex="0" role="button" aria-label="Net worth ${inr(s.netWorth)}, click to copy">${inr(s.netWorth)}</div>
      ${deltaHtml}
      <div class="hero-asof caption">as of ${new Date(portfolio.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · NAVs ${updated}
        <button class="btn btn-ghost btn-sm" id="refresh-navs" type="button" title="Refresh mutual-fund NAVs from AMFI">⟳ Refresh</button>
      </div>
      <div class="hero-substats">
        <div><div class="ss-label">Assets</div><div class="ss-val">${compactInr(s.totalCurrent)}</div></div>
        <div><div class="ss-label">Liabilities</div><div class="ss-val loss">${compactInr(s.totalLiabilities)}</div></div>
        <div><div class="ss-label">Return</div><div class="ss-val ${s.absoluteReturn >= 0 ? 'gain' : 'loss'}">${pct(s.returnPct)}${xirr != null ? ` · XIRR ${pct(xirr)}` : ''}</div></div>
      </div>
    </div>
    <div class="hero-trend" id="hero-trend"></div>`
  // count-up on the hero number
  countUp($('#nw-number')!, s.netWorth)
  // hero trend mini chart
  const pts = hist.map((h) => ({ date: h.date, value: h.netWorth }))
  $('#hero-trend')!.innerHTML =
    area(pts.length ? pts : [{ date: new Date().toISOString().slice(0, 10), value: s.netWorth }], { w: 560, h: 170 })
  $('#nw-number')?.addEventListener('click', () => copyNw(s.netWorth))
  $('#nw-number')?.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') copyNw(s.netWorth) })
  $('#refresh-navs')?.addEventListener('click', refreshNavs)
}

function copyNw(n: number) {
  navigator.clipboard?.writeText(inr(n)).then(() => toast('Copied net worth')).catch(() => {})
}

function countUp(node: HTMLElement, target: number) {
  if (reduceMotion()) { node.textContent = inr(target); return }
  const dur = 700
  const start = performance.now()
  const from = 0
  function step(now: number) {
    const t = Math.min(1, (now - start) / dur)
    const eased = 1 - (1 - t) ** 3
    node.textContent = inr(from + (target - from) * eased)
    if (t < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

// ── Insight cards ─────────────────────────────────────────────────────────────
function renderInsights(s: ReturnType<typeof analyze>) {
  const host = $('#insights')!
  const cards: string[] = []

  // Idle cash
  const idle = s.idleCashPct
  const idleState = idle > 0.3 ? 'bad' : idle >= 0.15 ? 'warn' : 'ok'
  const idleVal = s.byCategory.find((c) => c.key === 'cash')?.value ?? 0
  cards.push(insightCard('Idle cash', pct(idle), idleState,
    `${compactInr(idleVal)} in savings/cash — ${idle > 0.3 ? 'a lot is sitting idle' : idle >= 0.15 ? 'consider deploying some' : 'healthy buffer'}.`,
    Math.min(1, idle / 0.5), 0.3 / 0.5))

  // Concentration
  const top = s.holdings.slice().sort((a, b) => b.current - a.current)[0]
  const topW = s.totalCurrent > 0 && top ? top.current / s.totalCurrent : 0
  const conc = s.concentrationFlags.length > 0
  const concState = conc ? (topW > 0.4 ? 'bad' : 'warn') : 'ok'
  cards.push(insightCard('Concentration', pct(topW), concState,
    conc ? `${esc(s.concentrationFlags[0].name)} is above the 25% single-holding threshold.` : `Top holding ${top ? esc(top.name) : '—'} is under the 25% threshold.`,
    Math.min(1, topW), 0.25))

  // Debt-to-asset
  const dta = s.totalCurrent > 0 ? s.totalLiabilities / s.totalCurrent : 0
  const dtaState = dta > 0.6 ? 'bad' : dta >= 0.4 ? 'warn' : 'ok'
  cards.push(insightCard('Debt-to-asset', pct(dta), dtaState,
    s.totalLiabilities === 0 ? 'No liabilities — you owe nothing.' : `${compactInr(s.totalLiabilities)} owed against ${compactInr(s.totalCurrent)} of assets.`,
    Math.min(1, dta), 0.4))

  host.innerHTML = cards.join('')
}

function insightCard(label: string, value: string, state: 'ok' | 'warn' | 'bad', desc: string, frac: number, threshold: number): string {
  const pillCls = state === 'ok' ? 'ok' : state === 'warn' ? 'warn' : 'bad'
  const pillTxt = state === 'ok' ? 'OK' : state === 'warn' ? 'Watch' : 'High'
  return `<div class="card insight">
    <div class="in-head"><span class="label">${label}</span><span class="pill ${pillCls}">${pillTxt}</span></div>
    <div class="in-val">${value}</div>
    <div class="meter ${state === 'ok' ? '' : state}"><span style="width:${(frac * 100).toFixed(1)}%"></span><span class="tick" style="left:${(threshold * 100).toFixed(1)}%"></span></div>
    <div class="in-desc">${desc}</div>
  </div>`
}

// ── Allocation ─────────────────────────────────────────────────────────────────
function slicesFor(s: ReturnType<typeof analyze>): AllocationSlice[] {
  switch (allocDim) {
    case 'assetClass': return s.byAssetClass
    case 'sector': return s.bySector
    case 'marketCap': return s.byMarketCap
    default: return s.byCategory
  }
}
function keyLabel(k: string): string {
  if (allocDim === 'category') return CAT_LABEL[k] ?? k
  if (allocDim === 'assetClass') return labelFor(k as AssetClass)
  if (allocDim === 'marketCap') return k === 'na' ? 'Untagged' : k[0].toUpperCase() + k.slice(1) + ' cap'
  return k
}

function renderAllocation(s: ReturnType<typeof analyze>) {
  const raw = slicesFor(s)
  // roll slices <2% into "Other"
  const big = raw.filter((r) => r.weight >= 0.02)
  const small = raw.filter((r) => r.weight < 0.02)
  const merged: AllocationSlice[] = [...big]
  if (small.length) {
    const v = small.reduce((a, b) => a + b.value, 0)
    const w = small.reduce((a, b) => a + b.weight, 0)
    merged.push({ key: 'Other', value: v, weight: w })
  }
  const colored: Slice[] = colorize(merged).map((m) => ({ key: m.key, value: m.value, weight: m.weight, color: m.color }))

  $('#donut')!.innerHTML =
    donut(colored, { size: 220 }) +
    dataTable(`Allocation by ${allocDim}`, ['Segment', 'Weight'], colored.map((c) => [keyLabel(c.key), pct(c.weight)]))

  const leader = colored[0]
  const legend = $('#alloc-legend')!
  legend.innerHTML = colored
    .map((c, i) => `<li data-i="${i}"><span class="dot" style="background:${c.color}"></span><span class="lg-key">${esc(keyLabel(c.key))}</span><span class="lg-val">${pct(c.weight)} · ${compactInr(c.value)}</span></li>`)
    .join('')
  // legend ↔ arc highlight
  const arcs = $('#donut')!.querySelectorAll<SVGPathElement>('.arc')
  legend.querySelectorAll<HTMLLIElement>('li').forEach((li, i) => {
    const on = () => { li.classList.add('active'); arcs.forEach((a, j) => a.classList.toggle('dim', j !== i)) }
    const off = () => { li.classList.remove('active'); arcs.forEach((a) => a.classList.remove('dim')) }
    li.addEventListener('mouseenter', on); li.addEventListener('mouseleave', off)
    li.tabIndex = 0; li.addEventListener('focus', on); li.addEventListener('blur', off)
  })
  void leader
}

// ── Trend ───────────────────────────────────────────────────────────────────
function renderTrend(s: ReturnType<typeof analyze>) {
  const hist = loadHistory()
  const pts = hist.map((h) => ({ date: h.date, value: h.netWorth }))
  const host = $('#trend-chart')!
  if (pts.length <= 1) {
    host.innerHTML =
      area(pts.length ? pts : [{ date: new Date().toISOString().slice(0, 10), value: s.netWorth }], { w: 640, h: 220 })
    $('#trend-caption')!.textContent = 'History builds as you use it — one point per day.'
  } else {
    host.innerHTML = area(pts, { w: 640, h: 220 }) +
      dataTable('Net worth history', ['Date', 'Net worth'], pts.slice(-30).map((p) => [p.date, inr(p.value)]))
    $('#trend-caption')!.textContent = `${pts.length} days tracked`
  }
}

// ── Holdings table + mobile cards ─────────────────────────────────────────────
function renderHoldings(s: ReturnType<typeof analyze>) {
  const pnlById = new Map(s.holdings.map((h) => [h.id, h]))
  const maxAbs = Math.max(1, ...s.holdings.map((h) => Math.abs(h.pnl)))
  const rows = portfolio.holdings.map((h) => ({ h, p: pnlById.get(h.id)! }))

  if (sortKey) {
    rows.sort((a, b) => {
      const av = sortKey === 'name' ? a.h.name.toLowerCase() : (a.p as unknown as Record<string, number>)[sortKey] ?? (a.h as unknown as Record<string, number>)[sortKey] ?? 0
      const bv = sortKey === 'name' ? b.h.name.toLowerCase() : (b.p as unknown as Record<string, number>)[sortKey] ?? (b.h as unknown as Record<string, number>)[sortKey] ?? 0
      return av < bv ? -sortDir : av > bv ? sortDir : 0
    })
  }

  const tbody = $('#holdings-body')!
  tbody.innerHTML = ''
  if (!sortKey) {
    // grouped by category with subtotals
    const groups = new Map<string, typeof rows>()
    for (const r of rows) {
      const c = r.p.category
      if (!groups.has(c)) groups.set(c, [])
      groups.get(c)!.push(r)
    }
    const ordered = [...groups.entries()].sort((a, b) =>
      b[1].reduce((s2, r) => s2 + r.p.current, 0) - a[1].reduce((s2, r) => s2 + r.p.current, 0))
    for (const [cat, grp] of ordered) {
      const subtotal = grp.reduce((s2, r) => s2 + r.p.current, 0)
      const collapsed = collapsedGroups.has(cat)
      const gh = document.createElement('tr')
      gh.className = 'group-head'
      gh.innerHTML = `<td colspan="6">${collapsed ? '▸' : '▾'} ${esc(CAT_LABEL[cat] ?? cat)} <span class="g-total">· ${grp.length} · ${compactInr(subtotal)}</span></td><td></td>`
      gh.addEventListener('click', () => { collapsed ? collapsedGroups.delete(cat) : collapsedGroups.add(cat); render() })
      tbody.append(gh)
      if (!collapsed) for (const r of grp) tbody.append(holdingRow(r.h, r.p, maxAbs))
    }
  } else {
    for (const r of rows) tbody.append(holdingRow(r.h, r.p, maxAbs))
  }

  // sortable header aria
  $('#holdings-table')!.querySelectorAll<HTMLElement>('th.sortable').forEach((th) => {
    const k = th.dataset.sort!
    th.setAttribute('aria-sort', sortKey === k ? (sortDir === 1 ? 'ascending' : 'descending') : 'none')
    const arrow = th.querySelector('.arrow')!
    arrow.textContent = sortKey === k ? (sortDir === 1 ? '↑' : '↓') : '↕'
  })

  // mobile cards
  const cardHost = $('#holdings-cards')!
  cardHost.innerHTML = rows.map(({ h, p }) => `
    <div class="h-card">
      <div class="h-top"><span class="h-name">${esc(h.name)}</span><span class="num ${p.pnl >= 0 ? 'gain' : 'loss'}">${inr(p.pnl)} · ${pct(p.pnlPct)}</span></div>
      <div class="h-sub">${esc(labelFor(h.assetClass))}${h.sector ? ' · ' + esc(h.sector) : ''}</div>
      <div class="h-nums"><span>Invested ${compactInr(p.invested)}</span><span>Current ${compactInr(p.current)}</span></div>
    </div>`).join('')
}

function holdingRow(h: Holding, p: { invested: number; current: number; pnl: number; pnlPct: number }, maxAbs: number): HTMLTableRowElement {
  const tr = document.createElement('tr')
  const barW = (Math.abs(p.pnl) / maxAbs) * 100
  const stale = isStale(h)
  tr.innerHTML =
    `<td>${esc(h.name)}${stale ? '<span class="stale-chip" title="Price older than 7 days">stale</span>' : ''}<div class="cell-sub muted">${esc(labelFor(h.assetClass))}${h.sector ? ' · ' + esc(h.sector) : ''}</div></td>` +
    `<td class="num">${trimNum(h.quantity)}</td>` +
    `<td class="num">${inr(p.invested)}</td>` +
    `<td class="num">${inr(p.current)}</td>` +
    `<td class="num ${p.pnl >= 0 ? 'gain' : 'loss'}"><span class="pnl-cell">${inr(p.pnl)}<span class="pnl-bar ${p.pnl >= 0 ? 'gain' : 'loss'}"><span style="width:${barW.toFixed(0)}%"></span></span></span></td>` +
    `<td class="num ${p.pnl >= 0 ? 'gain' : 'loss'}">${pct(p.pnlPct)}</td>`
  const actions = document.createElement('td')
  actions.append(rowMenu(
    () => openHoldingDrawer(h),
    () => softDeleteHolding(h),
  ))
  tr.append(actions)
  return tr
}

function rowMenu(onEdit: () => void, onDelete: () => void): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = 'row-menu'
  const btn = document.createElement('button')
  btn.className = 'row-menu-btn'
  btn.type = 'button'
  btn.setAttribute('aria-haspopup', 'true')
  btn.setAttribute('aria-label', 'Row actions')
  btn.textContent = '⋯'
  const pop = document.createElement('div')
  pop.className = 'row-menu-pop'
  pop.hidden = true
  const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Edit'
  const del = document.createElement('button'); del.type = 'button'; del.className = 'danger'; del.textContent = 'Delete'
  edit.addEventListener('click', () => { pop.hidden = true; onEdit() })
  del.addEventListener('click', () => { pop.hidden = true; onDelete() })
  pop.append(edit, del)
  btn.addEventListener('click', (e) => {
    e.stopPropagation()
    document.querySelectorAll('.row-menu-pop').forEach((p) => { if (p !== pop) (p as HTMLElement).hidden = true })
    pop.hidden = !pop.hidden
  })
  document.addEventListener('click', () => { pop.hidden = true }, { capture: true })
  wrap.append(btn, pop)
  return wrap
}

// ── Liabilities ────────────────────────────────────────────────────────────────
function renderLiabilities() {
  const host = $('#liab-host')!
  if (!portfolio.liabilities.length) {
    host.innerHTML = `<div class="card empty-state">
      <svg class="es-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
      <p>No liabilities — nice. Add one if you have a loan or card balance.</p>
      <button class="btn btn-sm" id="empty-add-liab" type="button">＋ Add liability</button>
    </div>`
    $('#empty-add-liab')?.addEventListener('click', () => openLiabilityDrawer())
    return
  }
  const totalOwed = portfolio.liabilities.reduce((s, l) => s + l.outstanding, 0)
  const totalEmi = portfolio.liabilities.reduce((s, l) => s + (l.emi ?? 0), 0)
  const rows = portfolio.liabilities.map((l) => {
    const menu = document.createElement('span')
    return { l, menu }
  })
  host.innerHTML = `<div class="card table-card"><table class="ledger">
    <caption class="sr-only">Your liabilities with outstanding balance, rate and EMI</caption>
    <thead><tr><th>Liability</th><th class="num">Outstanding</th><th class="num">Rate</th><th class="num">EMI</th><th aria-label="Actions"></th></tr></thead>
    <tbody id="liab-body"></tbody>
    <tfoot><tr><td>Total owed</td><td class="num loss">${inr(totalOwed)}</td><td></td><td class="num">${totalEmi ? inr(totalEmi) : '—'}</td><td></td></tr></tfoot>
  </table></div>`
  const tbody = $('#liab-body')!
  for (const { l } of rows) {
    const tr = document.createElement('tr')
    tr.innerHTML =
      `<td>${esc(l.name)}<div class="cell-sub muted">${esc(labelForLiability(l.kind))}</div></td>` +
      `<td class="num loss">${inr(l.outstanding)}</td>` +
      `<td class="num">${l.rate != null ? pct(l.rate) : '—'}</td>` +
      `<td class="num">${l.emi ? inr(l.emi) : '—'}</td>`
    const actions = document.createElement('td')
    actions.append(rowMenu(() => openLiabilityDrawer(l), () => softDeleteLiability(l)))
    tr.append(actions)
    tbody.append(tr)
  }
}

// ── Soft delete with undo ────────────────────────────────────────────────────
function softDeleteHolding(h: Holding) {
  const before = portfolio
  portfolio = deleteHolding(portfolio, h.id)
  persist()
  toast(`Deleted ${h.name}`, () => { portfolio = before; persist() })
}
function softDeleteLiability(l: Liability) {
  const before = portfolio
  portfolio = deleteLiability(portfolio, l.id)
  persist()
  toast(`Deleted ${l.name}`, () => { portfolio = before; persist() })
}

// ── Toasts ────────────────────────────────────────────────────────────────────
function toast(msg: string, undo?: () => void) {
  const host = $('#toasts')!
  const t = document.createElement('div')
  t.className = 'toast'
  t.innerHTML = `<span class="toast-msg">${esc(msg)}</span>`
  if (undo) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'
    b.addEventListener('click', () => { undo(); t.remove() })
    t.append(b)
  }
  host.append(t)
  setTimeout(() => t.remove(), undo ? 6000 : 2500)
}

// ── Drawer (add/edit holding & liability, import) ────────────────────────────
let drawerReturnFocus: HTMLElement | null = null
function openDrawer(title: string, bodyHtml: string, footHtml: string, onOpen?: () => void) {
  drawerReturnFocus = (document.activeElement as HTMLElement) ?? null
  $('#drawer-title')!.textContent = title
  $('#drawer-body')!.innerHTML = bodyHtml
  $('#drawer-foot')!.innerHTML = footHtml
  const scrim = $('#scrim')!, drawer = $('#drawer')!
  scrim.hidden = false; drawer.hidden = false
  requestAnimationFrame(() => { scrim.classList.add('open'); drawer.classList.add('open') })
  onOpen?.()
  const first = drawer.querySelector<HTMLElement>('input,select,textarea,button')
  first?.focus()
}
function closeDrawer() {
  const scrim = $('#scrim')!, drawer = $('#drawer')!
  scrim.classList.remove('open'); drawer.classList.remove('open')
  setTimeout(() => { scrim.hidden = true; drawer.hidden = true }, 200)
  drawerReturnFocus?.focus()
}

const optList = (items: { value: string; label: string }[], sel?: string) =>
  items.map((i) => `<option value="${i.value}"${i.value === sel ? ' selected' : ''}>${i.label}</option>`).join('')

function holdingFormHtml(h?: Holding): string {
  const cap = h?.marketCap ?? 'na'
  return `<form id="h-form">
    <div class="fields">
      <label class="full">Name<input id="f-name" required value="${h ? esc(h.name) : ''}" placeholder="HDFC Bank"/></label>
      <label>Asset class<select id="f-class">${optList(ASSET_CLASSES, h?.assetClass)}</select></label>
      <label>Quantity<input id="f-qty" type="number" step="any" value="${h ? h.quantity : ''}" placeholder="10"/></label>
      <label>Avg cost / unit (₹)<input id="f-avg" type="number" step="any" value="${h ? h.avgCost : ''}" placeholder="1500"/></label>
      <label>Current price / unit (₹)<input id="f-cur" type="number" step="any" value="${h?.currentPrice ?? ''}" placeholder="optional"/></label>
    </div>
    <details class="disclosure">
      <summary>More details</summary>
      <div class="fields">
        <label>Sector<input id="f-sector" value="${h?.sector ? esc(h.sector) : ''}" placeholder="Financials"/></label>
        <label>Market cap<select id="f-cap"><option value="na"${cap === 'na' ? ' selected' : ''}>—</option><option value="large"${cap === 'large' ? ' selected' : ''}>Large</option><option value="mid"${cap === 'mid' ? ' selected' : ''}>Mid</option><option value="small"${cap === 'small' ? ' selected' : ''}>Small</option></select></label>
        <label>AMFI code<input id="f-amfi" value="${h?.amfiCode ?? ''}" placeholder="122639"/><span class="field-hint">enables NAV auto-refresh</span></label>
        <label>Purchase date<input id="f-date" type="date" value="${h?.purchaseDate ?? ''}"/><span class="field-hint">enables XIRR</span></label>
        <label class="full">Note<textarea id="f-note" placeholder="optional">${h?.note ? esc(h.note) : ''}</textarea></label>
      </div>
    </details>
    <p class="form-err" id="f-err"></p>
  </form>`
}

function readHoldingForm(): Omit<Holding, 'id'> | null {
  const name = ($('#f-name') as HTMLInputElement).value.trim()
  const err = $('#f-err')!
  if (!name) { err.textContent = 'Name is required.'; err.classList.add('show'); return null }
  const assetClass = ($('#f-class') as HTMLSelectElement).value as AssetClass
  const isCashLike = CASH_LIKE.includes(assetClass)
  const qty = Number.parseFloat(($('#f-qty') as HTMLInputElement).value) || (isCashLike ? 1 : 0)
  const data: Omit<Holding, 'id'> = { name, assetClass, quantity: qty, avgCost: Number.parseFloat(($('#f-avg') as HTMLInputElement).value) || 0 }
  const cur = Number.parseFloat(($('#f-cur') as HTMLInputElement).value)
  if (Number.isFinite(cur)) data.currentPrice = cur
  const sector = ($('#f-sector') as HTMLInputElement)?.value.trim()
  if (sector) data.sector = sector
  const cap = ($('#f-cap') as HTMLSelectElement)?.value
  if (cap && cap !== 'na') data.marketCap = cap as MarketCap
  const amfi = ($('#f-amfi') as HTMLInputElement)?.value.trim()
  if (amfi) data.amfiCode = amfi
  const date = ($('#f-date') as HTMLInputElement)?.value
  if (date) data.purchaseDate = date
  const note = ($('#f-note') as HTMLTextAreaElement)?.value.trim()
  if (note) data.note = note
  err.classList.remove('show')
  return data
}

function openHoldingDrawer(h?: Holding) {
  const editing = !!h
  openDrawer(
    editing ? 'Edit holding' : 'Add holding',
    holdingFormHtml(h),
    `<button class="btn" id="d-cancel" type="button">Cancel</button>` +
      (editing ? '' : `<button class="btn" id="d-save-add" type="button">Save &amp; add another</button>`) +
      `<button class="btn btn-primary" id="d-save" type="button">Save</button>`,
    () => {
      const acSel = $('#f-class') as HTMLSelectElement
      const applyClassFields = () => {
        const isCashLike = CASH_LIKE.includes(acSel.value as AssetClass)
        const qtyLabel = ($('#f-qty') as HTMLInputElement).closest('label')!
        const avgLabel = ($('#f-avg') as HTMLInputElement).closest('label')!
        qtyLabel.style.display = isCashLike ? 'none' : ''
        avgLabel.firstChild!.textContent = isCashLike ? 'Amount (₹)' : 'Avg cost / unit (₹)'
      }
      acSel.addEventListener('change', applyClassFields)
      applyClassFields()
      const save = (again: boolean) => {
        const data = readHoldingForm()
        if (!data) return
        if (editing) { portfolio = updateHolding(portfolio, h!.id, data); persist(); toast(`Updated ${data.name}`); closeDrawer(); return }
        ;[portfolio] = addHolding(portfolio, data)
        persist(); toast(`Added ${data.name}`)
        if (again) { ($('#h-form') as HTMLFormElement).reset(); ($('#f-name') as HTMLInputElement).focus() }
        else closeDrawer()
      }
      $('#d-save')?.addEventListener('click', () => save(false))
      $('#d-save-add')?.addEventListener('click', () => save(true))
      $('#d-cancel')?.addEventListener('click', closeDrawer)
      $('#h-form')?.addEventListener('keydown', (e) => {
        const ke = e as KeyboardEvent
        if ((ke.metaKey || ke.ctrlKey) && ke.key === 'Enter') { e.preventDefault(); save(false) }
      })
    },
  )
}

function openLiabilityDrawer(l?: Liability) {
  const editing = !!l
  openDrawer(
    editing ? 'Edit liability' : 'Add liability',
    `<form id="l-form"><div class="fields">
      <label class="full">Name<input id="lf-name" required value="${l ? esc(l.name) : ''}" placeholder="Home Loan"/></label>
      <label>Kind<select id="lf-kind">${optList(LIABILITY_KINDS, l?.kind)}</select></label>
      <label>Outstanding (₹)<input id="lf-out" type="number" step="any" value="${l ? l.outstanding : ''}" placeholder="3000000"/></label>
      <label>Rate (%)<input id="lf-rate" type="number" step="any" value="${l?.rate != null ? (l.rate * 100) : ''}" placeholder="8.5"/></label>
      <label>EMI (₹)<input id="lf-emi" type="number" step="any" value="${l?.emi ?? ''}" placeholder="optional"/></label>
    </div><p class="form-err" id="lf-err"></p></form>`,
    `<button class="btn" id="d-cancel" type="button">Cancel</button><button class="btn btn-primary" id="d-save" type="button">Save</button>`,
    () => {
      const save = () => {
        const name = ($('#lf-name') as HTMLInputElement).value.trim()
        const err = $('#lf-err')!
        if (!name) { err.textContent = 'Name is required.'; err.classList.add('show'); return }
        const data: Omit<Liability, 'id'> = {
          name, kind: ($('#lf-kind') as HTMLSelectElement).value as LiabilityKind,
          outstanding: Number.parseFloat(($('#lf-out') as HTMLInputElement).value) || 0,
        }
        const rate = Number.parseFloat(($('#lf-rate') as HTMLInputElement).value)
        if (Number.isFinite(rate)) data.rate = rate / 100
        const emi = Number.parseFloat(($('#lf-emi') as HTMLInputElement).value)
        if (Number.isFinite(emi)) data.emi = emi
        if (editing) { portfolio = updateLiability(portfolio, l!.id, data); toast(`Updated ${name}`) }
        else { ;[portfolio] = addLiability(portfolio, data); toast(`Added ${name}`) }
        persist(); closeDrawer()
      }
      $('#d-save')?.addEventListener('click', save)
      $('#d-cancel')?.addEventListener('click', closeDrawer)
      $('#l-form')?.addEventListener('keydown', (e) => {
        const ke = e as KeyboardEvent
        if ((ke.metaKey || ke.ctrlKey) && ke.key === 'Enter') { e.preventDefault(); save() }
      })
    },
  )
}

// ── Import: CAS (local flow) ──────────────────────────────────────────────────
function openCasDrawer() {
  openDrawer(
    'Import from CAS statement',
    `<div class="dropzone" id="cas-dz" tabindex="0" role="button" aria-label="Drop or browse a CAS holdings JSON">
       <svg class="dz-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 21h14"/></svg>
       <div><strong>Drop the CAS holdings JSON here</strong><br/>or click to browse</div>
       <input id="cas-file" type="file" accept="application/json,.json" hidden/>
     </div>
     <div class="import-note">
       <strong>The CAS PDF stays on your machine.</strong> Run the local parser once, then drop its JSON here:
       <pre class="mono" style="white-space:pre-wrap;margin:.5rem 0 0">pip install casparser
python scripts/import_cas.py cas.pdf -p YOURPAN -o cas.json</pre>
       <span class="caption">Supports CAMS/KFintech &amp; NSDL/CDSL CAS. The PDF is never uploaded anywhere.</span>
     </div>
     <div id="cas-review"></div>
     <p class="form-err" id="cas-err"></p>`,
    `<button class="btn" id="d-cancel" type="button">Close</button>`,
    () => {
      const dz = $('#cas-dz')!, file = $('#cas-file') as HTMLInputElement
      dz.addEventListener('click', () => file.click())
      dz.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') file.click() })
      dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag') })
      dz.addEventListener('dragleave', () => dz.classList.remove('drag'))
      dz.addEventListener('drop', (e) => {
        e.preventDefault(); dz.classList.remove('drag')
        const f = (e as DragEvent).dataTransfer?.files?.[0]
        if (f) handleImportFile(f, 'cas')
      })
      file.addEventListener('change', () => { const f = file.files?.[0]; if (f) handleImportFile(f, 'cas') })
      $('#d-cancel')?.addEventListener('click', closeDrawer)
    },
  )
}

function openIndmoneyDrawer() {
  openDrawer(
    'Seed from INDmoney',
    `<p class="in-desc" style="margin-top:0">Privacy is the product — there's no live server connection. Export/copy your INDmoney holdings as a portfolio JSON and paste it below.</p>
     <form id="im-form"><div class="fields"><label class="full">Holdings JSON<textarea id="im-json" style="min-height:180px;font-family:var(--font-mono)" placeholder='{ "version": 1, "holdings": [ … ], "liabilities": [] }'></textarea></label></div><p class="form-err" id="im-err"></p></form>`,
    `<button class="btn" id="d-cancel" type="button">Cancel</button><button class="btn btn-primary" id="d-import" type="button">Import &amp; merge</button>`,
    () => {
      $('#d-import')?.addEventListener('click', () => {
        const txt = ($('#im-json') as HTMLTextAreaElement).value.trim()
        const err = $('#im-err')!
        try {
          const incoming = parse(txt)
          mergeInto(incoming)
          closeDrawer()
        } catch (e) { err.textContent = 'Invalid JSON: ' + (e as Error).message; err.classList.add('show') }
      })
      $('#d-cancel')?.addEventListener('click', closeDrawer)
    },
  )
}

async function handleImportFile(file: File, source: 'cas' | 'json') {
  const err = $(source === 'cas' ? '#cas-err' : '#f-err')
  try {
    const incoming = parse(await file.text())
    mergeInto(incoming)
    if (source === 'cas') closeDrawer()
  } catch (e) {
    if (err) { err.textContent = "Couldn't read that file. Is it a portfolio JSON? " + (e as Error).message; err.classList.add('show') }
    else toast('Import failed: ' + (e as Error).message)
  }
}

/** Merge incoming holdings/liabilities, dedupe by id / isin / amfiCode. */
function mergeInto(incoming: Portfolio) {
  const byKey = (h: Holding) => h.isin ?? h.amfiCode ?? h.id
  const existing = new Map(portfolio.holdings.map((h) => [byKey(h), h]))
  let added = 0, updated = 0
  for (const h of incoming.holdings) {
    const k = byKey(h)
    if (existing.has(k)) {
      portfolio = updateHolding(portfolio, existing.get(k)!.id, { ...h, id: existing.get(k)!.id } as Partial<Holding>)
      updated++
    } else {
      ;[portfolio] = addHolding(portfolio, h)
      added++
    }
  }
  for (const l of incoming.liabilities) {
    if (!portfolio.liabilities.some((x) => x.id === l.id)) { ;[portfolio] = addLiability(portfolio, l) }
  }
  persist()
  toast(`Imported ${added} new · ${updated} updated`)
}

// ── NAV refresh (surfaces AMFI feed; scrape.mjs cron does the git-DB copy) ─────
async function refreshNavs() {
  const mfs = portfolio.holdings.filter((h) => h.assetClass === 'mutual-fund' && (h.amfiCode || h.isin))
  if (!mfs.length) { toast('No mutual funds with an AMFI code / ISIN to refresh'); return }
  const btn = $('#refresh-navs') as HTMLButtonElement | null
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Refreshing…' }
  try {
    const { parseNavAll, findNav } = await import('./amfi')
    const res = await fetch('https://portal.amfiindia.com/spages/NAVAll.txt')
    if (!res.ok) throw new Error(`AMFI ${res.status}`)
    const records = parseNavAll(await res.text())
    let hits = 0
    for (const h of mfs) {
      const rec = findNav(records, { amfiCode: h.amfiCode, isin: h.isin })
      if (rec) { portfolio = updateHolding(portfolio, h.id, { currentPrice: rec.nav }); hits++ }
    }
    persist()
    toast(`Refreshed ${hits}/${mfs.length} NAVs from AMFI`)
  } catch (e) {
    toast('NAV refresh failed (CORS/network) — the daily cron still updates the git ledger')
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '⟳ Refresh' }
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function isStale(h: Holding): boolean {
  if (!h.updatedAt || h.currentPrice == null) return false
  return Date.now() - Date.parse(h.updatedAt) > 7 * 864e5
}
function trimNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, '')
}
function relTime(iso: string): string {
  const diff = Date.now() - Date.parse(iso)
  const d = Math.floor(diff / 864e5)
  if (d > 0) return `${d}d ago`
  const h = Math.floor(diff / 36e5)
  if (h > 0) return `${h}h ago`
  const m = Math.floor(diff / 6e4)
  return m > 0 ? `${m}m ago` : 'just now'
}

// ── Wiring ────────────────────────────────────────────────────────────────────
async function loadSample() {
  try {
    const res = await fetch(import.meta.env.BASE_URL + 'holdings.sample.json')
    portfolio = parse(await res.text())
    persist()
    toast('Loaded sample portfolio')
  } catch (e) { toast('Could not load sample: ' + (e as Error).message) }
}

async function loadMyPortfolio() {
  try {
    const res = await fetch(import.meta.env.BASE_URL + 'holdings.my-portfolio.json')
    portfolio = parse(await res.text())
    persist()
    toast('Loaded portfolio (153 holdings)')
  } catch (e) { toast('Could not load portfolio: ' + (e as Error).message) }
}

function init() {
  initTheme()

  // Empty-state CTAs
  $('#cta-cas')?.addEventListener('click', openCasDrawer)
  $('#cta-indmoney')?.addEventListener('click', openIndmoneyDrawer)
  $('#cta-sample')?.addEventListener('click', loadSample)
  $('#cta-my-portfolio')?.addEventListener('click', loadMyPortfolio)
  $('#cta-manual')?.addEventListener('click', (e) => { e.preventDefault(); openHoldingDrawer() })

  // Manage strip
  $('#add-holding')?.addEventListener('click', () => openHoldingDrawer())
  $('#add-liability')?.addEventListener('click', () => openLiabilityDrawer())
  $('#import-cas2')?.addEventListener('click', openCasDrawer)
  $('#export-btn')?.addEventListener('click', () => exportJson(portfolio))
  $('#import-input')?.addEventListener('change', (e) => {
    const f = (e.target as HTMLInputElement).files?.[0]
    if (f) handleImportFile(f, 'json')
  })
  $('#clear-btn')?.addEventListener('click', () => {
    if (confirm('Delete all holdings and liabilities from this browser? This cannot be undone.')) {
      clearPortfolio(); portfolio = loadPortfolio(); render()
    }
  })

  // Allocation toggle
  $('#alloc-toggle')?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-dim]')
    if (!b) return
    allocDim = b.dataset.dim as typeof allocDim
    $('#alloc-toggle')!.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    render()
  })

  // Sortable headers
  $('#holdings-table')?.querySelectorAll<HTMLElement>('th.sortable').forEach((th) => {
    const activate = () => {
      const k = th.dataset.sort!
      if (sortKey === k) sortDir = sortDir === 1 ? -1 : 1
      else { sortKey = k; sortDir = k === 'name' ? 1 : -1 }
      render()
    }
    th.addEventListener('click', activate)
    th.tabIndex = 0
    th.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); activate() } })
  })

  // Drawer global keys
  $('#drawer-close')?.addEventListener('click', closeDrawer)
  $('#scrim')?.addEventListener('click', closeDrawer)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#drawer')!.hidden) closeDrawer()
  })

  render()
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
else init()
