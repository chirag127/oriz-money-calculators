#!/usr/bin/env python3
"""
import_cas.py — seed oriz-networth holdings from a Consolidated Account
Statement (CAS) PDF, using casparser (MIT). LOCAL + OPTIONAL.

The CAS PDF is sensitive (PAN, folios, valuations). This script processes it
ENTIRELY on your machine and writes only the resulting holdings JSON. The PDF
and casparser's raw JSON are git-ignored (*.pdf, cas*.json). Never commit them.

Supported statements (free, no Account Aggregator / FIU license needed):
  - CAMS / KFintech mutual-fund CAS (the statement emailed to you)
  - NSDL / CDSL demat CAS (equities + MFs + bonds)

NOT supported: MF Central's own consolidated PDF format — request the
CAMS/KFintech CAS instead.

Usage:
  pip install casparser
  python scripts/import_cas.py path/to/cas.pdf --password YOURPAN --out data/holdings.json
  # merge into an existing ledger instead of overwriting:
  python scripts/import_cas.py cas.pdf -p PWD --out data/holdings.json --merge

Maps:
  MF scheme  -> holding {assetClass: mutual-fund, amfiCode, isin, quantity=close, avgCost, currentPrice=nav}
  demat equity -> holding {assetClass: indian-equity, isin, quantity=balance, currentPrice=nav}
"""
import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone


def slug(*parts: str) -> str:
    s = "-".join(p for p in parts if p)
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s or "h"


def num(x, default=0.0) -> float:
    """casparser uses string decimals for precision; coerce safely."""
    if x is None:
        return default
    try:
        return float(str(x).replace(",", ""))
    except (ValueError, TypeError):
        return default


def mf_holdings(data: dict) -> list[dict]:
    out = []
    for folio in data.get("folios", []):
        amc = folio.get("amc", "")
        folio_id = folio.get("folio", "")
        for sch in folio.get("schemes", []):
            close = num(sch.get("close") or sch.get("close_calculated"))
            if close <= 0:
                continue  # closed / zero-balance scheme
            val = sch.get("valuation", {}) or {}
            nav = num(val.get("nav"))
            cost = num(val.get("cost"))
            avg_cost = round(cost / close, 4) if close else nav
            h = {
                "id": slug("mf", folio_id, sch.get("isin") or sch.get("amfi") or sch.get("scheme", "")),
                "name": (sch.get("scheme") or "Mutual Fund").strip(),
                "assetClass": "mutual-fund",
                "quantity": close,
                "avgCost": avg_cost,
            }
            if nav:
                h["currentPrice"] = nav
            if sch.get("amfi"):
                h["amfiCode"] = str(sch["amfi"])
            if sch.get("isin"):
                h["isin"] = sch["isin"]
            if amc:
                h["note"] = f"{amc} · folio {folio_id}"
            out.append(h)
    return out


def demat_holdings(data: dict) -> list[dict]:
    out = []
    for acct in data.get("accounts", []):
        for eq in acct.get("equities", []):
            bal = num(eq.get("balance"))
            if bal <= 0:
                continue
            nav = num(eq.get("nav") or eq.get("price"))
            h = {
                "id": slug("eq", eq.get("isin") or eq.get("name", "")),
                "name": (eq.get("name") or "Equity").strip(),
                "assetClass": "indian-equity",
                "quantity": bal,
                "avgCost": nav,  # CAS gives market value, not cost basis — user can edit
            }
            if nav:
                h["currentPrice"] = nav
            if eq.get("isin"):
                h["isin"] = eq["isin"]
            h["note"] = "seeded from demat CAS — set your avg cost"
            out.append(h)
        # demat CAS can also carry MFs
        for mf in acct.get("mutual_funds", []):
            bal = num(mf.get("balance"))
            if bal <= 0:
                continue
            nav = num(mf.get("nav"))
            h = {
                "id": slug("mf", mf.get("isin") or mf.get("amfi") or mf.get("name", "")),
                "name": (mf.get("name") or "Mutual Fund").strip(),
                "assetClass": "mutual-fund",
                "quantity": bal,
                "avgCost": nav,
            }
            if nav:
                h["currentPrice"] = nav
            if mf.get("amfi"):
                h["amfiCode"] = str(mf["amfi"])
            if mf.get("isin"):
                h["isin"] = mf["isin"]
            out.append(h)
    return out


def parse_cas(pdf: str, password: str | None) -> dict:
    try:
        import casparser
    except ImportError:
        sys.exit("casparser not installed. Run: pip install casparser")
    return casparser.read_cas_pdf(pdf, password or "")


def main() -> None:
    ap = argparse.ArgumentParser(description="Seed oriz-networth holdings from a CAS PDF (local, casparser).")
    ap.add_argument("pdf", help="path to the CAMS/KFintech or NSDL/CDSL CAS PDF")
    ap.add_argument("-p", "--password", default=os.environ.get("CAS_PASSWORD"), help="PDF password (usually your PAN)")
    ap.add_argument("-o", "--out", default="data/holdings.json", help="output holdings JSON (default data/holdings.json)")
    ap.add_argument("--merge", action="store_true", help="merge into existing --out instead of overwriting")
    args = ap.parse_args()

    data = parse_cas(args.pdf, args.password)
    holdings = mf_holdings(data) + demat_holdings(data)
    if not holdings:
        sys.exit("no holdings with a positive balance found in this CAS")

    portfolio = {"version": 1, "holdings": [], "liabilities": []}
    if args.merge and os.path.exists(args.out):
        with open(args.out, encoding="utf-8") as f:
            portfolio = json.load(f)
    # de-dupe by id (CAS re-import updates in place)
    by_id = {h["id"]: h for h in portfolio.get("holdings", [])}
    for h in holdings:
        by_id[h["id"]] = h
    portfolio["version"] = 1
    portfolio["holdings"] = list(by_id.values())
    portfolio.setdefault("liabilities", [])
    portfolio["updatedAt"] = datetime.now(timezone.utc).isoformat()

    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(portfolio, f, indent=2)
        f.write("\n")
    print(f"wrote {len(portfolio['holdings'])} holdings to {args.out} ({len(holdings)} from CAS)")
    print("Review avg cost for demat equities — CAS reports market value, not cost basis.")


if __name__ == "__main__":
    main()
