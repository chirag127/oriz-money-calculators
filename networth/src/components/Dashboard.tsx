import { Alert, AlertDescription, AlertTitle } from '@chirag127/oriz-shell/ui/alert';
import { Badge } from '@chirag127/oriz-shell/ui/badge';
import { Button } from '@chirag127/oriz-shell/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@chirag127/oriz-shell/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@chirag127/oriz-shell/ui/dropdown-menu';
import { Input } from '@chirag127/oriz-shell/ui/input';
import { Label } from '@chirag127/oriz-shell/ui/label';
import { NativeSelect, NativeSelectOption } from '@chirag127/oriz-shell/ui/native-select';
import { Progress } from '@chirag127/oriz-shell/ui/progress';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@chirag127/oriz-shell/ui/sheet';
import { Tabs, TabsList, TabsTrigger } from '@chirag127/oriz-shell/ui/tabs';
import { Download, Ellipsis, FileText, Play, Plus, RefreshCw, Trash, TrendingUp, Upload, Wallet } from 'lucide-react';
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import {
  addHolding,
  addLiability,
  deleteHolding,
  deleteLiability,
  parse,
  updateHolding,
  updateLiability,
} from '~/lib/crud';
import { area, colorize, dataTable, donut } from '~/lib/charts';
import { compactInr, inr, pct } from '~/lib/format';
import { loadHistory, monthDelta, recordSnapshot } from '~/lib/history';
import { type AllocationSlice, analyze, portfolioXirr } from '~/lib/networth';
import { clearPortfolio, exportJson, loadPortfolio, savePortfolio } from '~/lib/store';
import type { AssetClass, Holding, Liability, LiabilityKind, MarketCap, Portfolio } from '~/lib/types';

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
];
const LIABILITY_KINDS: { value: LiabilityKind; label: string }[] = [
  { value: 'home-loan', label: 'Home Loan' },
  { value: 'personal-loan', label: 'Personal Loan' },
  { value: 'car-loan', label: 'Car Loan' },
  { value: 'education-loan', label: 'Education Loan' },
  { value: 'credit-card', label: 'Credit Card' },
  { value: 'other-loan', label: 'Other Loan' },
];
const CASH_LIKE: AssetClass[] = ['fd', 'rd', 'epf', 'ppf', 'nps', 'savings', 'cash', 'real-estate'];
const CAT_LABEL: Record<string, string> = {
  equity: 'Equity',
  debt: 'Debt',
  'gold-silver': 'Gold & Silver',
  cash: 'Cash',
  crypto: 'Crypto',
  'real-estate': 'Real Estate',
  other: 'Other',
};
const labelFor = (v: AssetClass) => ASSET_CLASSES.find(a => a.value === v)?.label ?? v;
const labelForLiability = (v: LiabilityKind) => LIABILITY_KINDS.find(a => a.value === v)?.label ?? v;

type Dim = 'category' | 'assetClass' | 'sector' | 'marketCap';
type Summary = ReturnType<typeof analyze>;
type DrawerState =
  | { kind: 'holding'; h?: Holding }
  | { kind: 'liability'; l?: Liability }
  | { kind: 'cas' }
  | { kind: 'indmoney' }
  | null;
type ToastItem = { id: number; msg: string; undo?: () => void };

const tone = (n: number) => (n >= 0 ? 'text-[var(--gain)]' : 'text-[var(--loss)]');
const trimNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, ''));
const isStale = (h: Holding) =>
  !!h.updatedAt && h.currentPrice != null && Date.now() - Date.parse(h.updatedAt) > 7 * 864e5;
function relTime(iso: string): string {
  const diff = Date.now() - Date.parse(iso);
  const d = Math.floor(diff / 864e5);
  if (d > 0) return `${d}d ago`;
  const h = Math.floor(diff / 36e5);
  if (h > 0) return `${h}h ago`;
  const m = Math.floor(diff / 6e4);
  return m > 0 ? `${m}m ago` : 'just now';
}
const base = import.meta.env.BASE_URL;

const textareaCls =
  'min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30';

