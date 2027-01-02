#!/usr/bin/env python3
"""
fetch_13f.py - pull hedge fund 13F holdings from SEC EDGAR for MortgageIQ.

For each fund in funds_13f_config.json it:
  1. finds the fund's SEC filer (CIK)                     (--resolve, one time)
  2. downloads the latest two 13F-HR filings              (SEC submissions API + filing text)
  3. aggregates holdings by CUSIP, ranks the top N, and compares with the prior quarter
  4. maps CUSIPs to tickers with OpenFIGI (cached in cusip_tickers.json)
  5. lists the tickers your app does not track yet        (compares with stocks_live.json)
and writes everything to funds_13f.json.

Setup (once):
  export SEC_USER_AGENT="Your Name you@example.com"   # SEC requires a contact in the User-Agent
  export OPENFIGI_API_KEY="..."                       # optional and free, makes ticker mapping faster

Usage:
  python3 fetch_13f.py --resolve              # match fund names to SEC filers, pin the unique matches
  python3 fetch_13f.py                        # fetch every fund that has a CIK -> funds_13f.json
  python3 fetch_13f.py --only "Lone Pine"     # one fund (writes funds_13f_partial.json)
  python3 fetch_13f.py --period 2026-06-30    # use the filings for that quarter-end, not the latest

Notes:
  * 13F covers US-listed long positions and listed options at quarter-end, filed up to 45 days later.
  * Values are in US dollars (filings since January 2023). Option rows show the notional value
    of the underlying shares.
  * Amendments (13F-HR/A) are ignored; the original filing for each quarter is used.
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
CONFIG = HERE / "funds_13f_config.json"
OUT = HERE / "funds_13f.json"
OUT_PARTIAL = HERE / "funds_13f_partial.json"
CACHE = HERE / ".13f_cache"
CUSIP_MAP = HERE / "cusip_tickers.json"
STOCKS = HERE / "stocks_live.json"
OPENFIGI_URL = "https://api.openfigi.com/v3/mapping"


# --------------------------------------------------------------------------- helpers

def load_json(path, default):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def norm(s):
    """Uppercase words with punctuation removed: 'D. E. Shaw & Co.' -> ['D','E','SHAW','CO']."""
    return re.sub(r"[^A-Z0-9]+", " ", s.upper()).split()


def fmt_num(x):
    x = float(x)
    return int(x) if x.is_integer() else round(x, 4)


class Http:
    """requests wrapper for sec.gov: declared User-Agent, <= 5 requests/second, retries."""

    def __init__(self):
        ua = os.environ.get("SEC_USER_AGENT", "").strip()
        if "@" not in ua:
            sys.exit('Set SEC_USER_AGENT first, for example:\n'
                     '  export SEC_USER_AGENT="Your Name you@example.com"\n'
                     "The SEC requires a contact in the User-Agent of every script.")
        self.s = requests.Session()
        self.s.headers.update({"User-Agent": ua, "Accept-Encoding": "gzip, deflate"})
        self.last = 0.0

    def get(self, url, stream=False, retries=4):
        for n in range(retries):
            wait = 0.2 - (time.time() - self.last)
            if wait > 0:
                time.sleep(wait)
            self.last = time.time()
            try:
                r = self.s.get(url, timeout=90, stream=stream)
            except requests.RequestException:
                if n == retries - 1:
                    raise
                time.sleep(3 * (n + 1))
                continue
            if r.status_code in (429, 503):
                time.sleep(15 * (n + 1))
                continue
            r.raise_for_status()
            return r
        raise RuntimeError("SEC kept rate-limiting or failing: " + url)


# --------------------------------------------------------------------------- step 1: resolve funds to SEC filers

def quarters_back(n=5):
    today = dt.date.today()
    y, q = today.year, (today.month - 1) // 3 + 1
    out = []
    for _ in range(n):
        out.append((y, q))
        q -= 1
        if q == 0:
            y, q = y - 1, 4
    return out


def scan_13f_index(http, year, qtr):
    """Yield (name, cik, filed) for original 13F-HR rows in one quarterly form.idx.
    The file is sorted by form type, so we stop reading once the 13F block is behind us."""
    url = "https://www.sec.gov/Archives/edgar/full-index/%d/QTR%d/form.idx" % (year, qtr)
    try:
        r = http.get(url, stream=True)
    except requests.HTTPError:
        return
    seen, misses = False, 0
    for raw in r.iter_lines():
        line = raw.decode("latin-1") if isinstance(raw, bytes) else raw
        if line.startswith("13F-HR"):
            seen, misses = True, 0
            parts = line.split()
            if parts[0] == "13F-HR" and len(parts) >= 5:
                yield " ".join(parts[1:-3]), int(parts[-3]), parts[-2]
        elif seen:
            misses += 1
            if misses > 500:
                break
    r.close()


def resolve(http, cfg):
    need = [f for f in cfg["funds"] if not f.get("cik")]
    if not need:
        print("Every fund already has a CIK.")
        return
    filers = {}
    for y, q in quarters_back(5):
        print("  reading %d Q%d 13F filer list ..." % (y, q), flush=True)
        for name, cik, filed in scan_13f_index(http, y, q):
            if cik not in filers or filed > filers[cik]["filed"]:
                filers[cik] = {"name": name, "filed": filed, "words": set(norm(name))}
    print("  %d 13F filers found in the last 5 quarters\n" % len(filers))
    hits_by_search = {}
    pinned = 0
    for f in need:
        key = f["search"]
        if key not in hits_by_search:
            words = norm(key)
            hits_by_search[key] = sorted(
                ((c, v) for c, v in filers.items() if all(w in v["words"] for w in words)),
                key=lambda kv: kv[1]["name"])
        hits = hits_by_search[key]
        print("%s   (search: %s)" % (f["fund"], key))
        if not hits:
            print("    NO MATCH - change 'search' in funds_13f_config.json, or set 'cik' by hand")
        for c, v in hits[:8]:
            print("    CIK %-8d %-55s last filed %s" % (c, v["name"], v["filed"]))
        if len(hits) > 8:
            print("    ... and %d more" % (len(hits) - 8))
        if len(hits) == 1:
            f["cik"] = hits[0][0]
            pinned += 1
            print("    -> pinned")
        elif len(hits) > 1:
            print("    -> AMBIGUOUS: put the right number in this fund's 'cik' field")
    left = sum(1 for f in cfg["funds"] if not f.get("cik"))
    print("\nPinned %d this run. %d funds still need a CIK." % (pinned, left))


# --------------------------------------------------------------------------- step 2: read 13F filings

def list_13f(sub):
    """Original 13F-HR filings from a submissions JSON, newest report period first."""
    rec = sub["filings"]["recent"]
    by_period = {}
    for i, form in enumerate(rec["form"]):
        if form != "13F-HR":
            continue
        row = {"acc": rec["accessionNumber"][i], "report": rec["reportDate"][i],
               "filed": rec["filingDate"][i]}
        old = by_period.get(row["report"])
        if not old or row["filed"] > old["filed"]:
            by_period[row["report"]] = row
    return sorted(by_period.values(), key=lambda r: r["report"], reverse=True)


def parse_infotable(xml):
    root = ET.fromstring(xml)
    rows = []
    for el in root.iter():
        if el.tag.split("}")[-1] != "infoTable":
            continue
        d = {}
        for c in el.iter():
            d.setdefault(c.tag.split("}")[-1], (c.text or "").strip())
        try:
            rows.append({
                "name": d["nameOfIssuer"],
                "cusip": d["cusip"].upper(),
                "value": float(d["value"].replace(",", "")),
                "shares": float(d["sshPrnamt"].replace(",", "")),
                "unit": d.get("sshPrnamtType", "SH").upper(),
                "put_call": d.get("putCall", "").upper(),
            })
        except (KeyError, ValueError):
            continue
    return rows


def load_infotable(http, cik, acc):
    """Download the filing's full text once and cache its information table."""
    CACHE.mkdir(exist_ok=True)
    path = CACHE / (acc + ".xml")
    if path.exists():
        xml = path.read_text(encoding="utf-8")
    else:
        url = "https://www.sec.gov/Archives/edgar/data/%d/%s/%s.txt" % (int(cik), acc.replace("-", ""), acc)
        text = http.get(url).content.decode("utf-8", "replace")
        m = re.search(r"<(?:\w+:)?informationTable\b.*?</(?:\w+:)?informationTable>", text, re.S)
        if not m:
            raise ValueError("no information table found in filing " + acc)
        xml = m.group(0)
        path.write_text(xml, encoding="utf-8")
    rows = parse_infotable(xml)
    if not rows:
        raise ValueError("information table of %s had no readable rows" % acc)
    return rows


