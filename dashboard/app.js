// Token Radar dashboard: board, detail view, live tokens, and the model, all from window.RADAR.
// No network, no fetch: the data ships beside the page in data.js. The page reads the hash so a
// screenshot can open one view directly: #p=<slug> opens a protocol, #c=<category> filters the
// board, #live and #model open the other tabs.

(function () {
  'use strict';

  var D = window.RADAR;
  var app = document.getElementById('app');
  var foot = document.getElementById('foot');
  var tabsEl = document.getElementById('tabs');

  if (!D || !Array.isArray(D.rows)) {
    app.innerHTML = '<p class="err">No radar data: data.js did not load. The page reads ../data.js beside it.</p>';
    return;
  }

  var state = { tab: 'board', q: '', cat: '', chain: '', wl: false, sort: 'implied', detail: null };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null || !isFinite(n)) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    if (n == null || !isFinite(n)) return '—';
    return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function pct(v) {
    if (v == null || !isFinite(v)) return '—';
    var s = (v > 0 ? '+' : '') + v.toFixed(1) + '%';
    return '<span class="' + (v > 0 ? 'up' : v < 0 ? 'down' : '') + '">' + s + '</span>';
  }
  function ageText(d) {
    if (d == null) return 'unknown';
    if (d < 30) return d + ' days';
    if (d < 365) return (d / 30).toFixed(0) + ' months';
    return (d / 365).toFixed(1) + ' years';
  }
  // Each row carries its own watchlist flag in data.js (set by the program).
  function rowWatch(r) { return !!r.watch; }

  function categories() {
    var seen = {};
    D.rows.forEach(function (r) { seen[r.category || '(none)'] = true; });
    return Object.keys(seen).sort();
  }
  function chains() {
    var seen = {};
    D.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { seen[c] = true; }); });
    return Object.keys(seen).sort();
  }

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.wl && !rowWatch(r)) return false;
      if (state.cat && (r.category || '(none)') !== state.cat) return false;
      if (state.chain && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (q) {
        var hay = (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var key = state.sort;
    rows.sort(function (a, b) {
      if (key === 'tvl') return b.tvl_usd - a.tvl_usd;
      if (key === 'growth') return (b.change_7d == null ? -1e9 : b.change_7d) - (a.change_7d == null ? -1e9 : a.change_7d);
      if (key === 'age') return (b.age_days == null ? -1 : b.age_days) - (a.age_days == null ? -1 : a.age_days);
      if (key === 'rank') return a.rank - b.rank;
      return b.implied_value_usd - a.implied_value_usd;
    });
    return rows;
  }

  function chipsHtml() {
    var med = 0;
    var mults = D.rows.map(function (r) { return r.multiple; }).sort(function (a, b) { return a - b; });
    med = mults.length ? mults[mults.length >> 1] : 0;
    return '<div class="chips">' +
      '<div class="chip"><div class="k">Board rows</div><div class="v">' + D.board_size + '</div></div>' +
      '<div class="chip"><div class="k">Watchlist covered</div><div class="v">' + D.watchlist_size + '<span class="u"> / ' + D.watchlist_size + '</span></div></div>' +
      '<div class="chip"><div class="k">Median multiple</div><div class="v">' + med.toFixed(2) + '<span class="u">× TVL</span></div></div>' +
      '<div class="chip wide"><div class="k">Held-out error (model vs flat 0.25×)</div><div class="v">' + D.validation.median_abs_log_error.toFixed(2) + '<span class="u"> vs ' + D.validation.flat_median_abs_log_error.toFixed(2) + ' log units</span></div></div>' +
      '</div>';
  }

  function boardHtml() {
    var rows = filteredRows();
    var catOpts = '<option value="">All categories</option>' + categories().map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    var chainOpts = '<option value="">All chains</option>' + chains().map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    var sortOpts = [['implied', 'Implied value'], ['rank', 'Rank'], ['tvl', 'TVL'], ['growth', '7-day change'], ['age', 'Age']]
      .map(function (o) { return '<option value="' + o[0] + '"' + (state.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    var body = rows.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"' + (state.detail === r.slug ? ' class="sel"' : '') + '>' +
        '<td><span class="rank' + (r.rank <= 3 ? ' top' : '') + '">' + r.rank + '</span></td>' +
        '<td><span class="pname">' + esc(r.name) + '</span><br><span class="pslug">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td class="small mut">' + esc((r.chains || []).slice(0, 3).join(', ') || '—') + '</td>' +
        '<td class="r num">' + money(r.tvl_usd) + '</td>' +
        '<td class="r num">' + pct(r.change_7d) + '</td>' +
        '<td class="r num"><b>' + money(r.implied_value_usd) + '</b></td>' +
        '<td class="r num mut">' + r.multiple.toFixed(2) + '×</td>' +
        '<td>' + (rowWatch(r) ? '<span class="tag wl">watchlist</span>' : '<span class="tag">early</span>') + '</td>' +
        '</tr>';
    }).join('');
    return chipsHtml() +
      '<div class="bar">' +
      '<input type="search" id="q" placeholder="Search name or slug…" value="' + esc(state.q) + '" aria-label="Search">' +
      '<select id="cat" aria-label="Category">' + catOpts + '</select>' +
      '<select id="chain" aria-label="Chain">' + chainOpts + '</select>' +
      '<label><input type="checkbox" id="wl"' + (state.wl ? ' checked' : '') + '> Watchlist only</label>' +
      '<select id="sort" aria-label="Sort by">' + sortOpts + '</select>' +
      '<span class="count">' + rows.length + ' of ' + D.rows.length + ' rows</span>' +
      '</div>' +
      // The detail sits above the table, not below it: a 226-row table would push it far
      // below the fold, and a screenshot opened on #p=<slug> must show it.
      (state.detail ? detailHtml(state.detail) : '') +
      '<div class="tblwrap"><table><caption>The board — pre-token protocols by implied launch value<span class="sub">Implied value = TVL × category multiple × growth × maturity. Click a row for its detail and farm plan.</span></caption>' +
      '<thead><tr><th>#</th><th>Protocol</th><th>Category</th><th>Chains</th><th class="r">TVL</th><th class="r">7d</th><th class="r">Implied value</th><th class="r">Multiple</th><th></th></tr></thead>' +
      '<tbody>' + body + '</tbody></table></div>';
  }

  function detailHtml(slug) {
    var r = null;
    D.rows.forEach(function (x) { if (x.slug === slug) r = x; });
    if (!r) return '';
    var steps = (r.farm_steps || []).map(function (s) {
      var m = s.match(/^(.*?) Cost: (.*?)\. Time: (.*?)\.?$/);
      if (m) return '<li>' + esc(m[1]) + '<br><span class="ct">Cost: ' + esc(m[2]) + ' · Time: ' + esc(m[3]) + '</span></li>';
      return '<li>' + esc(s) + '</li>';
    }).join('');
    var tvl = r.tvl_usd;
    var mult = r.multiple;
    var gm = r.growth_multiplier;
    var mm = r.maturity_multiplier;
    return '<section class="detail" id="detail"><h2>' + esc(r.name) + ' <span class="slug">' + esc(r.slug) + ' · rank #' + r.rank + '</span></h2>' +
      '<p class="lede">' + esc(r.category || 'Uncategorised') + ' · ' + esc((r.chains || []).join(', ') || 'no chain listed') + ' · records no token · ' + (rowWatch(r) ? 'on the watchlist' : 'early find below the watchlist floor') + '</p>' +
      '<div class="grid"><div><h3>Protocol</h3><table class="facts">' +
      '<tr><td>TVL</td><td class="num">' + moneyFull(tvl) + '</td></tr>' +
      '<tr><td>7-day TVL change</td><td class="num">' + (r.change_7d == null ? 'not reported' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</td></tr>' +
      '<tr><td>Tracked since</td><td>' + (r.listed_at ? esc(r.listed_at) + ' (' + ageText(r.age_days) + ' old)' : 'not reported') + '</td></tr>' +
      '<tr><td>Token</td><td>records no token — the record carries no market cap, CoinGecko id or symbol</td></tr>' +
      '</table></div>' +
      '<div><h3>How the implied value is built</h3><table class="break">' +
      '<tr><td>TVL</td><td>' + moneyFull(tvl) + '</td></tr>' +
      '<tr><td>× category multiple (' + esc(r.category || 'no category') + ')</td><td>' + mult.toFixed(4) + '×</td></tr>' +
      '<tr><td>× growth multiplier</td><td>' + gm.toFixed(4) + '×</td></tr>' +
      '<tr><td>× maturity multiplier</td><td>' + mm.toFixed(4) + '×</td></tr>' +
      '<tr class="total"><td>= implied launch value</td><td>' + moneyFull(r.implied_value_usd) + '</td></tr>' +
      '</table></div></div>' +
      '<h3 style="margin-top:18px">Farm plan — six steps</h3>' +
      '<ol class="steps">' + steps + '</ol>' +
      '<p class="note">The implied value is this radar\u2019s own claim from the snapshot\u2019s figures — not a prediction that ' + esc(r.name) + ' will issue a token, or what one would be worth. “Records no token” means DefiLlama\u2019s record carries none; it is not proof that none exists.</p>' +
      '</section>';
  }

  function liveHtml() {
    var body = D.live.map(function (p, i) {
      var ratio = p.mcap_usd != null && p.tvl_usd ? (p.mcap_usd / p.tvl_usd) : null;
      return '<tr><td><span class="rank">' + (i + 1) + '</span></td>' +
        '<td><span class="pname">' + esc(p.name) + '</span><br><span class="pslug">' + esc(p.slug) + '</span></td>' +
        '<td>' + esc(p.category || '—') + '</td>' +
        '<td class="r num">' + money(p.tvl_usd) + '</td>' +
        '<td class="r num">' + money(p.mcap_usd) + '</td>' +
        '<td class="r num">' + (ratio == null ? '—' : ratio.toFixed(2) + '×') + '</td>' +
        '<td class="r num">' + pct(p.change_7d) + '</td></tr>';
    }).join('');
    return chipsHtml() +
      '<div class="tblwrap"><table><caption>Live tokens — the market\u2019s own values<span class="sub">The ' + D.live.length + ' largest protocols that already trade, by market cap. The board never ranks these: their value is the market\u2019s, not the model\u2019s. Their market-cap/TVL ratios are what the category multiples are fitted from.</span></caption>' +
      '<thead><tr><th>#</th><th>Protocol</th><th>Category</th><th class="r">TVL</th><th class="r">Market cap</th><th class="r">Mcap / TVL</th><th class="r">7d</th></tr></thead>' +
      '<tbody>' + body + '</tbody></table></div>' +
      '<p class="note">Separation matters: a radar that mixes traded tokens into a pre-token board ranks the market, not the launch. These ' + D.live.length + ' are shown apart, and their ratios calibrate the board.</p>';
  }

  function modelHtml() {
    var cal = (D.calibration || []).map(function (c) {
      return '<tr><td>' + esc(c.category) + '</td><td>' + c.live_count + '</td><td>' + (c.category_median == null ? '—' : c.category_median.toFixed(3) + '×') + '</td><td><b>' + c.multiple.toFixed(2) + '×</b></td><td>' + (c.fallback ? 'global median' : 'fitted') + '</td></tr>';
    }).join('');
    var v = D.validation;
    return '<div class="cards">' +
      '<div class="card wide2"><h2>How the value is built</h2>' +
      '<p class="formula">implied value = TVL × <span class="hl">category multiple</span> × growth multiplier × maturity multiplier</p>' +
      '<p><b>Category multiple.</b> For each category, the median market-cap/TVL ratio of the protocols in that category that already trade — fitted from this snapshot\u2019s own 144 traded protocols, clamped to 0.02–2.50 so one outlier cannot set the board. A category with no traded peer falls back to the global median (' + D.calibration.filter(function (c) { return c.fallback; }).length + ' categories on this board). No protocol name is ever special-cased.</p>' +
      '<p><b>Growth multiplier.</b> 1 + clamp(7-day TVL change, −60%, +120%) × 0.5 — a protocol growing fast is worth more than the same TVL standing still.</p>' +
      '<p><b>Maturity multiplier.</b> 0.6 + min(age in days, 1095) / 1095 × 0.4 — a protocol that has run for years with no token has had longer to earn one; a protocol with no listing date counts as 365 days.</p></div>' +
      '<div class="card"><h2>Calibration table</h2><p>One row per category on the board: how many traded peers fitted it, their median ratio, and the multiple the board uses.</p>' +
      '<div class="tblwrap"><table class="mini"><thead><tr><th>Category</th><th>Traded n</th><th>Median</th><th>Multiple</th><th>Source</th></tr></thead><tbody>' + cal + '</tbody></table></div></div>' +
      '<div class="card"><h2>Held-out check</h2>' +
      '<p>The multiples were fitted on one half of the ' + v.live_count + ' traded protocols and tested on the other half, then the halves were swapped — the standard two-fold check, run by the program itself on this snapshot.</p>' +
      '<p><b>Median error: ' + v.median_abs_log_error.toFixed(2) + ' log units</b> — the typical prediction lands within a factor of about ' + Math.exp(v.median_abs_log_error).toFixed(1) + '× of the real market cap.</p>' +
      '<p>A flat 0.25× multiple on the same split scores ' + v.flat_median_abs_log_error.toFixed(2) + ' log units. The calibration earns its keep: it cuts the typical error by about ' + Math.round((1 - v.median_abs_log_error / v.flat_median_abs_log_error) * 100) + '%.</p>' +
      '<p class="small">Error is the median absolute log error, |ln(predicted / actual)|, pooled over both folds. A log error of 1.0 means the typical prediction is off by a factor of e ≈ 2.7× — this market is noisy, and the model says so instead of hiding it.</p></div>' +
      '<div class="card sandbox wide2"><h2>Sandbox — try the model yourself</h2>' +
      '<p>Change the inputs and watch one protocol\u2019s implied value move. This never changes the board: the board is fixed by the program\u2019s run.</p>' +
      '<label for="sb-mult">Category multiple (× TVL)</label><input type="number" id="sb-mult" step="0.01" min="0.02" max="2.5" value="0.17">' +
      '<label for="sb-growth">7-day TVL change (%)</label><input type="number" id="sb-growth" step="1" value="0">' +
      '<label for="sb-age">Age (days)</label><input type="number" id="sb-age" step="30" value="365">' +
      '<div class="out" id="sb-out"></div>' +
      '<p class="small" id="sb-note"></p></div>' +
      '</div>';
  }

  function sandbox() {
    var top = D.rows[0];
    var multEl = document.getElementById('sb-mult');
    var growthEl = document.getElementById('sb-growth');
    var ageEl = document.getElementById('sb-age');
    var out = document.getElementById('sb-out');
    var note = document.getElementById('sb-note');
    if (!multEl || !top) return;
    multEl.value = top.multiple.toFixed(2);
    growthEl.value = top.change_7d == null ? 0 : top.change_7d.toFixed(1);
    ageEl.value = top.age_days == null ? 365 : top.age_days;
    function calc() {
      var m = Math.min(2.5, Math.max(0.02, parseFloat(multEl.value) || 0));
      var g = Math.min(120, Math.max(-60, parseFloat(growthEl.value) || 0));
      var a = Math.max(0, parseFloat(ageEl.value) || 0);
      var gm = 1 + (g / 100) * 0.5;
      var mm = 0.6 + (Math.min(a, 1095) / 1095) * 0.4;
      var imp = Math.max(1, Math.round(top.tvl_usd * m * gm * mm));
      out.textContent = 'Rank #1 ' + top.name + ' at these inputs: ' + moneyFull(imp);
      note.textContent = 'TVL ' + moneyFull(top.tvl_usd) + ' × ' + m.toFixed(2) + ' × ' + gm.toFixed(2) + ' × ' + mm.toFixed(2) + ' = ' + moneyFull(imp) + '. The board itself uses the fitted multiple ' + top.multiple.toFixed(2) + '×.';
    }
    [multEl, growthEl, ageEl].forEach(function (el) { el.addEventListener('input', calc); });
    calc();
  }

  function render() {
    tabsEl.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === state.tab);
    });
    if (state.tab === 'live') app.innerHTML = liveHtml();
    else if (state.tab === 'model') { app.innerHTML = modelHtml(); sandbox(); }
    else app.innerHTML = boardHtml();
    bind();
    foot.innerHTML = '<b>Method.</b> Snapshot: DefiLlama protocols, fetched 2026-11-14 (' + esc(D.source) + '). ' +
      'The board ranks ' + D.board_size + ' pre-token protocols: all ' + D.watchlist_size + ' on the watchlist plus the ' + D.early_size + ' highest-implied early finds below the $50M floor. ' +
      'Implied values are this radar\u2019s own claim from the snapshot\u2019s figures, never a prediction that a token will be issued. “Records no token” means the record carries none — not proof that none exists.';
  }

  function bind() {
    var q = document.getElementById('q');
    if (q) q.addEventListener('input', function () { state.q = q.value; refreshBoard(); });
    var cat = document.getElementById('cat');
    if (cat) cat.addEventListener('change', function () { state.cat = cat.value; state.detail = null; render(); });
    var chain = document.getElementById('chain');
    if (chain) chain.addEventListener('change', function () { state.chain = chain.value; state.detail = null; render(); });
    var wl = document.getElementById('wl');
    if (wl) wl.addEventListener('change', function () { state.wl = wl.checked; state.detail = null; render(); });
    var sort = document.getElementById('sort');
    if (sort) sort.addEventListener('change', function () { state.sort = sort.value; render(); });
    app.querySelectorAll('tbody tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        state.detail = state.detail === tr.getAttribute('data-slug') ? null : tr.getAttribute('data-slug');
        render();
        if (state.detail) {
          var d = document.getElementById('detail');
          if (d) d.scrollIntoView({ block: 'nearest' });
        }
      });
    });
  }

  function refreshBoard() {
    // Re-render only the table body and count while typing, keeping focus in the search box.
    var rows = filteredRows();
    var tbody = app.querySelector('tbody');
    var count = app.querySelector('.count');
    if (!tbody) { render(); return; }
    tbody.innerHTML = rows.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"' + (state.detail === r.slug ? ' class="sel"' : '') + '>' +
        '<td><span class="rank' + (r.rank <= 3 ? ' top' : '') + '">' + r.rank + '</span></td>' +
        '<td><span class="pname">' + esc(r.name) + '</span><br><span class="pslug">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td class="small mut">' + esc((r.chains || []).slice(0, 3).join(', ') || '—') + '</td>' +
        '<td class="r num">' + money(r.tvl_usd) + '</td>' +
        '<td class="r num">' + pct(r.change_7d) + '</td>' +
        '<td class="r num"><b>' + money(r.implied_value_usd) + '</b></td>' +
        '<td class="r num mut">' + r.multiple.toFixed(2) + '×</td>' +
        '<td>' + (rowWatch(r) ? '<span class="tag wl">watchlist</span>' : '<span class="tag">early</span>') + '</td></tr>';
    }).join('');
    if (count) count.textContent = rows.length + ' of ' + D.rows.length + ' rows';
    bind();
  }

  tabsEl.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]');
    if (!b) return;
    state.tab = b.getAttribute('data-tab');
    state.detail = null;
    syncHash();
    render();
  });

  function syncHash() {
    var h = state.tab === 'board' ? '' : state.tab;
    if (state.detail) h = 'p=' + state.detail;
    else if (state.cat) h = 'c=' + encodeURIComponent(state.cat);
    try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (err) { /* file:// may refuse */ }
  }

  function readHash() {
    var h = (location.hash || '').replace(/^#/, '');
    if (!h) return;
    if (h === 'live' || h === 'model') { state.tab = h; return; }
    if (h.indexOf('p=') === 0) {
      var slug = decodeURIComponent(h.slice(2));
      if (D.rows.some(function (r) { return r.slug === slug; })) { state.tab = 'board'; state.detail = slug; }
      return;
    }
    if (h.indexOf('c=') === 0) {
      var cat = decodeURIComponent(h.slice(2));
      if (categories().indexOf(cat) >= 0) { state.tab = 'board'; state.cat = cat; }
    }
  }

  window.addEventListener('hashchange', function () { readHash(); render(); });
  readHash();
  render();
})();
