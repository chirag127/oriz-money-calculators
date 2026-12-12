#!/usr/bin/env node
// crud-cli.mjs — headless CRUD over data/holdings.json.
// The SAME crud module the browser uses, driven from the terminal, so the
// git-as-DB store can be edited in scripts/CI without a UI.
//
// Usage:
//   node scripts/crud-cli.mjs list
//   node scripts/crud-cli.mjs analyze
//   node scripts/crud-cli.mjs add-holding '{"name":"Infosys","assetClass":"indian-equity","quantity":5,"avgCost":1400}'
//   node scripts/crud-cli.mjs update-holding <id> '{"currentPrice":1600}'
//   node scripts/crud-cli.mjs delete-holding <id>
//   node scripts/crud-cli.mjs add-liability '{"name":"Car Loan","kind":"car-loan","outstanding":300000}'
//   FILE=data/holdings.sample.json node scripts/crud-cli.mjs analyze
//
// Node ≥22.12 strips TS types from the imported .ts modules automatically.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import {
  addHolding,
  addLiability,
  deleteHolding,
  deleteLiability,
  emptyPortfolio,
  listHoldings,
  listLiabilities,
  parse,
  serialize,
  updateHolding,
  updateLiability,
} from '../src/lib/crud.ts'
import { analyze, portfolioXirr } from '../src/lib/networth.ts'
import { inr, pct } from '../src/lib/format.ts'

const FILE = process.env.FILE ?? 'data/holdings.json'

function load() {
  if (!existsSync(FILE)) return emptyPortfolio()
  return parse(readFileSync(FILE, 'utf8'))
}
function save(p) {
  writeFileSync(FILE, serialize(p))
  console.log(`wrote ${FILE}`)
}

const [cmd, a, b] = process.argv.slice(2)
const p = load()

switch (cmd) {
  case 'list': {
    for (const h of listHoldings(p)) console.log(`H ${h.id}  ${h.name}  [${h.assetClass}]  qty=${h.quantity} @${h.avgCost}`)
    for (const l of listLiabilities(p)) console.log(`L ${l.id}  ${l.name}  [${l.kind}]  owe=${l.outstanding}`)
    break
  }
  case 'analyze': {
    const s = analyze(p)
    const x = portfolioXirr(p)
    console.log('Net worth       ', inr(s.netWorth))
    console.log('Total invested  ', inr(s.totalInvested))
    console.log('Current value   ', inr(s.totalCurrent))
    console.log('Liabilities     ', inr(s.totalLiabilities))
    console.log('Return          ', inr(s.absoluteReturn), `(${pct(s.returnPct)})`)
    console.log('Idle cash       ', pct(s.idleCashPct))
    console.log('Portfolio XIRR  ', x == null ? '—' : pct(x))
    console.log('Allocation:')
    for (const c of s.byCategory) console.log(`  ${c.key.padEnd(14)} ${pct(c.weight)}  ${inr(c.value)}`)
    if (s.concentrationFlags.length) {
      console.log('Concentration flags:')
      for (const f of s.concentrationFlags) console.log(`  ${f.name} ${pct(f.weight)}`)
    }
    break
  }
  case 'add-holding': {
    const [next, h] = addHolding(p, JSON.parse(a))
    save(next)
    console.log('added holding', h.id)
    break
  }
  case 'update-holding': {
    save(updateHolding(p, a, JSON.parse(b)))
    break
  }
  case 'delete-holding': {
    save(deleteHolding(p, a))
    break
  }
  case 'add-liability': {
    const [next, l] = addLiability(p, JSON.parse(a))
    save(next)
    console.log('added liability', l.id)
    break
  }
  case 'update-liability': {
    save(updateLiability(p, a, JSON.parse(b)))
    break
  }
  case 'delete-liability': {
    save(deleteLiability(p, a))
    break
  }
  default:
    console.log('commands: list | analyze | add-holding <json> | update-holding <id> <json> | delete-holding <id> | add-liability <json> | update-liability <id> <json> | delete-liability <id>')
    process.exit(cmd ? 1 : 0)
}