def aggregate(rows):
    agg = {}
    for r in rows:
        a = agg.setdefault((r["cusip"], r["put_call"]), {
            "cusip": r["cusip"], "name": r["name"], "put_call": r["put_call"],
            "unit": r["unit"], "shares": 0.0, "value": 0.0})
        a["shares"] += r["shares"]
        a["value"] += r["value"]
    return agg


def build_positions(cur, prev, top_n):
    """Top `top_n` share/convertible positions AND top `top_n` option rows, each ranked within its own
    class, returned together in value order. Weights are a share of the stock book (option rows have
    none: their value is the underlying's notional, so a % of the book would be misleading)."""
    total = sum(a["value"] for a in cur.values()) or 1.0
    stock_total = sum(a["value"] for a in cur.values() if not a["put_call"])
    stocks = sorted((a for a in cur.values() if not a["put_call"]), key=lambda a: -a["value"])[:top_n]
    opts = sorted((a for a in cur.values() if a["put_call"]), key=lambda a: -a["value"])[:top_n]
    class_rank = {id(a): i for grp in (stocks, opts) for i, a in enumerate(grp, 1)}
    positions = []
    for a in sorted(stocks + opts, key=lambda a: -a["value"]):
        p = prev.get((a["cusip"], a["put_call"])) if prev is not None else None
        chg = a["shares"] - p["shares"] if p else None
        if prev is None:
            status, chg_pct = "n/a", None
        elif not p:
            status, chg_pct = "new", None
            chg = a["shares"]
        else:
            status = "unchanged" if chg == 0 else ("up" if chg > 0 else "down")
            chg_pct = round(100.0 * chg / p["shares"], 2) if p["shares"] else None
        positions.append({
            "rank": class_rank[id(a)], "cusip": a["cusip"], "name": a["name"], "put_call": a["put_call"],
            "unit": a["unit"], "shares": fmt_num(a["shares"]), "value": fmt_num(a["value"]),
            "pct_portfolio": None if a["put_call"] else round(100.0 * a["value"] / (stock_total or 1.0), 2),
            "change_shares": None if chg is None else fmt_num(chg),
            "change_pct": chg_pct, "status": status})
    exits = []
    if prev is not None:
        gone = sorted((v for k, v in prev.items() if k not in cur), key=lambda a: -a["value"])
        keep = [a for a in gone if not a["put_call"]][:10] + [a for a in gone if a["put_call"]][:5]
        for a in sorted(keep, key=lambda a: -a["value"]):
            exits.append({"cusip": a["cusip"], "name": a["name"], "put_call": a["put_call"],
                          "shares": fmt_num(a["shares"]), "value": fmt_num(a["value"])})
    return total, stock_total, positions, exits