function Field({ label, hint, full, children }: { label: string; hint?: string; full?: boolean; children: ReactNode }) {
  return (
    <div className={`grid content-start gap-1.5 ${full ? 'col-span-2' : ''}`}>
      <Label>{label}</Label>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}

function Svg({ html, className }: { html: string; className?: string }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function Dashboard() {
  const [portfolio, setPortfolio] = useState<Portfolio>(() => loadPortfolio());
  const [dim, setDim] = useState<Dim>('category');
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: '', dir: -1 });
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const [histTick, setHistTick] = useState(0);

  const has = portfolio.holdings.length > 0 || portfolio.liabilities.length > 0;
  const s = useMemo(() => analyze(portfolio), [portfolio]);
  const hist = useMemo(() => loadHistory(), [portfolio, histTick]);

  const toast = useCallback((msg: string, undo?: () => void) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, msg, undo }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), undo ? 6000 : 2500);
  }, []);

  const persist = useCallback((next: Portfolio, record = true) => {
    setPortfolio(next);
    savePortfolio(next);
    if (record) recordSnapshot(analyze(next));
    setHistTick(n => n + 1);
  }, []);

  const mergeInto = (incoming: Portfolio) => {
    const byKey = (h: Holding) => h.isin ?? h.amfiCode ?? h.id;
    const existing = new Map(portfolio.holdings.map(h => [byKey(h), h]));
    let next = portfolio;
    let added = 0;
    let updated = 0;
    for (const h of incoming.holdings) {
      const hit = existing.get(byKey(h));
      if (hit) {
        next = updateHolding(next, hit.id, { ...h, id: hit.id } as Partial<Holding>);
        updated++;
      } else {
        [next] = addHolding(next, h);
        added++;
      }
    }
    for (const l of incoming.liabilities) {
      if (!next.liabilities.some(x => x.id === l.id)) [next] = addLiability(next, l);
    }
    persist(next);
    toast(`Imported ${added} new · ${updated} updated`);
  };

  const importFile = async (file: File) => {
    try {
      mergeInto(parse(await file.text()));
      setDrawer(null);
    } catch (e) {
      toast(`Import failed: ${(e as Error).message}`);
    }
  };

  const loadFrom = async (file: string, okMsg: string) => {
    try {
      const res = await fetch(base + file);
      persist(parse(await res.text()));
      toast(okMsg);
    } catch (e) {
      toast(`Could not load: ${(e as Error).message}`);
    }
  };

  const refreshNavs = async () => {
    const mfs = portfolio.holdings.filter(h => h.assetClass === 'mutual-fund' && (h.amfiCode || h.isin));
    if (!mfs.length) return toast('No mutual funds with an AMFI code / ISIN to refresh');
    setRefreshing(true);
    try {
      const { parseNavAll, findNav } = await import('~/lib/amfi');
      const res = await fetch('https://portal.amfiindia.com/spages/NAVAll.txt');
      if (!res.ok) throw new Error(`AMFI ${res.status}`);
      const records = parseNavAll(await res.text());
      let next = portfolio;
      let hits = 0;
      for (const h of mfs) {
        const rec = findNav(records, { amfiCode: h.amfiCode, isin: h.isin });
        if (rec) {
          next = updateHolding(next, h.id, { currentPrice: rec.nav });
          hits++;
        }
      }
      persist(next);
      toast(`Refreshed ${hits}/${mfs.length} NAVs from AMFI`);
    } catch {
      toast('NAV refresh failed (CORS/network). The daily cron still updates the git ledger.');
    } finally {
      setRefreshing(false);
    }
  };

  const removeHolding = (h: Holding) => {
    const before = portfolio;
    persist(deleteHolding(portfolio, h.id));
    toast(`Deleted ${h.name}`, () => persist(before));
  };
  const removeLiability = (l: Liability) => {
    const before = portfolio;
    persist(deleteLiability(portfolio, l.id));
    toast(`Deleted ${l.name}`, () => persist(before));
  };

  return (
    <div className="grid gap-10 py-8">
      {!has ? (
        <EmptyHero
          onCas={() => setDrawer({ kind: 'cas' })}
          onIndmoney={() => setDrawer({ kind: 'indmoney' })}
          onSample={() => loadFrom('holdings.sample.json', 'Loaded sample portfolio')}
          onMine={() => loadFrom('holdings.my-portfolio.json', 'Loaded portfolio (153 holdings)')}
          onManual={() => setDrawer({ kind: 'holding' })}
        />
      ) : (
        <>
          <DataHero
            s={s}
            portfolio={portfolio}
            hist={hist}
            refreshing={refreshing}
            onRefresh={refreshNavs}
            onCopy={() =>
              navigator.clipboard
                ?.writeText(inr(s.netWorth))
                .then(() => toast('Copied net worth'))
                .catch(() => {})
            }
          />
          <Insights s={s} />
          <AllocationAndTrend s={s} dim={dim} setDim={setDim} hist={hist} />
          <Holdings
            s={s}
            portfolio={portfolio}
            sort={sort}
            setSort={setSort}
            collapsed={collapsed}
            toggleGroup={c =>
              setCollapsed(prev => {
                const n = new Set(prev);
                n.has(c) ? n.delete(c) : n.add(c);
                return n;
              })
            }
            onEdit={h => setDrawer({ kind: 'holding', h })}
            onDelete={removeHolding}
          />
          <section className="grid gap-4">
            <h2 className="text-xl font-semibold">Liabilities</h2>
            <Liabilities
              portfolio={portfolio}
              onAdd={() => setDrawer({ kind: 'liability' })}
              onEdit={l => setDrawer({ kind: 'liability', l })}
              onDelete={removeLiability}
            />
          </section>
          <section className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDrawer({ kind: 'holding' })}>
              <Plus /> Add holding
            </Button>
            <Button variant="outline" onClick={() => setDrawer({ kind: 'liability' })}>
              <Plus /> Add liability
            </Button>
            <Button variant="outline" onClick={() => setDrawer({ kind: 'cas' })}>
              <Upload /> Import CAS
            </Button>
            <Button variant="outline" onClick={() => importRef.current?.click()}>
              <Upload /> Import JSON
            </Button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              hidden
              aria-label="Import portfolio JSON"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) importFile(f);
                e.target.value = '';
              }}
            />
            <Button variant="outline" onClick={() => exportJson(portfolio)}>
              <Download /> Export JSON
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirm('Delete all holdings and liabilities from this browser? This cannot be undone.')) {
                  clearPortfolio();
                  setPortfolio(loadPortfolio());
                }
              }}
            >
              <Trash /> Clear all
            </Button>
          </section>
        </>
      )}

      <p className="max-w-[80ch] font-mono text-xs text-muted-foreground">
        Oriz Net Worth is general information, not investment advice. Prices/NAVs may be stale or wrong; verify before
        acting. Your data stays in your browser. Export regularly to keep a backup.
      </p>

      <Sheet open={drawer !== null} onOpenChange={o => !o && setDrawer(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {drawer?.kind === 'holding' && (
            <HoldingForm
              key={drawer.h?.id ?? 'new'}
              h={drawer.h}
              onSave={(data, again) => {
                if (drawer.h) {
                  persist(updateHolding(portfolio, drawer.h.id, data));
                  toast(`Updated ${data.name}`);
                  setDrawer(null);
                  return;
                }
                const [next] = addHolding(portfolio, data);
                persist(next);
                toast(`Added ${data.name}`);
                if (!again) setDrawer(null);
              }}
              onCancel={() => setDrawer(null)}
            />
          )}
          {drawer?.kind === 'liability' && (
            <LiabilityForm
              key={drawer.l?.id ?? 'new'}
              l={drawer.l}
              onSave={data => {
                if (drawer.l) {
                  persist(updateLiability(portfolio, drawer.l.id, data));
                  toast(`Updated ${data.name}`);
                } else {
                  const [next] = addLiability(portfolio, data);
                  persist(next);
                  toast(`Added ${data.name}`);
                }
                setDrawer(null);
              }}
              onCancel={() => setDrawer(null)}
            />
          )}
          {drawer?.kind === 'cas' && <CasPanel onFile={importFile} onClose={() => setDrawer(null)} />}
          {drawer?.kind === 'indmoney' && (
            <IndmoneyPanel
              onImport={txt => {
                mergeInto(parse(txt));
                setDrawer(null);
              }}
              onClose={() => setDrawer(null)}
            />
          )}
        </SheetContent>
      </Sheet>

      <div
        className="fixed bottom-6 left-1/2 z-[60] grid w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 gap-2"
        aria-live="polite"
      >
        {toasts.map(t => (
          <div
            key={t.id}
            className="flex items-center gap-3 rounded-lg bg-foreground px-4 py-2.5 text-sm text-background shadow-lg"
          >
            <span className="flex-1">{t.msg}</span>
            {t.undo && (
              <Button
                size="xs"
                variant="secondary"
                onClick={() => {
                  t.undo?.();
                  setToasts(x => x.filter(y => y.id !== t.id));
                }}
              >
                Undo
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Choice({
  icon,
  title,
  desc,
  note,
  primary,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  note?: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant={primary ? 'default' : 'outline'}
      onClick={onClick}
      className="h-auto w-full items-start justify-start gap-3 whitespace-normal p-4 text-left [&_svg]:size-5"
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="grid gap-1">
        <span className="font-semibold">{title}</span>
        <span className={`text-sm font-normal ${primary ? 'opacity-90' : 'text-muted-foreground'}`}>{desc}</span>
        {note && <span className="font-mono text-xs font-normal opacity-85">{note}</span>}
      </span>
    </Button>
  );
}

function EmptyHero(p: {
  onCas: () => void;
  onIndmoney: () => void;
  onSample: () => void;
  onMine: () => void;
  onManual: () => void;
}) {
  return (
    <Card>
      <CardContent className="grid gap-4">
        <p className="font-mono text-xs tracking-[0.14em] text-primary uppercase">India · Private · Browser-only</p>
        <h1 className="max-w-[24ch] text-4xl leading-tight font-bold tracking-tight">
          See your entire net worth in under a minute.
        </h1>
        <p className="max-w-[64ch] text-muted-foreground">
          Indian equity, mutual funds, gold, FD/RD, EPF/PPF/NPS, US stocks, crypto and loans in one private ledger.
          Nothing leaves your browser. No sign-up, no backend, no analytics.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Choice
            primary
            icon={<FileText />}
            title="Import from CAS statement"
            desc="One PDF from CAMS/KFintech or NSDL/CDSL gives all your MFs and stocks."
            note="Parsed on your machine. PDF never uploaded."
            onClick={p.onCas}
          />
          <Choice
            icon={<TrendingUp />}
            title="Seed from INDmoney"
            desc="Paste an INDmoney-shaped holdings JSON export."
            onClick={p.onIndmoney}
          />
          <Choice icon={<Play />} title="Load sample" desc="Explore with demo data." onClick={p.onSample} />
          <Choice
            icon={<Wallet />}
            title="Load my portfolio"
            desc="153 real holdings from INDmoney."
            onClick={p.onMine}
          />
        </div>
        <div>
          <Button variant="link" className="px-0" onClick={p.onManual}>
            or add holdings manually
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function DataHero({
  s,
  portfolio,
  hist,
  refreshing,
  onRefresh,
  onCopy,
}: {
  s: Summary;
  portfolio: Portfolio;
  hist: ReturnType<typeof loadHistory>;
  refreshing: boolean;
  onRefresh: () => void;
  onCopy: () => void;
}) {
  const delta = monthDelta(hist);
  const xirr = portfolioXirr(portfolio);
  const pts = hist.map(h => ({ date: h.date, value: h.netWorth }));
  const chart = area(pts.length ? pts : [{ date: new Date().toISOString().slice(0, 10), value: s.netWorth }], {
    w: 560,
    h: 170,
  });
  return (
    <Card>
      <CardContent className="grid items-center gap-6 md:grid-cols-2">
        <div className="grid gap-3">
          <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">Net worth</p>
          <Button
            variant="ghost"
            onClick={onCopy}
            title="Click to copy"
            aria-label={`Net worth ${inr(s.netWorth)}, click to copy`}
            className="h-auto w-fit justify-start p-0 font-mono text-4xl font-bold tracking-tight hover:bg-transparent sm:text-5xl"
          >
            {inr(s.netWorth)}
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {delta ? (
              <Badge variant={delta.abs < 0 ? 'destructive' : 'secondary'} className="h-6 font-mono">
                {delta.abs >= 0 ? '▲' : '▼'} {inr(Math.abs(delta.abs))} · {delta.abs >= 0 ? '+' : ''}
                {pct(delta.pct)} · 30d
              </Badge>
            ) : hist.length <= 1 ? (
              <Badge variant="outline">history builds as you use it</Badge>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            as of{' '}
            {new Date(portfolio.updatedAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}{' '}
            · NAVs {portfolio.updatedAt ? relTime(portfolio.updatedAt) : '-'}
            <Button
              size="sm"
              variant="ghost"
              disabled={refreshing}
              onClick={onRefresh}
              title="Refresh mutual-fund NAVs from AMFI"
            >
              <RefreshCw className={refreshing ? 'animate-spin' : ''} /> {refreshing ? 'Refreshing…' : 'Refresh'}
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-4 border-t pt-4">
            <Stat label="Assets" value={compactInr(s.totalCurrent)} />
            <Stat label="Liabilities" value={compactInr(s.totalLiabilities)} cls="text-[var(--loss)]" />
            <Stat
              label="Return"
              value={`${pct(s.returnPct)}${xirr != null ? ` · XIRR ${pct(xirr)}` : ''}`}
              cls={tone(s.absoluteReturn)}
            />
          </div>
        </div>
        <Svg html={chart} className="min-h-40" />
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, cls = '' }: { label: string; value: string; cls?: string }) {
  return (
    <div>
      <div className="text-xs tracking-wider text-muted-foreground uppercase">{label}</div>
      <div className={`mt-0.5 font-mono font-medium ${cls}`}>{value}</div>
    </div>
  );
}

function InsightCard({
  label,
  value,
  state,
  desc,
  frac,
  threshold,
}: {
  label: string;
  value: string;
  state: 'ok' | 'warn' | 'bad';
  desc: string;
  frac: number;
  threshold: number;
}) {
  const bar =
    state === 'ok'
      ? ''
      : state === 'warn'
        ? '[&_[data-slot=progress-indicator]]:bg-amber-500'
        : '[&_[data-slot=progress-indicator]]:bg-destructive';
  return (
    <Card size="sm">
      <CardHeader className="flex items-center justify-between">
        <CardTitle className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{label}</CardTitle>
        <Badge variant={state === 'bad' ? 'destructive' : state === 'warn' ? 'outline' : 'secondary'}>
          {state === 'ok' ? 'OK' : state === 'warn' ? 'Watch' : 'High'}
        </Badge>
      </CardHeader>
      <CardContent className="grid gap-2">
        <div className="font-mono text-2xl font-medium">{value}</div>
        <div className="relative">
          <Progress value={Math.min(100, frac * 100)} className={bar} aria-label={`${label} level`} />
          <span
            className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-foreground/50"
            style={{ left: `${threshold * 100}%` }}
          />
        </div>
        <p className="text-sm text-muted-foreground">{desc}</p>
      </CardContent>
    </Card>
  );
}

function Insights({ s }: { s: Summary }) {
  const idle = s.idleCashPct;
  const idleVal = s.byCategory.find(c => c.key === 'cash')?.value ?? 0;
  const top = s.holdings.slice().sort((a, b) => b.current - a.current)[0];
  const topW = s.totalCurrent > 0 && top ? top.current / s.totalCurrent : 0;
  const conc = s.concentrationFlags.length > 0;
  const dta = s.totalCurrent > 0 ? s.totalLiabilities / s.totalCurrent : 0;
  return (
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <InsightCard
        label="Idle cash"
        value={pct(idle)}
        state={idle > 0.3 ? 'bad' : idle >= 0.15 ? 'warn' : 'ok'}
        desc={`${compactInr(idleVal)} in savings/cash: ${idle > 0.3 ? 'a lot is sitting idle' : idle >= 0.15 ? 'consider deploying some' : 'healthy buffer'}.`}
        frac={Math.min(1, idle / 0.5)}
        threshold={0.3 / 0.5}
      />
      <InsightCard
        label="Concentration"
        value={pct(topW)}
        state={conc ? (topW > 0.4 ? 'bad' : 'warn') : 'ok'}
        desc={
          conc
            ? `${s.concentrationFlags[0].name} is above the 25% single-holding threshold.`
            : `Top holding ${top ? top.name : '-'} is under the 25% threshold.`
        }
        frac={Math.min(1, topW)}
        threshold={0.25}
      />
      <InsightCard
        label="Debt-to-asset"
        value={pct(dta)}
        state={dta > 0.6 ? 'bad' : dta >= 0.4 ? 'warn' : 'ok'}
        desc={
          s.totalLiabilities === 0
            ? 'No liabilities. You owe nothing.'
            : `${compactInr(s.totalLiabilities)} owed against ${compactInr(s.totalCurrent)} of assets.`
        }
        frac={Math.min(1, dta)}
        threshold={0.4}
      />
    </section>
  );
}

function AllocationAndTrend({
  s,
  dim,
  setDim,
  hist,
}: {
  s: Summary;
  dim: Dim;
  setDim: (d: Dim) => void;
  hist: ReturnType<typeof loadHistory>;
}) {
  const [active, setActive] = useState<number | null>(null);
  const raw: AllocationSlice[] =
    dim === 'assetClass'
      ? s.byAssetClass
      : dim === 'sector'
        ? s.bySector
        : dim === 'marketCap'
          ? s.byMarketCap
          : s.byCategory;
  const keyLabel = (k: string) =>
    dim === 'category'
      ? (CAT_LABEL[k] ?? k)
      : dim === 'assetClass'
        ? labelFor(k as AssetClass)
        : dim === 'marketCap'
          ? k === 'na'
            ? 'Untagged'
            : `${k[0].toUpperCase()}${k.slice(1)} cap`
          : k;
  const big = raw.filter(r => r.weight >= 0.02);
  const small = raw.filter(r => r.weight < 0.02);
  const merged = [...big];
  if (small.length)
    merged.push({
      key: 'Other',
      value: small.reduce((a, b) => a + b.value, 0),
      weight: small.reduce((a, b) => a + b.weight, 0),
    });
  const colored = colorize(merged).map(m => ({ key: m.key, value: m.value, weight: m.weight, color: m.color }));
  const donutHtml =
    donut(colored, { size: 220 }) +
    dataTable(
      `Allocation by ${dim}`,
      ['Segment', 'Weight'],
      colored.map(c => [keyLabel(c.key), pct(c.weight)]),
    );
  const pts = hist.map(h => ({ date: h.date, value: h.netWorth }));
  const trendHtml =
    pts.length <= 1
      ? area(pts.length ? pts : [{ date: new Date().toISOString().slice(0, 10), value: s.netWorth }], {
          w: 640,
          h: 220,
        })
      : area(pts, { w: 640, h: 220 }) +
        dataTable(
          'Net worth history',
          ['Date', 'Net worth'],
          pts.slice(-30).map(p => [p.date, inr(p.value)]),
        );
  return (
    <section className="grid gap-4 lg:grid-cols-[2fr_3fr]">
      <Card>
        <CardHeader className="gap-3">
          <CardTitle className="text-xl font-semibold">Allocation</CardTitle>
          <Tabs value={dim} onValueChange={v => setDim(v as Dim)}>
            <TabsList className="h-auto max-w-full overflow-x-auto">
              <TabsTrigger value="category">Category</TabsTrigger>
              <TabsTrigger value="assetClass">Asset class</TabsTrigger>
              <TabsTrigger value="sector">Sector</TabsTrigger>
              <TabsTrigger value="marketCap">Market cap</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="grid items-center gap-5 md:grid-cols-[auto_1fr]">
          <Svg html={donutHtml} className="mx-auto w-full max-w-[220px] [&_.arc]:transition-opacity" />
          <ul className="grid gap-1.5" onMouseLeave={() => setActive(null)}>
            {colored.map((c, i) => (
              <li
                key={c.key}
                tabIndex={0}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className={`flex items-center gap-2.5 rounded-md px-1.5 py-1 text-sm ${active === i ? 'bg-muted' : ''}`}
              >
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: c.color }} />
                <span className="capitalize">{keyLabel(c.key)}</span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">
                  {pct(c.weight)} · {compactInr(c.value)}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-xl font-semibold">Net-worth trend</CardTitle>
          <span className="text-sm text-muted-foreground">
            {pts.length <= 1 ? 'History builds as you use it: one point per day.' : `${pts.length} days tracked`}
          </span>
        </CardHeader>
        <CardContent>
          <Svg html={trendHtml} className="min-h-[220px]" />
        </CardContent>
      </Card>
    </section>
  );
}

function RowMenu({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Row actions">
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const th = 'px-4 py-3 text-left text-xs font-semibold tracking-wider text-muted-foreground uppercase';
const td = 'border-t px-4 py-3';

function Holdings({
  s,
  portfolio,
  sort,
  setSort,
  collapsed,
  toggleGroup,
  onEdit,
  onDelete,
}: {
  s: Summary;
  portfolio: Portfolio;
  sort: { key: string; dir: 1 | -1 };
  setSort: (v: { key: string; dir: 1 | -1 }) => void;
  collapsed: Set<string>;
  toggleGroup: (c: string) => void;
  onEdit: (h: Holding) => void;
  onDelete: (h: Holding) => void;
}) {
  const pnlById = new Map(s.holdings.map(h => [h.id, h]));
  const maxAbs = Math.max(1, ...s.holdings.map(h => Math.abs(h.pnl)));
  const rows = portfolio.holdings.map(h => ({ h, p: pnlById.get(h.id)! }));
  if (sort.key) {
    const val = (r: (typeof rows)[number]) =>
      sort.key === 'name'
        ? r.h.name.toLowerCase()
        : ((r.p as unknown as Record<string, number>)[sort.key] ??
          (r.h as unknown as Record<string, number>)[sort.key] ??
          0);
    rows.sort((a, b) => (val(a) < val(b) ? -sort.dir : val(a) > val(b) ? sort.dir : 0));
  }
  const groups = new Map<string, typeof rows>();
  if (!sort.key) for (const r of rows) groups.set(r.p.category, [...(groups.get(r.p.category) ?? []), r]);
  const ordered = [...groups.entries()].sort(
    (a, b) => b[1].reduce((x, r) => x + r.p.current, 0) - a[1].reduce((x, r) => x + r.p.current, 0),
  );
  const cols: [string, string, boolean][] = [
    ['name', 'Asset', false],
    ['quantity', 'Qty', true],
    ['invested', 'Invested', true],
    ['current', 'Current', true],
    ['pnl', 'P&L', true],
    ['pnlPct', 'P&L %', true],
  ];

  const row = (r: (typeof rows)[number]) => (
    <tr key={r.h.id} className="hover:bg-muted/50">
      <td className={td}>
        {r.h.name}
        {isStale(r.h) && (
          <Badge variant="outline" className="ml-2 text-amber-600" title="Price older than 7 days">
            stale
          </Badge>
        )}
        <div className="text-xs text-muted-foreground">
          {labelFor(r.h.assetClass)}
          {r.h.sector ? ` · ${r.h.sector}` : ''}
        </div>
      </td>
      <td className={`${td} text-right font-mono`}>{trimNum(r.h.quantity)}</td>
      <td className={`${td} text-right font-mono`}>{inr(r.p.invested)}</td>
      <td className={`${td} text-right font-mono`}>{inr(r.p.current)}</td>
      <td className={`${td} text-right font-mono ${tone(r.p.pnl)}`}>
        {inr(r.p.pnl)}
        <Progress
          value={(Math.abs(r.p.pnl) / maxAbs) * 100}
          className={`ml-auto mt-1 h-1 w-14 ${r.p.pnl >= 0 ? '[&_[data-slot=progress-indicator]]:bg-[var(--gain)]' : '[&_[data-slot=progress-indicator]]:bg-[var(--loss)]'}`}
          aria-label="P&L magnitude"
        />
      </td>
      <td className={`${td} text-right font-mono ${tone(r.p.pnl)}`}>{pct(r.p.pnlPct)}</td>
      <td className={td}>
        <RowMenu onEdit={() => onEdit(r.h)} onDelete={() => onDelete(r.h)} />
      </td>
    </tr>
  );

  return (
    <section className="grid gap-4">
      <h2 className="text-xl font-semibold">Holdings</h2>
      <Card className="hidden overflow-x-auto py-0 md:flex">
        <table className="w-full text-sm">
          <caption className="sr-only">Your holdings with invested value, current value and profit/loss</caption>
          <thead>
            <tr>
              {cols.map(([k, label, num]) => (
                <th
                  key={k}
                  scope="col"
                  className={`${th} ${num ? 'text-right' : ''}`}
                  aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
                >
                  <Button
                    variant="ghost"
                    size="xs"
                    className="uppercase"
                    onClick={() =>
                      setSort(
                        sort.key === k
                          ? { key: k, dir: sort.dir === 1 ? -1 : 1 }
                          : { key: k, dir: k === 'name' ? 1 : -1 },
                      )
                    }
                  >
                    {label}
                    {sort.key === k ? (sort.dir === 1 ? ' ↑' : ' ↓') : ' ↕'}
                  </Button>
                </th>
              ))}
              <th scope="col" className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sort.key
              ? rows.map(row)
              : ordered.flatMap(([cat, grp]) => {
                  const closed = collapsed.has(cat);
                  return [
                    <tr key={`g-${cat}`} className="bg-muted">
                      <td colSpan={7} className="px-4 py-2 font-semibold">
                        <Button variant="ghost" size="sm" aria-expanded={!closed} onClick={() => toggleGroup(cat)}>
                          {closed ? '▸' : '▾'} {CAT_LABEL[cat] ?? cat}
                          <span className="font-mono font-medium text-muted-foreground">
                            · {grp.length} · {compactInr(grp.reduce((x, r) => x + r.p.current, 0))}
                          </span>
                        </Button>
                      </td>
                    </tr>,
                    ...(closed ? [] : grp.map(row)),
                  ];
                })}
          </tbody>
        </table>
      </Card>
      <div className="grid gap-2 md:hidden">
        {rows.map(({ h, p }) => (
          <Card key={h.id} size="sm">
            <CardContent className="grid gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{h.name}</span>
                <span className={`font-mono text-sm ${tone(p.pnl)}`}>
                  {inr(p.pnl)} · {pct(p.pnlPct)}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                {labelFor(h.assetClass)}
                {h.sector ? ` · ${h.sector}` : ''}
              </div>
              <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
                <span>Invested {compactInr(p.invested)}</span>
                <span>Current {compactInr(p.current)}</span>
                <RowMenu onEdit={() => onEdit(h)} onDelete={() => onDelete(h)} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

function Liabilities({
  portfolio,
  onAdd,
  onEdit,
  onDelete,
}: {
  portfolio: Portfolio;
  onAdd: () => void;
  onEdit: (l: Liability) => void;
  onDelete: (l: Liability) => void;
}) {
  if (!portfolio.liabilities.length) {
    return (
      <Alert>
        <AlertTitle>No liabilities. Nice.</AlertTitle>
        <AlertDescription>Add one if you have a loan or card balance.</AlertDescription>
        <div className="mt-2">
          <Button size="sm" variant="outline" onClick={onAdd}>
            <Plus /> Add liability
          </Button>
        </div>
      </Alert>
    );
  }
  const owed = portfolio.liabilities.reduce((x, l) => x + l.outstanding, 0);
  const emi = portfolio.liabilities.reduce((x, l) => x + (l.emi ?? 0), 0);
  return (
    <Card className="overflow-x-auto py-0">
      <table className="w-full text-sm">
        <caption className="sr-only">Your liabilities with outstanding balance, rate and EMI</caption>
        <thead>
          <tr>
            <th scope="col" className={th}>
              Liability
            </th>
            <th scope="col" className={`${th} text-right`}>
              Outstanding
            </th>
            <th scope="col" className={`${th} text-right`}>
              Rate
            </th>
            <th scope="col" className={`${th} text-right`}>
              EMI
            </th>
            <th scope="col" className={th}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {portfolio.liabilities.map(l => (
            <tr key={l.id} className="hover:bg-muted/50">
              <td className={td}>
                {l.name}
                <div className="text-xs text-muted-foreground">{labelForLiability(l.kind)}</div>
              </td>
              <td className={`${td} text-right font-mono text-[var(--loss)]`}>{inr(l.outstanding)}</td>
              <td className={`${td} text-right font-mono`}>{l.rate != null ? pct(l.rate) : '-'}</td>
              <td className={`${td} text-right font-mono`}>{l.emi ? inr(l.emi) : '-'}</td>
              <td className={td}>
                <RowMenu onEdit={() => onEdit(l)} onDelete={() => onDelete(l)} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td className={td}>Total owed</td>
            <td className={`${td} text-right font-mono text-[var(--loss)]`}>{inr(owed)}</td>
            <td className={td} />
            <td className={`${td} text-right font-mono`}>{emi ? inr(emi) : '-'}</td>
            <td className={td} />
          </tr>
        </tfoot>
      </table>
    </Card>
  );
}

function DrawerShell({
  title,
  desc,
  children,
  foot,
}: {
  title: string;
  desc: string;
  children: ReactNode;
  foot: ReactNode;
}) {
  return (
    <>
      <SheetHeader>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription className="sr-only">{desc}</SheetDescription>
      </SheetHeader>
      <div className="grid flex-1 content-start gap-4 px-4">{children}</div>
      <SheetFooter className="flex-row flex-wrap justify-end">{foot}</SheetFooter>
    </>
  );
}

function HoldingForm({
  h,
  onSave,
  onCancel,
}: {
  h?: Holding;
  onSave: (d: Omit<Holding, 'id'>, again: boolean) => void;
  onCancel: () => void;
}) {
  const init = () => ({
    name: h?.name ?? '',
    assetClass: (h?.assetClass ?? 'indian-equity') as AssetClass,
    qty: h ? String(h.quantity) : '',
    avg: h ? String(h.avgCost) : '',
    cur: h?.currentPrice != null ? String(h.currentPrice) : '',
    sector: h?.sector ?? '',
    cap: (h?.marketCap ?? 'na') as MarketCap,
    amfi: h?.amfiCode ?? '',
    date: h?.purchaseDate ?? '',
    note: h?.note ?? '',
  });
  const [f, setF] = useState(init);
  const [err, setErr] = useState('');
  const set = <K extends keyof ReturnType<typeof init>>(k: K, v: ReturnType<typeof init>[K]) =>
    setF(x => ({ ...x, [k]: v }));
  const cashLike = CASH_LIKE.includes(f.assetClass);
  const submit = (again: boolean) => {
    const name = f.name.trim();
    if (!name) return setErr('Name is required.');
    const data: Omit<Holding, 'id'> = {
      name,
      assetClass: f.assetClass,
      quantity: Number.parseFloat(f.qty) || (cashLike ? 1 : 0),
      avgCost: Number.parseFloat(f.avg) || 0,
    };
    const cur = Number.parseFloat(f.cur);
    if (Number.isFinite(cur)) data.currentPrice = cur;
    if (f.sector.trim()) data.sector = f.sector.trim();
    if (f.cap !== 'na') data.marketCap = f.cap;
    if (f.amfi.trim()) data.amfiCode = f.amfi.trim();
    if (f.date) data.purchaseDate = f.date;
    if (f.note.trim()) data.note = f.note.trim();
    setErr('');
    onSave(data, again);
    if (again) setF(init());
  };
  return (
    <DrawerShell
      title={h ? 'Edit holding' : 'Add holding'}
      desc="Enter the details of the holding."
      foot={
        <>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          {!h && (
            <Button variant="secondary" onClick={() => submit(true)}>
              Save and add another
            </Button>
          )}
          <Button onClick={() => submit(false)}>Save</Button>
        </>
      }
    >
      <form
        className="grid grid-cols-2 gap-3"
        onSubmit={e => {
          e.preventDefault();
          submit(false);
        }}
        onKeyDown={e => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            submit(false);
          }
        }}
      >
        <Field label="Name" full>
          <Input
            id="f-name"
            required
            value={f.name}
            onChange={e => set('name', e.target.value)}
            placeholder="HDFC Bank"
          />
        </Field>
        <Field label="Asset class">
          <NativeSelect
            className="w-full"
            id="f-class"
            value={f.assetClass}
            onChange={e => set('assetClass', e.target.value as AssetClass)}
            aria-label="Asset class"
          >
            {ASSET_CLASSES.map(a => (
              <NativeSelectOption key={a.value} value={a.value}>
                {a.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {!cashLike && (
          <Field label="Quantity">
            <Input type="number" step="any" value={f.qty} onChange={e => set('qty', e.target.value)} placeholder="10" />
          </Field>
        )}
        <Field label={cashLike ? 'Amount (₹)' : 'Avg cost / unit (₹)'}>
          <Input type="number" step="any" value={f.avg} onChange={e => set('avg', e.target.value)} placeholder="1500" />
        </Field>
        <Field label="Current price / unit (₹)">
          <Input
            type="number"
            step="any"
            value={f.cur}
            onChange={e => set('cur', e.target.value)}
            placeholder="optional"
          />
        </Field>
        <details className="col-span-2">
          <summary className="cursor-pointer py-2 text-sm font-medium text-primary">More details</summary>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Field label="Sector">
              <Input value={f.sector} onChange={e => set('sector', e.target.value)} placeholder="Financials" />
            </Field>
            <Field label="Market cap">
              <NativeSelect
                className="w-full"
                value={f.cap}
                onChange={e => set('cap', e.target.value as MarketCap)}
                aria-label="Market cap"
              >
                {(['na', 'large', 'mid', 'small'] as const).map(c => (
                  <NativeSelectOption key={c} value={c}>
                    {c === 'na' ? '-' : c[0].toUpperCase() + c.slice(1)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field label="AMFI code" hint="enables NAV auto-refresh">
              <Input value={f.amfi} onChange={e => set('amfi', e.target.value)} placeholder="122639" />
            </Field>
            <Field label="Purchase date" hint="enables XIRR">
              <Input type="date" value={f.date} onChange={e => set('date', e.target.value)} />
            </Field>
            <Field label="Note" full>
              <textarea
                className={textareaCls}
                value={f.note}
                onChange={e => set('note', e.target.value)}
                placeholder="optional"
              />
            </Field>
          </div>
        </details>
        {err && (
          <Alert variant="destructive" className="col-span-2">
            <AlertDescription>{err}</AlertDescription>
          </Alert>
        )}
      </form>
    </DrawerShell>
  );
}

function LiabilityForm({
  l,
  onSave,
  onCancel,
}: {
  l?: Liability;
  onSave: (d: Omit<Liability, 'id'>) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState({
    name: l?.name ?? '',
    kind: (l?.kind ?? 'home-loan') as LiabilityKind,
    out: l ? String(l.outstanding) : '',
    rate: l?.rate != null ? String(l.rate * 100) : '',
    emi: l?.emi != null ? String(l.emi) : '',
  });
  const [err, setErr] = useState('');
  const submit = () => {
    const name = f.name.trim();
    if (!name) return setErr('Name is required.');
    const data: Omit<Liability, 'id'> = { name, kind: f.kind, outstanding: Number.parseFloat(f.out) || 0 };
    const rate = Number.parseFloat(f.rate);
    if (Number.isFinite(rate)) data.rate = rate / 100;
    const emi = Number.parseFloat(f.emi);
    if (Number.isFinite(emi)) data.emi = emi;
    onSave(data);
  };
  return (
    <DrawerShell
      title={l ? 'Edit liability' : 'Add liability'}
      desc="Enter the details of the loan or card balance."
      foot={
        <>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={submit}>Save</Button>
        </>
      }
    >
      <form
        className="grid grid-cols-2 gap-3"
        onSubmit={e => {
          e.preventDefault();
          submit();
        }}
        onKeyDown={e => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            submit();
          }
        }}
      >
        <Field label="Name" full>
          <Input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Home Loan" />
        </Field>
        <Field label="Kind">
          <NativeSelect
            className="w-full"
            value={f.kind}
            onChange={e => setF({ ...f, kind: e.target.value as LiabilityKind })}
            aria-label="Kind"
          >
            {LIABILITY_KINDS.map(k => (
              <NativeSelectOption key={k.value} value={k.value}>
                {k.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Outstanding (₹)">
          <Input
            type="number"
            step="any"
            value={f.out}
            onChange={e => setF({ ...f, out: e.target.value })}
            placeholder="3000000"
          />
        </Field>
        <Field label="Rate (%)">
          <Input
            type="number"
            step="any"
            value={f.rate}
            onChange={e => setF({ ...f, rate: e.target.value })}
            placeholder="8.5"
          />
        </Field>
        <Field label="EMI (₹)">
          <Input
            type="number"
            step="any"
            value={f.emi}
            onChange={e => setF({ ...f, emi: e.target.value })}
            placeholder="optional"
          />
        </Field>
        {err && (
          <Alert variant="destructive" className="col-span-2">
            <AlertDescription>{err}</AlertDescription>
          </Alert>
        )}
      </form>
    </DrawerShell>
  );
}

function CasPanel({ onFile, onClose }: { onFile: (f: File) => void; onClose: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  return (
    <DrawerShell
      title="Import from CAS statement"
      desc="Drop the holdings JSON produced by the local CAS parser."
      foot={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <Button
        variant="outline"
        className={`h-auto flex-col gap-2 border-2 border-dashed py-8 ${drag ? 'border-primary bg-muted' : ''}`}
        onClick={() => ref.current?.click()}
        onDragOver={e => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f) onFile(f);
        }}
      >
        <Upload className="size-8" />
        <span>
          <strong>Drop the CAS holdings JSON here</strong>
          <br />
          or click to browse
        </span>
      </Button>
      <input
        ref={ref}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="CAS holdings JSON"
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
        }}
      />
      <Alert>
        <AlertTitle>The CAS PDF stays on your machine.</AlertTitle>
        <AlertDescription>
          Run the local parser once, then drop its JSON here:
          <pre className="mt-2 font-mono text-xs whitespace-pre-wrap">
            {'pip install casparser\npython scripts/import_cas.py cas.pdf -p YOURPAN -o cas.json'}
          </pre>
          Supports CAMS/KFintech and NSDL/CDSL CAS. The PDF is never uploaded anywhere.
        </AlertDescription>
      </Alert>
    </DrawerShell>
  );
}

function IndmoneyPanel({ onImport, onClose }: { onImport: (txt: string) => void; onClose: () => void }) {
  const [txt, setTxt] = useState('');
  const [err, setErr] = useState('');
  return (
    <DrawerShell
      title="Seed from INDmoney"
      desc="Paste a holdings JSON export to merge into your portfolio."
      foot={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              try {
                onImport(txt.trim());
              } catch (e) {
                setErr(`Invalid JSON: ${(e as Error).message}`);
              }
            }}
          >
            Import and merge
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">
        Privacy is the product: there is no live server connection. Export or copy your INDmoney holdings as a portfolio
        JSON and paste it below.
      </p>
      <Field label="Holdings JSON" full>
        <textarea
          className={`${textareaCls} min-h-44 font-mono`}
          value={txt}
          onChange={e => setTxt(e.target.value)}
          placeholder='{ "version": 1, "holdings": [], "liabilities": [] }'
        />
      </Field>
      {err && (
        <Alert variant="destructive">
          <AlertDescription>{err}</AlertDescription>
        </Alert>
      )}
    </DrawerShell>
  );
}
