/*!
 * hf_watchlist.js - "Hedge Fund Watchlist" tab for MortgageIQ.
 * Renders funds_13f.json (written by fetch_13f.py). No dependencies; injects its own CSS.
 *
 *   HFWatchlist.load(rootElement, "funds_13f.json");   // fetch the file and render
 *   HFWatchlist.render(rootElement, dataObject);       // render data you already have
 */
(function (global) {
  "use strict";

  var CSS = `
.hfw{--bg:#0e1116;--panel:#151a22;--panel2:#1b222c;--line:#262e3a;--text:#e6edf3;--muted:#8b98a9;
  --accent:#c084fc;--up:#34d399;--down:#f87171;--amber:#fbbf24;--blue:#38bdf8;
  color:var(--text);font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  max-width:1260px;margin:0 auto;padding:4px 2px 40px}
.hfw *{box-sizing:border-box}
.hfw h2{margin:0;font-size:22px;letter-spacing:-.01em}
.hfw .muted{color:var(--muted)} .hfw .sm{font-size:12px}
.hfw .up{color:var(--up)} .hfw .down{color:var(--down)} .hfw .new{color:var(--amber)}
.hfw-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-end;flex-wrap:wrap;margin-bottom:14px}
.hfw-sub{color:var(--muted);margin:4px 0 0}
.hfw-note{color:var(--muted);font-size:12px;max-width:440px}
.hfw-sample{background:#3b2a05;border:1px solid #7a5a0a;color:#fde68a;padding:9px 13px;border-radius:8px;margin-bottom:12px;font-size:13px}
.hfw-warn{background:var(--panel);border:1px solid var(--line);border-left:3px solid var(--amber);padding:8px 12px;border-radius:8px;margin-bottom:12px;font-size:12.5px;color:var(--muted)}
.hfw-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(176px,1fr));gap:10px;margin-bottom:16px}
.hfw-card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.hfw-card .k{color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.06em}
.hfw-card .v{font-size:22px;font-weight:650;margin-top:2px}
.hfw-card .s{color:var(--muted);font-size:12px;margin-top:1px}
.hfw-nav{display:flex;gap:4px;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:4px;width:max-content;max-width:100%;overflow-x:auto;margin-bottom:12px}
.hfw-nav button{background:none;border:0;color:var(--muted);font:inherit;font-weight:600;padding:7px 14px;border-radius:7px;cursor:pointer;white-space:nowrap}
.hfw-nav button:hover{color:var(--text)}
.hfw-nav button.on{background:var(--accent);color:#1a1027}
.hfw-nav .n{opacity:.75;font-weight:500;margin-left:5px}
.hfw-ctl{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.hfw-ctl input[type=search],.hfw-ctl select{background:var(--panel);border:1px solid var(--line);color:var(--text);font:inherit;padding:7px 10px;border-radius:8px;min-width:150px}
.hfw-ctl input[type=search]{min-width:250px}
.hfw-ctl label{display:flex;gap:6px;align-items:center;color:var(--muted);font-size:13px;cursor:pointer}
.hfw-ctl .sp{flex:1}
.hfw-ctl button.btn,.hfw button.btn{background:var(--panel2);border:1px solid var(--line);color:var(--text);font:inherit;padding:7px 12px;border-radius:8px;cursor:pointer}
.hfw-ctl button.btn:hover{border-color:var(--accent)}
.hfw-list{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--panel)}
.hfw-row{display:grid;gap:12px;align-items:center;padding:11px 14px;border-top:1px solid var(--line)}
.hfw-row.hd{color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.06em;background:var(--panel2);border-top:0;padding-top:8px;padding-bottom:8px}
.hfw-fundrow,.hfw-hd-f{grid-template-columns:minmax(190px,2.1fr) minmax(130px,1.2fr) minmax(92px,.9fr) minmax(230px,2.4fr) minmax(135px,1.1fr) 18px}
.hfw-consrow,.hfw-hd-c{grid-template-columns:minmax(170px,2fr) minmax(150px,1.6fr) 92px 84px minmax(150px,1.4fr) 88px 18px}
.hfw-item.open>.hfw-row{background:var(--panel2)}
.hfw-item>.hfw-row[data-toggle]{cursor:pointer}
.hfw-item>.hfw-row[data-toggle]:hover{background:var(--panel2)}
.hfw-chev{color:var(--muted);transition:transform .15s}
.open>.hfw-row .hfw-chev{transform:rotate(90deg)}
.hfw-name b{font-size:14.5px}
.tag{display:inline-block;margin-left:8px;padding:1px 7px;border-radius:99px;background:#241a35;color:#d8b4fe;font-size:11px;vertical-align:1px}
.hfw-bar{height:7px;border-radius:4px;background:#222b37;overflow:hidden;min-width:60px}
.hfw-bar i{display:block;height:100%;border-radius:4px;background:var(--up)}
.hfw-bar.p i{background:var(--accent)} .hfw-bar.b i{background:var(--blue)}
.hfw-ret{font-weight:650;color:var(--up);margin-bottom:3px}
.hfw-ret.neg{color:var(--down)}
.chips{display:flex;flex-wrap:wrap;gap:5px}
.chip{background:#1e2632;border:1px solid var(--line);border-radius:6px;padding:2px 7px;font-size:12.5px;white-space:nowrap}
.chip b{font-weight:650} .chip span{color:var(--muted);margin-left:4px}
.opt{display:inline-block;font-size:10px;font-weight:700;letter-spacing:.04em;padding:0 5px;border-radius:4px;margin-left:4px;vertical-align:1px}
.opt.put{background:#3a1619;color:#fca5a5} .opt.call{background:#10304a;color:#7dd3fc}
.badge{display:inline-block;font-size:11px;font-weight:650;padding:1px 8px;border-radius:99px;white-space:nowrap}
.badge.no{background:#3b2a05;color:#fde68a} .badge.yes{background:#0f2e26;color:#6ee7b7} .badge.na{background:#222b37;color:var(--muted)}
.badge.new{background:#3b2a05;color:#fde68a}
.act{font-size:12.5px;white-space:nowrap} .act span{margin-right:9px}
.hfw-detail{padding:4px 14px 16px;border-top:1px solid var(--line);background:#12171e}
.hfw-dmeta{color:var(--muted);font-size:12.5px;margin:10px 0}
.hfw-dmeta a{color:var(--blue);text-decoration:none} .hfw-dmeta a:hover{text-decoration:underline}
.hfw-tw{overflow-x:auto}
.hfw table{width:100%;border-collapse:collapse;font-size:13px}
.hfw th{color:var(--muted);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.05em;text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
.hfw td{padding:6px 8px;border-bottom:1px solid #1d2430;white-space:nowrap}
.hfw th.r,.hfw td.r{text-align:right}
.hfw td.iss{white-space:normal;color:var(--muted);max-width:260px}
.hfw td .hfw-bar{display:inline-block;width:70px;vertical-align:middle;margin-right:8px}
.hfw h4{margin:16px 0 6px;font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
.hfw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:12px}
.hfw-box{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.hfw-box h3{margin:0 0 2px;font-size:15px} .hfw-box .d{color:var(--muted);font-size:12px;margin-bottom:8px}
.hfw-li{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid #1d2430;font-size:13px}
.hfw-li .l{min-width:0} .hfw-li .r{text-align:right;white-space:nowrap}
.hfw-li .who{color:var(--muted);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hfw-empty{padding:28px;text-align:center;color:var(--muted)}
.hfw-foot{color:var(--muted);font-size:12px;margin-top:16px;line-height:1.6}
.hfw-err{background:var(--panel);border:1px solid #5b2226;border-radius:10px;padding:18px 20px;color:#fca5a5}
.hfw-err code{background:#0e1116;padding:1px 6px;border-radius:4px;color:var(--text)}
@media (max-width:900px){
  .hfw-row.hd{display:none}
  .hfw-fundrow,.hfw-consrow{grid-template-columns:1fr 18px}
  .hfw-fundrow>*:not(.hfw-name):not(.hfw-chev),.hfw-consrow>*:not(.hfw-name):not(.hfw-chev){grid-column:1/-1}
}`;

  /* ---------- formatting ---------- */
  var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(v) {
    v = +v || 0; var a = Math.abs(v);
    if (a >= 1e9) return "$" + (v / 1e9).toFixed(a >= 1e10 ? 1 : 2) + "B";
    if (a >= 1e6) return "$" + (v / 1e6).toFixed(a >= 1e8 ? 0 : 1) + "M";
    if (a >= 1e3) return "$" + (v / 1e3).toFixed(0) + "K";
    return "$" + v.toFixed(0);
  }
  function num(v) { return Math.round(+v || 0).toLocaleString("en-US"); }
  function sgn(v) { return v > 0 ? "+" : v < 0 ? "\u2212" : ""; }
  function snum(v) { return sgn(v) + num(Math.abs(v)); }
  function spct(v) { return v == null ? "\u2013" : sgn(v) + Math.abs(v).toFixed(1) + "%"; }
  function date(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
    return m ? MONTHS[+m[2] - 1] + " " + (+m[3]) + ", " + m[1] : (s || "\u2013");
  }
  function daysAgo(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
    if (!m) return null;
    return Math.floor((Date.now() - Date.UTC(+m[1], +m[2] - 1, +m[3])) / 864e5);
  }
  function optBadge(pc) { return pc ? '<span class="opt ' + pc.toLowerCase() + '">' + esc(pc) + "</span>" : ""; }
  function symHtml(p) { return "<b>" + esc(p.ticker || p.name) + "</b>" + optBadge(p.put_call); }

  /* ---------- data helpers ---------- */
  function dChg(p) {              // approximate dollar change in a position
    if (p.status === "new") return p.value;
    if (p.change_shares == null || !p.shares) return 0;
    return p.change_shares * (p.value / p.shares);
  }
  function counts(list) {
    var c = { up: 0, down: 0, neu: 0 };
    list.forEach(function (p) {
      if (p.status === "up") c.up++; else if (p.status === "down") c.down++; else if (p.status === "new") c.neu++;
    });
    return c;
  }
  function hasPct(p) { return p.pct_portfolio != null && isFinite(p.pct_portfolio); }
  function pctTxt(p, d) { return hasPct(p) ? p.pct_portfolio.toFixed(d) + "%" : "\u2013"; }
  function stockValue(f) {          // share book only; older files without stock_value fall back to the total
    if (f.stock_value != null) return +f.stock_value;
    return f.positions.reduce(function (a, p) { return a + (p.put_call ? 0 : p.value); }, 0) || +f.total_value || 0;
  }
  function filerLabel(f) {
    var n = f.funds.length ? f.funds[0].fund : f.filer;
    return f.funds.length > 1 ? n + " +" + (f.funds.length - 1) : n;
  }
  function actHtml(c, hasPrior) {
    if (!hasPrior) return '<span class="muted">first filing</span>';
    return '<span class="up" title="Positions increased vs prior quarter">\u25B2 ' + c.up + "</span>" +
           '<span class="down" title="Positions reduced">\u25BC ' + c.down + "</span>" +
           '<span class="new" title="New positions">\u2605 ' + c.neu + " new</span>";
  }

  function mount(root, data) {
    injectCSS();
    var D = data || {}, META = D._meta || {}, FILERS = D.filers || [];
    var S = { view: "funds", q: "", strategy: "All", sort: "return", opts: false, minFilers: 2, open: {}, copyN: 40 };
    function visPos(f) { return f.positions.filter(function (p) { return S.opts || !p.put_call; }); }
    function visExits(f) { return (f.exits || []).filter(function (p) { return S.opts || !p.put_call; }); }
    var untracked = META.untracked || [];
    var untrackedSet = {}; untracked.forEach(function (u) { untrackedSet[u.ticker] = 1; });

    var FUNDS = [];
    FILERS.forEach(function (f) {
      f.funds.forEach(function (fd) {
        FUNDS.push({ fund: fd.fund, ret: fd.return_2026, strategy: fd.strategy || "", f: f });
      });
    });
    var strategies = ["All"];
    FUNDS.forEach(function (x) { if (x.strategy && strategies.indexOf(x.strategy) < 0) strategies.push(x.strategy); });
    var periods = FILERS.map(function (f) { return f.period; }).sort();

    /* ----- consensus ----- */
    function consensus(withOpts) {
      var opts = withOpts == null ? S.opts : withOpts;
      var map = {};
      FILERS.forEach(function (f) {
        f.positions.forEach(function (p) {
          if (p.put_call && !opts) return;
          var m = map[p.symbol];
          if (!m) m = map[p.symbol] = { symbol: p.symbol, p0: p, holders: [], value: 0, up: 0, down: 0, neu: 0 };
          m.holders.push({ f: f, p: p }); m.value += p.value;
          if (p.status === "up") m.up++; else if (p.status === "down") m.down++; else if (p.status === "new") m.neu++;
        });
      });
      return Object.keys(map).map(function (k) { return map[k]; });
    }
    function inApp(p) {
      if (!p.ticker) return '<span class="badge na" title="Could not map this CUSIP to a ticker">unmapped</span>';
      return untrackedSet[p.ticker] ? '<span class="badge no">Not in app</span>' : '<span class="badge yes">In app</span>';
    }

    /* ----- views ----- */
    function cards() {
      var total = FILERS.reduce(function (a, f) { return a + stockValue(f); }, 0);
      var top = consensus(false).sort(function (a, b) { return b.holders.length - a.holders.length || b.value - a.value; })[0];
      var last = periods.length ? periods[periods.length - 1] : null, age = daysAgo(last);
      var mixed = periods.length && periods[0] !== last;
      return '<div class="hfw-cards">' +
        card("Funds tracked", FUNDS.length, FILERS.length + " SEC filers") +
        card("Holdings as of", last ? date(last) : "\u2013", mixed ? "periods differ across filers" : (age != null ? age + " days ago" : "")) +
        card("Combined stock value", money(total), "13F share positions, options excluded") +
        card("Most widely held", top ? esc(top.p0.ticker || top.p0.name) : "\u2013", top ? top.holders.length + " of " + FILERS.length + " filers (long only)" : "") +
        card("Not in your app", untracked.length, "tickers in top positions") + "</div>";
    }
    function card(k, v, s) { return '<div class="hfw-card"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + s + "</div></div>"; }

    function nav() {
      var tabs = [["funds", "Funds", FUNDS.length], ["consensus", "Consensus", ""], ["moves", "Biggest moves", ""],
                  ["gaps", "Not in app", untracked.length]];
      return '<div class="hfw-nav" role="tablist">' + tabs.map(function (t) {
        return '<button role="tab" data-view="' + t[0] + '" class="' + (S.view === t[0] ? "on" : "") + '">' + t[1] +
               (t[2] !== "" ? '<span class="n">' + t[2] + "</span>" : "") + "</button>";
      }).join("") + "</div>";
    }

    function controls() {
      var h = '<div class="hfw-ctl">';
      if (S.view === "funds" || S.view === "consensus") {
        h += '<input type="search" data-q placeholder="' + (S.view === "funds" ? "Search a fund, strategy or ticker\u2026" : "Search a ticker or company\u2026") +
             '" value="' + esc(S.q) + '" aria-label="Search">';
      }
      if (S.view === "funds") {
        h += '<select data-strategy aria-label="Strategy">' + strategies.map(function (s) {
          return "<option" + (S.strategy === s ? " selected" : "") + ">" + esc(s) + "</option>";
        }).join("") + "</select>";
        h += '<select data-sort aria-label="Sort">' +
          [["return", "Sort: 2026 return"], ["value", "Sort: 13F value"], ["name", "Sort: name"]].map(function (o) {
            return '<option value="' + o[0] + '"' + (S.sort === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
          }).join("") + "</select>";
      }
      if (S.view === "consensus") {
        h += '<select data-minf aria-label="Minimum filers">' + [1, 2, 3, 5].map(function (n) {
          return '<option value="' + n + '"' + (S.minFilers === n ? " selected" : "") + ">Held by " + n + "+ filers</option>";
        }).join("") + "</select>";
      }
      if (S.view === "funds" || S.view === "consensus" || S.view === "moves") {
        h += '<label title="Puts and calls are separate rows showing the notional value of the underlying shares. Many large funds use index options as hedges, so they are hidden by default."><input type="checkbox" data-opts' +
             (S.opts ? " checked" : "") + "> Show options</label>";
      }
      if (S.view === "gaps") {
        h += '<select data-copyn aria-label="How many">' + [20, 40, 100].map(function (n) {
          return '<option value="' + n + '"' + (S.copyN === n ? " selected" : "") + ">Top " + n + "</option>";
        }).join("") + '</select><button class="btn" data-copy>Copy tickers for fetch_stocks.py</button><span class="muted sm" data-copied></span>';
      }
      return h + "</div>";
    }

    function fundsView() {
      var q = S.q.trim().toLowerCase();
      var rows = FUNDS.filter(function (x) {
        if (S.strategy !== "All" && x.strategy !== S.strategy) return false;
        if (!q) return true;
        var hay = (x.fund + " " + x.strategy + " " + x.f.filer + " " + visPos(x.f).map(function (p) {
          return (p.ticker || "") + " " + p.name;
        }).join(" ")).toLowerCase();
        return hay.indexOf(q) >= 0;
      });
      rows.sort(function (a, b) {
        if (S.sort === "value") return stockValue(b.f) - stockValue(a.f);
        if (S.sort === "name") return a.fund.localeCompare(b.fund);
        return (b.ret == null ? -1e9 : b.ret) - (a.ret == null ? -1e9 : a.ret);
      });
      if (!rows.length) return '<div class="hfw-list"><div class="hfw-empty">No funds match.</div></div>';
      var maxRet = Math.max.apply(null, rows.map(function (x) { return Math.abs(x.ret || 0); }).concat([1]));
      return '<div class="hfw-list"><div class="hfw-row hd hfw-hd-f"><div>Fund</div><div>2026 return</div><div>Stock value</div>' +
        "<div>Largest positions (% of stock book)</div><div>vs prior quarter (top positions)</div><div></div></div>" +
        rows.map(function (x) {
          var f = x.f, open = !!S.open["f:" + x.fund], vp = visPos(f), c = counts(vp);
          var chips = vp.slice(0, 3).map(function (p) {
            return '<span class="chip">' + symHtml(p) + (hasPct(p) ? "<span>" + pctTxt(p, 1) + "</span>" :
              '<span title="Notional value of the underlying shares">' + money(p.value) + "</span>") + "</span>";
          }).join("");
          var nStock = f.num_stock_positions != null ? f.num_stock_positions : f.num_positions;
          var sub = nStock + (f.num_stock_positions != null ? " stocks" : " positions") +
            (S.opts && f.num_option_positions ? " \u00B7 " + f.num_option_positions + " option rows" : "");
          var ret = x.ret == null ? '<span class="muted">\u2013</span>' :
            '<div class="hfw-ret' + (x.ret < 0 ? " neg" : "") + '">' + spct(x.ret) + '</div><div class="hfw-bar"><i style="width:' +
            Math.max(3, Math.abs(x.ret) / maxRet * 100).toFixed(0) + "%" + (x.ret < 0 ? ";background:var(--down)" : "") + '"></i></div>';
          return '<div class="hfw-item' + (open ? " open" : "") + '">' +
            '<div class="hfw-row hfw-fundrow" role="button" tabindex="0" aria-expanded="' + open + '" data-toggle="f:' + esc(x.fund) + '">' +
            '<div class="hfw-name"><b>' + esc(x.fund) + "</b>" + (x.strategy ? '<span class="tag">' + esc(x.strategy) + "</span>" : "") +
            '<div class="muted sm">' + esc(f.filer) + "</div></div>" +
            "<div>" + ret + "</div>" +
            "<div><b>" + money(stockValue(f)) + '</b><div class="muted sm">' + sub + "</div></div>" +
            '<div class="chips">' + chips + "</div>" +
            '<div class="act">' + actHtml(c, !!f.prior_period) + "</div>" +
            '<div class="hfw-chev">\u25B8</div></div>' + (open ? fundDetail(x) : "") + "</div>";
        }).join("") + "</div>";
    }

    function fundDetail(x) {
      var f = x.f, vp = visPos(f);
      var maxPct = Math.max.apply(null, vp.map(function (p) { return hasPct(p) ? p.pct_portfolio : 0; }).concat([1]));
      var top5 = vp.filter(function (p) { return !p.put_call; }).slice(0, 5).reduce(function (a, p) { return a + p.pct_portfolio; }, 0);
      var link = "https://www.sec.gov/Archives/edgar/data/" + f.cik + "/" + String(f.accession || "").replace(/-/g, "") + "/";
      var shared = f.funds.length > 1 ? " \u00B7 Manager-level filing shared by " + esc(f.funds.map(function (y) { return y.fund; }).join(", ")) : "";
      var h = '<div class="hfw-detail"><div class="hfw-dmeta">Period ending <b>' + date(f.period) + "</b> \u00B7 filed " + date(f.filed) +
        (f.prior_period ? " \u00B7 compared with " + date(f.prior_period) : "") + " \u00B7 top 5 stocks = " + top5.toFixed(1) + "% of the stock book" + shared +
        ' \u00B7 <a href="' + esc(link) + '" target="_blank" rel="noopener">SEC filing \u2197</a></div>' +
        '<div class="hfw-tw"><table><thead><tr><th>#</th><th>Symbol</th><th>Issuer</th><th class="r">Shares</th><th class="r">Value</th>' +
        '<th>% of stock book</th><th class="r">Change in shares</th><th class="r">% change</th><th>In app</th></tr></thead><tbody>' +
        vp.map(function (p, idx) {
          var chg = p.status === "new" ? '<span class="badge new">NEW</span>' :
            p.status === "up" ? '<span class="up">\u25B2 ' + snum(p.change_shares) + "</span>" :
            p.status === "down" ? '<span class="down">\u25BC ' + snum(p.change_shares) + "</span>" :
            p.status === "unchanged" ? '<span class="muted">\u2014</span>' : '<span class="muted">n/a</span>';
          var cp = p.status === "new" ? "" : (p.status === "unchanged" ? "0.0%" : spct(p.change_pct));
          return "<tr><td>" + (idx + 1) + "</td><td>" + symHtml(p) + '</td><td class="iss">' + esc(p.name) + '</td><td class="r">' + num(p.shares) +
            '</td><td class="r"' + (p.put_call ? ' title="Notional value of the underlying shares"' : "") + ">" + money(p.value) + "</td><td>" +
            (hasPct(p) ? '<div class="hfw-bar p"><i style="width:' + (p.pct_portfolio / maxPct * 100).toFixed(0) + '%"></i></div>' + pctTxt(p, 2) :
              '<span class="muted" title="Options have no weight: their value is the underlying notional">\u2013</span>') + '</td><td class="r">' + chg + '</td><td class="r ' + (p.change_pct > 0 ? "up" : p.change_pct < 0 ? "down" : "") + '">' +
            cp + "</td><td>" + inApp(p) + "</td></tr>";
        }).join("") + "</tbody></table></div>";
      var vx = visExits(f);
      if (vx.length) {
        h += "<h4>Exited since " + date(f.prior_period) + " (largest prior positions)</h4><div class=\"chips\">" +
          vx.map(function (p) {
            return '<span class="chip">' + symHtml(p) + "<span>was " + money(p.value) + "</span></span>";
          }).join("") + "</div>";
      }
      return h + "</div>";
    }

    function consensusView() {
      var q = S.q.trim().toLowerCase();
      var rows = consensus().filter(function (m) {
        if (m.holders.length < S.minFilers) return false;
        return !q || (m.symbol + " " + m.p0.name).toLowerCase().indexOf(q) >= 0;
      }).sort(function (a, b) { return b.holders.length - a.holders.length || b.value - a.value; });
      if (!rows.length) return '<div class="hfw-list"><div class="hfw-empty">No tickers match. Try "Held by 1+ filers".</div></div>';
      var n = FILERS.length || 1;
      return '<div class="hfw-list"><div class="hfw-row hd hfw-hd-c"><div>Ticker</div><div>Held by</div><div>Combined value</div><div>Avg weight</div>' +
        "<div>Activity</div><div>In your app</div><div></div></div>" +
        rows.slice(0, 150).map(function (m) {
          var open = !!S.open["c:" + m.symbol];
          var wh = m.holders.filter(function (h) { return hasPct(h.p); });
          var avg = wh.length ? wh.reduce(function (a, h) { return a + h.p.pct_portfolio; }, 0) / wh.length : null;
          var it = '<div class="hfw-item' + (open ? " open" : "") + '"><div class="hfw-row hfw-consrow" role="button" tabindex="0" aria-expanded="' + open +
            '" data-toggle="c:' + esc(m.symbol) + '"><div class="hfw-name">' + symHtml(m.p0) + '<div class="muted sm">' + esc(m.p0.name) + "</div></div>" +
            '<div><b>' + m.holders.length + '</b> <span class="muted sm">of ' + n + ' filers</span><div class="hfw-bar b"><i style="width:' +
            (m.holders.length / n * 100).toFixed(0) + '%"></i></div></div><div>' + money(m.value) + "</div><div>" + (avg == null ? "\u2013" : avg.toFixed(1) + "%") + "</div>" +
            '<div class="act"><span class="up">\u25B2 ' + m.up + '</span><span class="down">\u25BC ' + m.down + '</span><span class="new">\u2605 ' + m.neu + " new</span></div>" +
            "<div>" + inApp(m.p0) + '</div><div class="hfw-chev">\u25B8</div></div>';
          if (open) {
            it += '<div class="hfw-detail"><div class="hfw-tw"><table><thead><tr><th>Filer</th><th class="r">Weight</th><th class="r">Value</th><th class="r">Change in shares</th></tr></thead><tbody>' +
              m.holders.slice().sort(function (a, b) { return b.p.value - a.p.value; }).map(function (h) {
                var p = h.p, chg = p.status === "new" ? '<span class="badge new">NEW</span>' :
                  p.status === "up" ? '<span class="up">\u25B2 ' + spct(p.change_pct) + "</span>" :
                  p.status === "down" ? '<span class="down">\u25BC ' + spct(p.change_pct) + "</span>" : '<span class="muted">\u2014</span>';
                return "<tr><td>" + esc(filerLabel(h.f)) + '</td><td class="r">' + pctTxt(p, 1) + '</td><td class="r">' + money(p.value) + '</td><td class="r">' + chg + "</td></tr>";
              }).join("") + "</tbody></table></div></div>";
          }
          return it + "</div>";
        }).join("") + "</div>";
    }

    function movesView() {
      var all = [];
      FILERS.forEach(function (f) {
        f.positions.forEach(function (p) { if (!p.put_call || S.opts) all.push({ f: f, p: p, d: dChg(p) }); });
      });
      var exits = [];
      FILERS.forEach(function (f) {
        (f.exits || []).forEach(function (p) { if (!p.put_call || S.opts) exits.push({ f: f, p: p, d: p.value }); });
      });
      function list(items, amt, cls) {
        if (!items.length) return '<div class="muted sm" style="padding:8px 0">Nothing to show.</div>';
        return items.slice(0, 10).map(function (x) {
          return '<div class="hfw-li"><div class="l">' + symHtml(x.p) + '<div class="who">' + esc(filerLabel(x.f)) + '</div></div><div class="r ' + cls + '">' + amt(x) + "</div></div>";
        }).join("");
      }
      var news = all.filter(function (x) { return x.p.status === "new"; }).sort(function (a, b) { return b.d - a.d; });
      var adds = all.filter(function (x) { return x.p.status === "up"; }).sort(function (a, b) { return b.d - a.d; });
      var trims = all.filter(function (x) { return x.p.status === "down"; }).sort(function (a, b) { return a.d - b.d; });
      exits.sort(function (a, b) { return b.d - a.d; });
      return '<div class="hfw-grid">' +
        box("New positions", "Biggest positions that did not exist last quarter", list(news, function (x) { return money(x.d); }, "new")) +
        box("Biggest adds", "Estimated dollar value of shares added", list(adds, function (x) { return "+" + money(x.d) + " <span class=\"muted sm\">(" + spct(x.p.change_pct) + ")</span>"; }, "up")) +
        box("Biggest trims", "Estimated dollar value of shares sold", list(trims, function (x) { return "\u2212" + money(Math.abs(x.d)) + " <span class=\"muted sm\">(" + spct(x.p.change_pct) + ")</span>"; }, "down")) +
        box("Exited positions", "Largest prior-quarter positions no longer held", list(exits, function (x) { return "was " + money(x.d); }, "")) + "</div>";
    }
    function box(t, d, body) { return '<div class="hfw-box"><h3>' + t + '</h3><div class="d">' + d + "</div>" + body + "</div>"; }

    function gapsView() {
      if (!untracked.length) return '<div class="hfw-list"><div class="hfw-empty">Every top-position ticker is already tracked in your app.</div></div>';
      return '<div class="hfw-warn" style="border-left-color:var(--blue)">These tickers are in the funds\' top positions but are not in <code>stocks_live.json</code>. ' +
        "Use the button above to copy a list you can paste into <code>fetch_stocks.py</code>, then run it.</div>" +
        '<div class="hfw-list"><div class="hfw-row hd" style="grid-template-columns:110px 1fr 90px 120px"><div>Ticker</div><div>Issuer</div><div>Filers</div><div>Combined value</div></div>' +
        untracked.slice(0, 100).map(function (u) {
          return '<div class="hfw-row" style="grid-template-columns:110px 1fr 90px 120px"><div><b>' + esc(u.ticker) + '</b></div><div class="muted">' + esc(u.name) +
            "</div><div>" + u.filers + "</div><div>" + money(u.value) + "</div></div>";
        }).join("") + "</div>";
    }

    /* ----- page ----- */
    function warnings() {
      var h = "";
      var errs = META.errors || [];
      var skipped = META.funds_without_cik || [];
      if (skipped.length) h += '<div class="hfw-warn">' + skipped.length + " of " + META.funds_configured + " funds were skipped because no SEC filer (CIK) is set yet: " + esc(skipped.join(", ")) + ".</div>";
      if (errs.length) h += '<div class="hfw-warn">' + errs.length + " filers could not be loaded: " + esc(errs.map(function (e) { return e.funds; }).join("; ")) + ".</div>";
      return h;
    }
    function draw() {
      var last = periods.length ? periods[periods.length - 1] : null;
      root.innerHTML = '<div class="hfw">' +
        (META.sample ? '<div class="hfw-sample"><b>SAMPLE DATA.</b> The holdings and numbers below are illustrative and are not real filings. Fund names, 2026 returns and strategies come from your screenshot.</div>' : "") +
        '<div class="hfw-head"><div><h2>Hedge Fund Watchlist</h2><p class="hfw-sub">SEC 13F holdings' + (last ? " \u00B7 latest period ending " + date(last) : "") +
        '</p></div><div class="hfw-note">13F filings show long US-listed positions and options as of quarter-end, published up to 45 days later. They omit short stock and non-US holdings, and funds may have changed positions since. Options are hidden by default.</div></div>' +
        warnings() + cards() + nav() + '<div data-ctlbox>' + controls() + '</div><div data-pane>' + viewHtml() + "</div>" +
        '<div class="hfw-foot">Source: SEC EDGAR Form 13F-HR; tickers mapped with OpenFIGI' + (META.generated_at ? " \u00B7 data refreshed " + esc(String(META.generated_at).slice(0, 16).replace("T", " ")) + " UTC" : "") +
        ". Dollar changes on the Moves tab are estimates (change in shares \u00D7 quarter-end price). Option rows show the notional value of the underlying shares.</div></div>";
    }
    function viewHtml() {
      return S.view === "funds" ? fundsView() : S.view === "consensus" ? consensusView() : S.view === "moves" ? movesView() : gapsView();
    }
    function redrawView() { root.querySelector("[data-pane]").innerHTML = viewHtml(); }
    function redrawCtl() { root.querySelector("[data-ctlbox]").innerHTML = controls(); }

    function toggle(key) { S.open[key] = !S.open[key]; redrawView(); }
    function copyTickers() {
      var text = untracked.slice(0, S.copyN).map(function (u) { return '"' + u.ticker + '"'; }).join(", ");
      var done = function () { var el = root.querySelector("[data-copied]"); if (el) el.textContent = "Copied " + Math.min(S.copyN, untracked.length) + " tickers"; };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); }); }
      else { fallbackCopy(text); done(); }
    }
    function fallbackCopy(text) {
      var t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); } catch (e) {} document.body.removeChild(t);
    }

    if (root.__hfwBound) { root.removeEventListener("click", root.__hfwBound.click); root.removeEventListener("input", root.__hfwBound.input);
      root.removeEventListener("change", root.__hfwBound.change); root.removeEventListener("keydown", root.__hfwBound.key); }
    var handlers = {
      click: function (e) {
        var v = e.target.closest("[data-view]"), t = e.target.closest("[data-toggle]");
        if (e.target.closest("[data-copy]")) return copyTickers();
        if (e.target.closest("a")) return;
        if (v && v.tagName === "BUTTON") { S.view = v.getAttribute("data-view"); draw(); }
        else if (t) toggle(t.getAttribute("data-toggle"));
      },
      input: function (e) { if (e.target.hasAttribute("data-q")) { S.q = e.target.value; redrawView(); } },
      change: function (e) {
        var t = e.target;
        if (t.hasAttribute("data-strategy")) S.strategy = t.value;
        else if (t.hasAttribute("data-sort")) S.sort = t.value;
        else if (t.hasAttribute("data-minf")) S.minFilers = +t.value;
        else if (t.hasAttribute("data-opts")) S.opts = t.checked;
        else if (t.hasAttribute("data-copyn")) { S.copyN = +t.value; return; }
        else return;
        redrawView();
      },
      key: function (e) {
        if ((e.key === "Enter" || e.key === " ") && e.target.hasAttribute && e.target.hasAttribute("data-toggle")) { e.preventDefault(); toggle(e.target.getAttribute("data-toggle")); }
      }
    };
    root.__hfwBound = handlers;
    root.addEventListener("click", handlers.click); root.addEventListener("input", handlers.input);
    root.addEventListener("change", handlers.change); root.addEventListener("keydown", handlers.key);
    draw();
  }

  function injectCSS() {
    if (document.getElementById("hfw-css")) return;
    var s = document.createElement("style"); s.id = "hfw-css"; s.textContent = CSS; document.head.appendChild(s);
  }

  function render(root, data) {
    if (!data || !data.filers || !data.filers.length) {
      injectCSS();
      root.innerHTML = '<div class="hfw"><div class="hfw-err"><b>No hedge fund data yet.</b><br>Run <code>python3 fetch_13f.py</code> in your project folder, then deploy.</div></div>';
      return;
    }
    mount(root, data);
  }

  function load(root, url) {
    injectCSS();
    root.innerHTML = '<div class="hfw"><div class="hfw-empty">Loading hedge fund data\u2026</div></div>';
    fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) { render(root, d); }).catch(function (e) {
      root.innerHTML = '<div class="hfw"><div class="hfw-err"><b>Could not load ' + esc(url) + "</b> (" + esc(e.message) + ").<br>" +
        "Run <code>python3 fetch_13f.py</code>, then <code>./deploy.sh</code>. If you opened this page straight from disk, use " +
        "<code>python3 -m http.server 8000</code> instead.</div></div>";
    });
  }

  global.HFWatchlist = { render: render, load: load };
})(window);