def process_filer(http, cik, funds, top_n, period):
    sub = http.get("https://data.sec.gov/submissions/CIK%010d.json" % int(cik)).json()
    filings = list_13f(sub)
    if period:
        filings = [f for f in filings if f["report"] <= period]
    if not filings:
        raise ValueError("no 13F-HR filings found" + (" on or before " + period if period else ""))
    if period and filings[0]["report"] != period:
        raise ValueError("no 13F-HR for %s (latest on or before it is %s)" % (period, filings[0]["report"]))
    cur_f = filings[0]
    prev_f = filings[1] if len(filings) > 1 else None
    cur = aggregate(load_infotable(http, cik, cur_f["acc"]))
    prev = aggregate(load_infotable(http, cik, prev_f["acc"])) if prev_f else None
    total, stock_total, positions, exits = build_positions(cur, prev, top_n)
    return {
        "filer": sub.get("name", ""), "cik": int(cik),
        "funds": [{"fund": f["fund"], "return_2026": f.get("return_2026"), "strategy": f.get("strategy"),
                   "screenshot_top": f.get("screenshot_top", [])} for f in funds],
        "period": cur_f["report"], "filed": cur_f["filed"], "accession": cur_f["acc"],
        "prior_period": prev_f["report"] if prev_f else None,
        "total_value": fmt_num(total), "stock_value": fmt_num(stock_total),
        "num_positions": len(cur),
        "num_stock_positions": sum(1 for a in cur.values() if not a["put_call"]),
        "num_option_positions": sum(1 for a in cur.values() if a["put_call"]),
        "positions": positions, "exits": exits}


# --------------------------------------------------------------------------- step 3: CUSIP -> ticker (OpenFIGI)

US_EXCH = {"US", "UN", "UQ", "UA", "UW", "UR", "UP", "UF", "UB", "UV"}   # US composite + main US venues


def _best_listing(data):
    """Pick the US equity listing from an OpenFIGI result list (None if there isn't one)."""
    eq = [d for d in data if d.get("ticker") and d.get("marketSector") in (None, "Equity")]
    for d in eq:
        if d.get("exchCode") in US_EXCH or d.get("exchCode") is None:
            return {"ticker": d["ticker"], "name": d.get("name")}
    return None


