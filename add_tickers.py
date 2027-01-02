#!/usr/bin/env python3
"""Adds tickers to the flat ticker list in fetch_stocks.py, skipping ones already there, and removes
duplicate entries (keeps the first). Safe to re-run. Backup goes to ~/, outside the repo."""
import os, re, shutil, sys, time

PATH = sys.argv[1] if len(sys.argv) > 1 else "fetch_stocks.py"
NEW = ["GOOG", "SPY", "AAPL", "IVV", "WDC", "SE", "MA", "SHOP", "V", "NU", "SNOW", "MRVL", "VOO", "NSC", "DHR",
       "COST", "JPM", "C", "LLY", "IBIT", "MELI", "CRDO", "BAC", "ALAB", "GEV", "CRM", "ETN", "MS", "HUT", "DRAM",
       "CPNG", "RTX", "RDDT", "LITE", "SIMO", "ADI", "EQIX", "PG", "SKHY", "HD"]

s = open(PATH, encoding="utf-8").read()
anchor = s.find('"UFO"')
if anchor < 0:
    sys.exit('Could not find "UFO" in %s, so I cannot locate the ticker list. File left unchanged.' % PATH)
start = s.rfind("[", 0, anchor)
end = s.find("]", anchor)
if start < 0 or end < 0:
    sys.exit("Could not find the brackets around the ticker list. File left unchanged.")
block = s[start + 1:end]
TOK = r'"([A-Za-z0-9.\-^=]+)"\s*,?\s*'

# 1. drop duplicate entries (keep the first occurrence)
seen, dropped = set(), []
def keep_first(m):
    t = m.group(1)
    if t in seen:
        dropped.append(t); return ""
    seen.add(t); return m.group(0)
block = re.sub(TOK, keep_first, block)

# 2. add the new tickers that are not there yet
add = [t for t in dict.fromkeys(NEW) if t not in seen]
skipped = [t for t in dict.fromkeys(NEW) if t in seen]
if add:
    line_start = s.rfind("\n", 0, anchor) + 1
    indent = re.match(r"[ \t]*", s[line_start:]).group(0)
    body = block.rstrip()
    if body and not body.endswith(","):
        body += ","
    lines = [indent + ", ".join('"%s"' % t for t in add[i:i + 10]) + "," for i in range(0, len(add), 10)]
    close_indent = re.match(r"[ \t]*", s[s.rfind("\n", 0, end) + 1:end]).group(0) if s[s.rfind("\n", 0, end) + 1:end].strip() == "" else ""
    block = body + "\n" + "\n".join(lines) + "\n" + close_indent

if not add and not dropped:
    print("Nothing to change: every ticker is already in the list."); sys.exit(0)

new_s = s[:start + 1] + block + s[end:]
compile(new_s, PATH, "exec")                      # refuse to write anything that is not valid Python
backup = os.path.expanduser("~/" + os.path.basename(PATH) + time.strftime(".backup-%Y%m%d-%H%M%S"))
shutil.copy2(PATH, backup)
open(PATH, "w", encoding="utf-8").write(new_s)
print("Added %d tickers: %s" % (len(add), ", ".join(add)))
print("Already in the list, skipped: %s" % (", ".join(skipped) or "none"))
print("Duplicate entries removed: %s" % (", ".join(dropped) or "none"))
print("Backup saved outside the repo:", backup)
print("Next: python3 fetch_stocks.py   (check for failures), then ./deploy.sh")
