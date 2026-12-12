/**
 * Domain types for oriz-networth.
 * Money values are in INR (rupees, not paise). Rates/returns are decimals.
 * All data is user-owned: it lives in the browser (localStorage) or in a
 * private data/holdings.json — never on a server we run.
 */

/** Every asset class the tracker supports. */
export type AssetClass =
  | 'indian-equity' // NSE/BSE listed stocks
  | 'mutual-fund' // Indian MF (tracked by AMFI scheme code / ISIN)
  | 'us-equity' // US-listed stocks / ETFs
  | 'gold' // physical / digital gold / SGB
  | 'silver'
  | 'fd' // bank fixed deposit
  | 'rd' // recurring deposit
  | 'epf' // Employees' Provident Fund
  | 'ppf' // Public Provident Fund
  | 'nps' // National Pension System
  | 'savings' // savings-account balance
  | 'cash' // physical cash / wallets
  | 'crypto'
  | 'real-estate'
  | 'bond' // g-sec, corporate, etc.
  | 'other'

/** Liability kinds (subtracted from assets). */
export type LiabilityKind =
  | 'home-loan'
  | 'personal-loan'
  | 'car-loan'
  | 'education-loan'
  | 'credit-card'
  | 'other-loan'

/** Broad buckets for allocation analysis. */
export type AssetCategory = 'equity' | 'debt' | 'gold-silver' | 'cash' | 'crypto' | 'real-estate' | 'other'

/** Indian equity market-cap bucket (optional, user-tagged). */
export type MarketCap = 'large' | 'mid' | 'small' | 'na'

export interface Holding {
  /** Stable unique id (uuid-ish). */
  id: string
  /** Human label, e.g. "HDFC Bank" or "Parag Parikh Flexi Cap". */
  name: string
  assetClass: AssetClass
  /** Units / shares held. For FD/PPF/savings this is 1 and value is in `investedValue`. */
  quantity: number
  /** Cost per unit at purchase (avg). */
  avgCost: number
  /** Latest known price per unit. Optional — refreshed by scrape or manual. */
  currentPrice?: number
  /** AMFI scheme code — enables NAV auto-refresh for mutual funds. */
  amfiCode?: string
  /** ISIN — alternative MF/stock identifier for NAV/price lookup. */
  isin?: string
  /** NSE/BSE ticker or US symbol, for optional price refresh. */
  ticker?: string
  /** Sector tag for concentration analysis. */
  sector?: string
  /** Market-cap bucket (Indian equity/MF). */
  marketCap?: MarketCap
  /** ISO date (YYYY-MM-DD) of purchase — enables XIRR. */
  purchaseDate?: string
  /** Free-text note. */
  note?: string
  /** ISO timestamp of last edit. */
  updatedAt?: string
}

export interface Liability {
  id: string
  name: string
  kind: LiabilityKind
  /** Current outstanding principal (what you owe today), INR. */
  outstanding: number
  /** Annual interest rate, decimal (0.085 = 8.5%). Optional. */
  rate?: number
  /** Equated monthly instalment, INR. Optional. */
  emi?: number
  note?: string
  updatedAt?: string
}

/** The whole portfolio document — this is what serialises to holdings.json. */
export interface Portfolio {
  /** Schema version for forward-compat migrations. */
  version: 1
  /** ISO timestamp of last mutation. */
  updatedAt: string
  holdings: Holding[]
  liabilities: Liability[]
}

/** A cashflow for XIRR: negative = outflow (investment), positive = inflow (value). */
export interface Cashflow {
  date: string // YYYY-MM-DD
  amount: number
}