def _figi_lookup(ids, id_type, exch, headers, batch, pause):
    """Returns ({id: [data...]}, ok). ok=False if OpenFIGI refused or rate-limited us for good."""
    out = {}
    for i in range(0, len(ids), batch):
        chunk = ids[i:i + batch]
        body = []
        for c in chunk:
            job = {"idType": id_type, "idValue": c}
            if exch:
                job["exchCode"] = "US"
            body.append(job)
        resp = None
        for attempt in range(5):
            resp = requests.post(OPENFIGI_URL, headers=headers, data=json.dumps(body), timeout=60)
            if resp.status_code == 429:
                time.sleep(30 * (attempt + 1))
                continue
            break
        if resp is None or resp.status_code != 200:
            print("  OpenFIGI returned %s for %s lookups; re-run later to finish"
                  % (resp.status_code if resp is not None else "no response", id_type))
            return out, False
        for c, res in zip(chunk, resp.json()):
            out[c] = (res or {}).get("data") or []
        time.sleep(pause)
    return out, True


def map_cusips(cusips, cache):
    """CUSIP -> ticker. Tries, in order: ID_CUSIP on US exchanges; ID_CINS for letter-leading
    codes (foreign issuers such as ASML, Seagate, Nebius); ID_CUSIP without the exchange filter,
    accepting only a US listing. A confirmed miss is stored as {"ticker": None, "v": 2} so it
    isn't retried forever; old-style None entries are retried once."""
    todo = sorted(c for c in cusips if c not in cache or cache[c] is None)
    if not todo:
        return
    key = os.environ.get("OPENFIGI_API_KEY", "").strip()
    batch, pause = (100, 0.5) if key else (10, 2.6)   # free tier: 25 requests/min, 10 jobs each
    headers = {"Content-Type": "application/json"}
    if key:
        headers["X-OPENFIGI-APIKEY"] = key
    print("  mapping %d CUSIPs to tickers (OpenFIGI%s) ..." % (len(todo), "" if key else ", no key: slower"),
          flush=True)

    def save():
        CUSIP_MAP.write_text(json.dumps(cache, indent=0, sort_keys=True), encoding="utf-8")

    passes = [("ID_CUSIP", True, lambda c: True),
              ("ID_CINS", False, lambda c: c[:1].isalpha()),
              ("ID_CUSIP", False, lambda c: True)]
    pending, all_ok = todo, True
    for id_type, exch, applies in passes:
        ids = [c for c in pending if applies(c)]
        if not ids:
            continue
        found, ok = _figi_lookup(ids, id_type, exch, headers, batch, pause)
        all_ok = all_ok and ok
        for c, data in found.items():
            hit = _best_listing(data)
            if hit:
                cache[c] = hit
        pending = [c for c in pending if not cache.get(c)]
        save()
        if not ok:
            break
    if all_ok:                      # every pass completed: what is left really has no US ticker
        for c in pending:
            cache[c] = {"ticker": None, "name": None, "v": 2}
        save()
    if pending and all_ok:
        print("  %d CUSIPs have no US ticker in OpenFIGI (shown by issuer name)" % len(pending))


# --------------------------------------------------------------------------- run

def run(http, cfg, only=None, period=None, top_n=None):
    top_n = top_n or cfg.get("top_n", 25)
    groups = {}
    for f in cfg["funds"]:
        if only and only.lower() not in f["fund"].lower():
            continue
        if not f.get("cik"):
            print("  skip (no CIK yet): " + f["fund"])
            continue
        groups.setdefault(int(f["cik"]), []).append(f)
    records, errors = [], []
    for cik, funds in groups.items():
        label = " / ".join(x["fund"] for x in funds)
        try:
            records.append(process_filer(http, cik, funds, top_n, period))
            print("  ok: %s" % label, flush=True)
        except Exception as e:  # keep going, report at the end
            errors.append({"funds": label, "cik": cik, "error": str(e)})
            print("  FAILED: %s -> %s" % (label, e))

    cache = load_json(CUSIP_MAP, {})
    map_cusips({p["cusip"] for r in records for p in r["positions"] + r["exits"]}, cache)
    for r in records:
        for p in r["positions"] + r["exits"]:
            t = ((cache.get(p["cusip"]) or {}).get("ticker") or "").replace("/", "-")
            p["ticker"] = t or None
            p["symbol"] = (t or p["name"]) + ((" " + p["put_call"]) if p["put_call"] else "")

    tracked = {k for k in load_json(STOCKS, {}) if not k.startswith("_")}
    held = defaultdict(lambda: {"filers": set(), "value": 0.0, "name": ""})
    for r in records:
        for p in r["positions"]:
            t = p["ticker"]
            if p["put_call"]:            # option rows show the underlying's notional value: not a holding to track
                continue
            if t and t not in tracked:
                h = held[t]
                h["filers"].add(r["filer"])
                h["value"] += p["value"]
                h["name"] = p["name"]
    untracked = [{"ticker": t, "name": h["name"], "filers": len(h["filers"]), "value": fmt_num(h["value"])}
                 for t, h in sorted(held.items(), key=lambda kv: (-len(kv[1]["filers"]), -kv[1]["value"]))]
    return records, untracked, errors, len(tracked)


