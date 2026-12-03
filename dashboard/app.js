// Launch Radar v4: token intelligence, OLS regression model, cross-validation metrics, farm plans and detail drawers.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) {
      state.q = '';
      state.category = 'all';
      state.chain = 'all';
      state.selected = null;
      return;
    }
    var params = new URLSearchParams(hash);
    state.q = params.get('q') || '';
    state.selected = params.get('p') || null;
    state.category = params.get('category') || 'all';
    state.chain = params.get('chain') || 'all';
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && (!r.chains || !r.chains.includes(state.chain))) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'odds') { av = a.token_odds_pct; bv = b.token_odds_pct; }
      else if (key === 'ev') { av = a.expected_value_usd; bv = b.expected_value_usd; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'Launch Radar v4' })),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: 'LOOCV error: ' + DATA.model.fit.loocv_error_pct + '%' }),
        el('span', { text: 'Walk-forward: ' + DATA.model.fit.walkforward_error_pct + '%' })
      )
    );
  }

  function lede() {
    var fit = DATA.model.fit;
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: 'Every value term fitted and tested held-out twice' }),
        el('p', { text: 'Launch Radar v4 accounts for all ' + DATA.accounting.total + ' DefiLlama protocols, fitting an OLS regression on log(mcap) vs log(TVL) and validating out-of-sample twice. Pre-token protocols are ranked by implied valuation with costed farm plans.' })
      ),
      el('div', { class: 'kpis' },
        el('div', { class: 'kpi' }, el('span', { text: 'Protocols' }), el('b', { text: String(DATA.accounting.total) })),
        el('div', { class: 'kpi' }, el('span', { text: 'Watchlist' }), el('b', { text: DATA.watchlist_size + '/40' })),
        el('div', { class: 'kpi' }, el('span', { text: 'Pre-Token' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'kpi' }, el('span', { text: 'Farmable' }), el('b', { text: String(DATA.farmable_count) })),
        el('div', { class: 'kpi' }, el('span', { text: 'Live Anchors' }), el('b', { text: String(DATA.live_size) })),
        el('div', { class: 'kpi' }, el('span', { text: 'Median Multiple' }), el('b', { text: (fit.median_multiple || 1.25).toFixed(2) + 'x' })),
        el('div', { class: 'kpi' }, el('span', { text: 'Held-Out Error' }), el('b', { text: fit.loocv_error_pct + '%' })),
        el('div', { class: 'kpi' }, el('span', { text: 'Training Peers' }), el('b', { text: String(fit.training_peers) }))
      )
    );
  }

  function integrityStrip() {
    return el('div', { class: 'integrity' },
      DATA.integrity_checks.map(function (c) {
        return el('span', { class: 'check', text: c.name });
      })
    );
  }

  function accountingSentence() {
    var acc = DATA.accounting;
    var sentence = 'Accounting audit across universe: ' + acc.ranked + ' ranked subjects + ' + acc.cex + ' CEX + ' + acc.wrapped_bridged_staked + ' bridge/wrapped/staked + ' + acc.versioned + ' versioned + ' + acc.already_trading + ' already trading = ' + acc.total + ' protocols accounted for.';
    return el('div', { class: 'accounting' }, el('b', { text: sentence }));
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();

    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category, chain...', value: state.q, 'aria-label': 'Search protocols' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });

    var catSelect = el('select', { id: 'category', 'aria-label': 'Filter category' },
      el('option', { value: 'all', text: 'All categories (' + DATA.rows.length + ')' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    catSelect.addEventListener('change', function () { state.category = catSelect.value; writeHash(); render(); });

    var chainSelect = el('select', { id: 'chain', 'aria-label': 'Filter chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (ch) { return el('option', { value: ch, text: ch, selected: ch === state.chain ? 'selected' : null }); })
    );
    chainSelect.addEventListener('change', function () { state.chain = chainSelect.value; writeHash(); render(); });

    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-Token Radar (' + DATA.board_size + ')', onclick: function () { state.tab = 'pre-token'; render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live Anchors (' + DATA.live.length + ')', onclick: function () { state.tab = 'live'; render(); } });

    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), catSelect),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chainSelect),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Mode' }), el('div', { class: 'tabs' }, pre, live)),
      el('span', { class: 'count', text: (state.tab === 'pre-token' ? rows().length : DATA.live.length) + ' items' })
    );
  }

  function filterChips() {
    if (state.category === 'all' && state.chain === 'all' && !state.q) return null;
    return el('div', { class: 'filters-bar' },
      el('span', { class: 'sub', text: 'Active filters:' }),
      state.category !== 'all' ? el('span', { class: 'chip', html: 'Category: <b>' + state.category + '</b>' }) : null,
      state.chain !== 'all' ? el('span', { class: 'chip', html: 'Chain: <b>' + state.chain + '</b>' }) : null,
      state.q ? el('span', { class: 'chip', html: 'Query: <b>' + state.q + '</b>' }) : null,
      el('button', { class: 'button', type: 'button', text: 'Reset filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; writeHash(); render(); } })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches your filter criteria' }),
        el('p', { text: 'Try broadening your search or resetting category/chain filters.' }),
        el('button', { class: 'button', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; writeHash(); render(); } })
      ));
    }
    var max = list[0].implied_value_usd || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var verdictClass = r.verdict === 'FARM' ? 'farm' : r.verdict === 'THIN' ? 'thin' : 'watch';
      var tr = el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('div', { style: 'display:flex; align-items:center; gap:6px;' },
            el('b', { text: r.name }),
            r.watchlist_badge ? el('span', { class: 'badge', text: 'WATCHLIST' }) : null
          ),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'multi-chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(4, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        )),
        el('td', { class: 'num', text: r.token_odds_pct + '%' }),
        el('td', { class: 'num', text: fmtUsd(r.expected_value_usd) }),
        el('td', null, el('span', { class: 'verdict ' + verdictClass, text: r.verdict })),
        el('td', { class: 'num', text: '$' + r.net_per_hour_usd + '/hr' })
      );
      tbody.appendChild(tr);
    });

    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols ranked by implied valuation model. Click any row for deep-dive waterfall & farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('implied', 'Implied Value'),
            sortHeader('odds', 'Odds %'),
            sortHeader('ev', 'Expected Val'),
            el('th', { scope: 'col', text: 'Verdict' }),
            el('th', { scope: 'col', text: 'Net $/hr' })
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', { class: 'num', text: 'LIVE' }),
        el('td', null, el('div', { class: 'name' },
          el('div', { style: 'display:flex; align-items:center; gap:6px;' },
            el('b', { text: r.name }),
            el('span', { class: 'badge live', text: 'TRADING' })
          ),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'multi-chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.mcap_usd && r.tvl_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) + 'x' : 'n/a' })
      ));
    });

    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Live token anchors: market capitalization is verified truth, used for OLS regression fitting and peer calibration.' }),
          el('thead', null, el('tr', null,
            el('th', { scope: 'col', text: 'Status' }),
            el('th', { scope: 'col', text: 'Protocol' }),
            el('th', { scope: 'col', text: 'TVL' }),
            el('th', { scope: 'col', text: '7d Growth' }),
            el('th', { scope: 'col', text: 'Market Cap' }),
            el('th', { scope: 'col', text: 'MCap/TVL' })
          )),
          tbody
        )
      )
    );
  }

  function modelCard() {
    var fit = DATA.model.fit;
    var termRows = (fit.term_validations || []).map(function (t) {
      return el('tr', null,
        el('td', { text: t.term }),
        el('td', { class: 'num', text: t.held_out_error_pct + '%' }),
        el('td', { class: 'num', text: t.baseline_error_pct + '%' }),
        el('td', { class: 'num', style: t.improves ? 'color:var(--success)' : 'color:var(--negative)', text: t.improves ? 'kept' : 'dropped' }),
        el('td', { class: 'num', text: String(t.peers_used) })
      );
    });
    var termTable = el('table', null,
      el('thead', null, el('tr', null,
        el('th', { scope: 'col', text: 'Value Term' }),
        el('th', { scope: 'col', text: 'Held-Out Error' }),
        el('th', { scope: 'col', text: 'Naive Baseline' }),
        el('th', { scope: 'col', text: 'In Model' }),
        el('th', { scope: 'col', text: 'Peers' })
      )),
      el('tbody', null, termRows)
    );

    var catEntries = Object.entries(fit.category_multipliers || {}).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 12);
    var catRows = catEntries.map(function (kv) {
      return el('tr', null,
        el('td', { text: kv[0] }),
        el('td', { class: 'num', text: Number(kv[1]).toFixed(2) + 'x' }),
        el('td', { class: 'num', text: ((fit.live_token_shares[kv[0]] || 0) * 100).toFixed(0) + '%' })
      );
    });
    var catTable = el('table', null,
      el('thead', null, el('tr', null,
        el('th', { scope: 'col', text: 'Category' }),
        el('th', { scope: 'col', text: 'Median MCap/TVL' }),
        el('th', { scope: 'col', text: 'Live-Token Share' })
      )),
      el('tbody', null, catRows)
    );

    return el('section', { class: 'model-card' },
      el('h2', { text: 'Model Card: every term fitted and held-out tested' }),
      el('p', { class: 'sub', text: 'Fitted on ' + fit.training_peers + ' live peer protocols using OLS regression on log10(mcap) vs log10(TVL). Each multiplier term is kept only if it lowers held-out error vs the TVL-only baseline.' }),
      el('div', { class: 'coeffs' },
        el('div', { class: 'coeff' }, el('span', { text: 'Regression Slope (b)' }), el('b', { text: fit.b.toFixed(4) })),
        el('div', { class: 'coeff' }, el('span', { text: 'Regression Intercept (a)' }), el('b', { text: fit.a.toFixed(4) })),
        el('div', { class: 'coeff' }, el('span', { text: 'Leave-One-Out Error (LOOCV)' }), el('b', { text: fit.loocv_error_pct + '%' })),
        el('div', { class: 'coeff' }, el('span', { text: 'Walk-Forward Error (2-Fold)' }), el('b', { text: fit.walkforward_error_pct + '%' }))
      ),
      el('div', null, el('h3', { style: 'margin-top:8px;', text: 'Per-term held-out validation' }), termTable),
      el('div', null, el('h3', { style: 'margin-top:16px;', text: 'Category calibration (median peer ratio, live-token share)' }), catTable)
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () {
    state.selected = null;
    writeHash();
    if (dialog.open) dialog.close();
  });

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) {
      if (dialog.open) dialog.close();
      return;
    }
    state.selected = slug;
    writeHash();
    dialog.textContent = '';

    var fit = DATA.model.fit;
    var baseSizeVal = Math.pow(10, fit.a + fit.b * Math.log10(Math.max(1000, row.tvl_usd)));

    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'brand-name', text: 'Rank #' + row.rank + ' Protocol Dossier' }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'multi-chain') })
      ),
      el('button', { class: 'close', type: 'button', text: 'Close', onclick: function () { dialog.close(); } })
    ));

    // (a) Value decomposition waterfall
    var waterfall = el('div', { class: 'waterfall' },
      el('div', { class: 'waterfall-row' }, el('span', { text: '1. Protocol TVL' }), el('b', { text: fmtUsd(row.tvl_usd) })),
      el('div', { class: 'waterfall-row' }, el('span', { text: '2. OLS Size Curve Valuation (b=' + fit.b.toFixed(3) + ')' }), el('b', { text: fmtUsd(baseSizeVal) })),
      el('div', { class: 'waterfall-row' }, el('span', { text: '3. Category Multiplier (' + (row.category || 'Other') + ': ' + row.category_multiplier + 'x)' }), el('b', { text: row.category_multiplier + 'x' })),
      el('div', { class: 'waterfall-row' }, el('span', { text: '4. 7d Growth Term (' + fmtPct(row.change_7d) + ')' }), el('b', { text: row.growth_multiplier + 'x' })),
      el('div', { class: 'waterfall-row' }, el('span', { text: '5. Maturity Term (' + fmtAge(row.age_days) + ')' }), el('b', { text: row.maturity_multiplier + 'x' })),
      el('div', { class: 'waterfall-row', style: 'border-top:1px solid var(--border); padding-top:6px; font-weight:bold;' }, el('span', { text: 'Final Implied Valuation' }), el('b', { style: 'color:var(--accent);', text: fmtUsd(row.implied_value_usd) }))
    );
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Value Decomposition Waterfall' }),
      waterfall
    ));

    // (b) Token odds derivation & calibration peers
    var oddsBox = el('div', { class: 'waterfall' },
      el('div', { class: 'waterfall-row' }, el('span', { text: 'Category Live-Token Share' }), el('b', { text: ((fit.live_token_shares[row.category || 'Other'] || 0.25) * 100).toFixed(1) + '%' })),
      el('div', { class: 'waterfall-row' }, el('span', { text: 'Age Maturity Factor' }), el('b', { text: fmtAge(row.age_days) })),
      el('div', { class: 'waterfall-row' }, el('span', { text: 'Derived Token Odds' }), el('b', { style: 'color:var(--success);', text: row.token_odds_pct + '%' })),
      el('div', { class: 'waterfall-row' }, el('span', { text: 'Expected Value (Implied x Odds)' }), el('b', { text: fmtUsd(row.expected_value_usd) }))
    );
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Token Odds & Expected Value Derivation' }),
      oddsBox,
      el('p', { class: 'sub', text: 'Category Held-Out Error: ' + fit.loocv_error_pct + '% | Nearest Priced Peers Held Out: ' + (row.calibration_peers && row.calibration_peers.length ? row.calibration_peers.map(function(p){ return p.name + ' (' + fmtUsd(p.tvl_usd) + ')'; }).join(', ') : 'None') })
    ));

    // (c) Farm plan (9-10 steps)
    var ol = el('ol', { class: 'steps' });
    (row.farm_plan_structured || []).forEach(function (st) {
      ol.appendChild(el('li', null,
        el('b', { text: 'Step ' + st.step + ' (' + st.day + '): ' + st.action }),
        el('div', { class: 'step-meta' },
          el('span', { text: 'Cost: ' + st.cost }),
          el('span', { text: 'Time: ' + st.time }),
          el('span', { text: 'Tx: ' + st.tx })
        )
      ));
    });
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Costed 10-Step Farm Plan & Verdict' }),
      el('div', { style: 'display:flex; gap:12px; align-items:center; margin-bottom:8px;' },
        el('span', { class: 'verdict ' + (row.verdict === 'FARM' ? 'farm' : row.verdict === 'THIN' ? 'thin' : 'watch'), text: row.verdict }),
        el('b', { class: 'num', style: 'color:var(--accent);', text: 'Net Yield: $' + row.net_per_hour_usd + '/hr' })
      ),
      ol
    ));

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(integrityStrip());
    shell.appendChild(accountingSentence());
    shell.appendChild(controls());
    var fc = filterChips();
    if (fc) shell.appendChild(fc);
    shell.appendChild(state.tab === 'pre-token' ? boardTable() : liveTable());
    if (state.tab === 'pre-token') shell.appendChild(modelCard());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) {
      openDetail(state.selected);
    } else if (dialog.open) {
      dialog.close();
    }

    window.__shotReady = true;
  }

  readHash();
  render();
  window.addEventListener('hashchange', function () { readHash(); render(); });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
