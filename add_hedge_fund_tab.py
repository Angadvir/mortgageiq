#!/usr/bin/env python3
"""Adds the 'Hedge Fund Watchlist' page to Mortgage_IQ_Portfolio_App.html.
Safe to re-run (does nothing if already applied). Backup goes to ~/, outside the repo."""
import os, re, shutil, sys, time

HTML = sys.argv[1] if len(sys.argv) > 1 else "Mortgage_IQ_Portfolio_App.html"
s = open(HTML, encoding="utf-8").read()
if "page-hedgefunds" in s or "initHedgeFundsPage" in s:
    print("Already applied - nothing to do."); sys.exit(0)
if "@@SIGNALS_START@@" not in s or "@@SIGNALS_END@@" not in s:
    sys.exit("Refusing to edit: the @@SIGNALS_START@@/@@SIGNALS_END@@ markers are missing from this file.")

def sub_once(pattern, repl, text, what, flags=0):
    new, n = re.subn(pattern, repl, text, count=0, flags=flags)
    if n != 1:
        sys.exit(f"Could not patch ({what}): expected 1 match, found {n}. File left unchanged.")
    return new

# 1. sidebar item, right after the RSS Feeds item
NAV = '''
    <div class="nav-item" onclick="navTo('hedgefunds')">
      <svg class="nav-icon" viewBox="0 0 16 16" fill="none"><path d="M2 13V9M6 13V5M10 13V7M14 13V2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
      Hedge Fund Watchlist
    </div>'''
s = sub_once(r'(<div class="nav-item" onclick="navTo\(\'rss\'\)">.*?RSS Feeds\s*</div>)',
             lambda m: m.group(1) + NAV, s, "sidebar item", re.S)

# 2. page title
s = sub_once(r"(rss:'RSS Feeds',)", r"\1 hedgefunds:'Hedge Fund Watchlist',", s, "PAGE_TITLES")

# 3. load data when the page is opened
s = sub_once(r"(if\(page==='rss'\)\s+initRssPage\(\);)",
             r"\1\n  if(page==='hedgefunds') initHedgeFundsPage();", s, "navTo hook")

# 4. page container + loader (page is created next to the RSS page so it inherits the same layout)
BLOCK = '''
<script>
/* ===== Hedge Fund Watchlist (13F) ===== */
(function(){
  var rss = document.getElementById('page-rss');
  if (!rss) return;
  var pg = document.createElement('div');
  pg.className = 'page';
  pg.id = 'page-hedgefunds';
  pg.innerHTML = '<div id="hfwRoot" style="padding:4px 0 24px"></div>';
  rss.parentNode.insertBefore(pg, rss.nextSibling);
})();

function initHedgeFundsPage() {
  var root = document.getElementById('hfwRoot');
  if (!root || root.getAttribute('data-loaded') === '1') return;
  function go() { root.setAttribute('data-loaded', '1'); HFWatchlist.load(root, 'funds_13f.json'); }
  if (window.HFWatchlist) { go(); return; }
  root.innerHTML = '<div style="padding:24px;color:#8b93a1">Loading…</div>';
  var sc = document.createElement('script');
  sc.src = 'hf_watchlist.js?v=' + Date.now();
  sc.onload = go;
  sc.onerror = function () {
    root.innerHTML = '<div style="padding:24px;color:#f87171">Could not load hf_watchlist.js. Make sure it sits in the same folder as this HTML file, and that the app is opened through a web server (python3 -m http.server 8000) or GitHub Pages, not file://.</div>';
  };
  document.head.appendChild(sc);
}
</script>
'''
s = sub_once(r"(</body>)", lambda m: BLOCK + m.group(1), s, "</body>", re.I)

backup = os.path.expanduser("~/" + os.path.basename(HTML) + time.strftime(".backup-%Y%m%d-%H%M%S"))
shutil.copy2(HTML, backup)
open(HTML, "w", encoding="utf-8").write(s)
print("Patched", HTML)
print("Backup saved outside the repo:", backup)
print("Next: copy hf_watchlist.js into the same folder, then run ./deploy.sh")