def build_output(cfg, records, untracked, errors, top_n):
    """The JSON document the Hedge Fund Watchlist tab reads."""
    return {"_meta": {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "source": "SEC EDGAR Form 13F-HR; tickers via OpenFIGI", "value_units": "USD",
        "top_n": top_n, "filers": len(records), "errors": errors,
        "funds_configured": len(cfg["funds"]),
        "funds_without_cik": [f["fund"] for f in cfg["funds"] if not f.get("cik")],
        "untracked": untracked}, "filers": records}


def report(records, untracked, errors, n_tracked):
    print("\n=== Summary ===")
    for r in records:
        top3 = [p["symbol"] for p in r["positions"][:3]]                       # overall by value, like the screenshot
        top_stocks = [p["symbol"] for p in r["positions"] if not p["put_call"]][:3]
        # screenshot entries look like "SPY puts" / "NVDA"; compare as "SPY PUT" / "NVDA"
        shot = set()
        for f in r["funds"]:
            for s in f["screenshot_top"]:
                w = s.upper().split()
                if w:
                    shot.add(" ".join([w[0]] + [x.rstrip("S") for x in w[1:]]))
        note = ("top 3 matches screenshot: %d of %d" % (len(set(top3) & shot), len(shot))) if shot else ""
        print("%-30s %s %5d stocks $%6.1fB (+%d options)  top stocks: %-22s %s" % (
            r["filer"][:30], r["period"], r["num_stock_positions"], r["stock_value"] / 1e9,
            r["num_option_positions"], ", ".join(top_stocks), note))
    if errors:
        print("\nFailed (%d):" % len(errors))
        for e in errors:
            print("  %s: %s" % (e["funds"], e["error"]))
    print("\n=== Top-position tickers your app does not track yet (%d tracked now) ===" % n_tracked)
    print("%-8s %-7s %10s  %s" % ("ticker", "filers", "value $M", "issuer"))
    for u in untracked[:40]:
        print("%-8s %-7d %10.0f  %s" % (u["ticker"], u["filers"], u["value"] / 1e6, u["name"]))
    if len(untracked) > 40:
        print("... %d more in funds_13f.json under _meta.untracked" % (len(untracked) - 40))
    if untracked:
        print("\nPaste-ready (top 40):")
        print(", ".join('"%s"' % u["ticker"] for u in untracked[:40]))


def main():
    ap = argparse.ArgumentParser(description="Pull hedge fund 13F holdings from SEC EDGAR.")
    ap.add_argument("--resolve", action="store_true", help="match fund names to SEC filers (CIKs)")
    ap.add_argument("--only", help="only funds whose name contains this text")
    ap.add_argument("--period", help="quarter-end to use, e.g. 2026-06-30 (default: latest)")
    ap.add_argument("--top", type=int, help="positions per fund (default from config, 25)")
    args = ap.parse_args()

    cfg = load_json(CONFIG, None)
    if not cfg:
        sys.exit("Could not read " + str(CONFIG))
    http = Http()
    if args.resolve:
        resolve(http, cfg)
        CONFIG.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")
        print("Saved " + CONFIG.name)
        return

    records, untracked, errors, n_tracked = run(http, cfg, args.only, args.period, args.top)
    if not records:
        sys.exit("Nothing fetched. Run with --resolve first if the funds have no CIK yet.")
    out = build_output(cfg, records, untracked, errors, args.top or cfg.get("top_n", 25))
    path = OUT_PARTIAL if args.only else OUT
    path.write_text(json.dumps(out, indent=1), encoding="utf-8")
    report(records, untracked, errors, n_tracked)
    print("\nWrote " + path.name)


if __name__ == "__main__":
    main()
