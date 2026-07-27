// Marketing Flight Simulator — dashboard shell.
// The UI only ever shows what the measurement layer reports; hidden variables
// stay hidden (the player infers them from lagging, noisy, conflicting lenses).

import {
  createGame, tick, actions, decisionQualityScore, channelName,
  INDUSTRIES, PAID_CHANNELS, ORGANIC_CHANNELS, CRM_FLOWS, TEAM_ROLES, TEAM_LEVELS,
  SCENARIOS, DIFFICULTY,
} from '../engine/engine.js';
import { lineChart, statTile, fmtMoney, fmtNum, fmtPct } from './charts.js';

const SAVE_KEY = 'mfs-save-v1';
const app = document.getElementById('app');
let game = load();
let activeTab = 'overview';
let seenNews = game ? game.news.length : 0;

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch { /* storage full — keep playing */ }
}

// ------------------------------------------------------------------ helpers

const last = () => game.history[game.history.length - 1] ?? null;
const hist = (n) => game.history.slice(-n);
const pts = (rows, sel) => rows.map(h => ({ x: h.week, y: sel(h) }));
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function calendarLabel(week) {
  const cal = (game.startWeekOfYear + week);
  const year = 2026 + Math.floor(cal / 52);
  const w = (cal % 52) + 1;
  return `W${w} ${year}`;
}

function advance(weeks) {
  for (let i = 0; i < weeks && !game.over; i++) tick(game);
  save();
  render();
}

function act(fn, ...args) {
  actions[fn](game, ...args);
  save();
  render();
}

// ------------------------------------------------------------------ setup

const LOGOS = ['✈️', '🚀', '☕', '🐾', '🏝️', '🎮', '👟', '💊', '🛋️', '💳', '🏋️', '🚗', '📦', '🍜', '🏨'];

const setupState = { name: '', logo: '✈️', industryKey: 'fashion', b2b: false, scenarioKey: 'startup', difficultyKey: 'operator', seed: '' };

function renderSetup() {
  const ind = INDUSTRIES[setupState.industryKey];
  app.innerHTML = `
  <div class="setup">
    <div class="card">
      <h1>✈️ Marketing Flight Simulator</h1>
      <div class="tagline">Learn marketing by running one. Build a company, buy media, grow a brand — and learn which dashboards to trust.</div>
      <div class="field"><label>Company name</label>
        <input id="su-name" placeholder="e.g. Meridian Supply Co" value="${esc(setupState.name)}" style="width:100%" />
      </div>
      <div class="field"><label>Logo</label>
        <div class="row">${LOGOS.map(l => `<button class="btn logo-btn ${setupState.logo === l ? 'primary' : ''}" data-logo="${l}">${l}</button>`).join('')}</div>
      </div>
      <div class="field"><label>Industry</label>
        <div class="choices">
          ${Object.entries(INDUSTRIES).map(([k, i]) => `
            <button class="choice ${setupState.industryKey === k ? 'sel' : ''}" data-ind="${k}">
              <div class="t">${i.name}</div>
              <div class="d">AOV ~$${i.aov.toLocaleString()} · margin ${Math.round(i.grossMargin * 100)}% · break-even ROAS ${(1 / i.grossMargin).toFixed(1)}:1</div>
            </button>`).join('')}
        </div>
      </div>
      <div class="field"><label>Business model</label>
        <div class="row">
          <button class="btn ${!setupState.b2b ? 'primary' : ''}" id="su-b2c">B2C — transactional demand</button>
          <button class="btn ${setupState.b2b ? 'primary' : ''}" id="su-b2b" ${ind.b2bCapable ? '' : 'disabled'}>B2B — pipeline &amp; long cycles${ind.b2bCapable ? '' : ' (n/a)'}</button>
        </div>
      </div>
      <div class="field"><label>Scenario</label>
        <div class="choices">
          ${Object.entries(SCENARIOS).map(([k, s]) => `
            <button class="choice ${setupState.scenarioKey === k ? 'sel' : ''}" data-scn="${k}">
              <div class="t">${s.name}</div><div class="d">${s.blurb}</div>
            </button>`).join('')}
        </div>
      </div>
      <div class="field"><label>Difficulty</label>
        <div class="choices">
          ${Object.entries(DIFFICULTY).map(([k, d]) => `
            <button class="choice ${setupState.difficultyKey === k ? 'sel' : ''}" data-diff="${k}">
              <div class="t">${d.name}</div><div class="d">${d.blurb}</div>
            </button>`).join('')}
        </div>
      </div>
      <div class="field"><label>Seed (optional — same seed, same world)</label>
        <input id="su-seed" placeholder="random" value="${esc(setupState.seed)}" />
        ${setupState.scenarioKey === 'assessment' ? '<span class="pill">Assessment mode uses a fixed cohort seed</span>' : ''}
      </div>
      <button class="btn primary" id="su-start" style="font-size:16px;padding:10px 22px">Take off →</button>
    </div>
  </div>`;

  document.getElementById('su-name').addEventListener('input', (e) => { setupState.name = e.target.value; });
  document.getElementById('su-seed').addEventListener('input', (e) => { setupState.seed = e.target.value; });
  app.querySelectorAll('[data-logo]').forEach(b => b.addEventListener('click', () => { setupState.logo = b.dataset.logo; renderSetup(); }));
  app.querySelectorAll('[data-ind]').forEach(b => b.addEventListener('click', () => {
    setupState.industryKey = b.dataset.ind;
    if (!INDUSTRIES[setupState.industryKey].b2bCapable) setupState.b2b = false;
    renderSetup();
  }));
  app.querySelectorAll('[data-scn]').forEach(b => b.addEventListener('click', () => { setupState.scenarioKey = b.dataset.scn; renderSetup(); }));
  app.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => { setupState.difficultyKey = b.dataset.diff; renderSetup(); }));
  document.getElementById('su-b2c').addEventListener('click', () => { setupState.b2b = false; renderSetup(); });
  document.getElementById('su-b2b').addEventListener('click', () => { setupState.b2b = true; renderSetup(); });
  document.getElementById('su-start').addEventListener('click', () => {
    game = createGame({
      name: setupState.name.trim() || 'Untitled Co',
      logo: setupState.logo,
      industryKey: setupState.industryKey,
      b2b: setupState.b2b,
      scenarioKey: setupState.scenarioKey,
      difficultyKey: setupState.difficultyKey,
      seed: setupState.seed ? Number(setupState.seed) || 0 : null,
    });
    tick(game); // week 0 so every dashboard has data
    seenNews = 0;
    save();
    render();
  });
}

// ------------------------------------------------------------------ shell

const TABS = [
  ['overview', 'Overview'], ['ads', 'Media Plan'], ['analytics', 'Analytics'],
  ['brand', 'Brand & Market'], ['crm', 'CRM'], ['team', 'Team'],
  ['finance', 'Finance'], ['news', 'News'], ['journal', 'Journal'],
];

function render() {
  if (!game) return renderSetup();
  const h = last();
  const unread = game.news.length - seenNews;
  app.innerHTML = `
    <div class="topbar">
      <div class="brandmark">${game.config.logo} ${esc(game.name)} <span class="industry">${game.industryName} · ${SCENARIOS[game.config.scenarioKey].name} · ${DIFFICULTY[game.config.difficultyKey].name}</span></div>
      <div class="topstat"><span class="k">Date</span><span class="v">${calendarLabel(game.week - 1)}</span></div>
      <div class="topstat"><span class="k">Cash</span><span class="v ${game.cash < 0 ? 'neg' : ''}">${game.sandbox ? '∞' : fmtMoney(game.cash)}</span></div>
      <div class="topstat"><span class="k">Revenue /wk</span><span class="v">${h ? fmtMoney(h.revenue) : '—'}</span></div>
      <div class="topstat"><span class="k">Profit /wk</span><span class="v ${h && h.profit < 0 ? 'neg' : ''}">${h ? fmtMoney(h.profit) : '—'}</span></div>
      <div class="spacer"></div>
      <div class="timectl">
        <button id="adv1" ${game.over ? 'disabled' : ''}>▶ 1 wk</button>
        <button id="adv4" ${game.over ? 'disabled' : ''}>▶▶ 4 wks</button>
        <button id="adv13" ${game.over ? 'disabled' : ''}>⏩ Quarter</button>
        <button id="newgame" class="secondary" title="Start over">New game</button>
      </div>
    </div>
    ${game.over ? `<div class="card gameover"><h2>🛬 Flight over — ${game.overReason === 'insolvency' ? 'the company ran out of cash' : game.overReason}</h2>
      <p>You survived ${game.week} weeks. Decision-quality score: <b>${decisionQualityScore(game)}/100</b>. Outcomes can be luck; process is skill — review the Journal to see what you knew when you decided.</p></div>` : ''}
    <div class="tabs">
      ${TABS.map(([k, label]) => `<button data-tab="${k}" class="${activeTab === k ? 'active' : ''}">${label}${k === 'news' && unread > 0 ? '<span class="dot"></span>' : ''}</button>`).join('')}
    </div>
    <div id="view"></div>
  `;
  document.getElementById('adv1').addEventListener('click', () => advance(1));
  document.getElementById('adv4').addEventListener('click', () => advance(4));
  document.getElementById('adv13').addEventListener('click', () => advance(13));
  document.getElementById('newgame').addEventListener('click', () => {
    if (confirm('Abandon this company and start a new simulation?')) {
      localStorage.removeItem(SAVE_KEY);
      game = null;
      render();
    }
  });
  app.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => {
    activeTab = b.dataset.tab;
    if (activeTab === 'news') seenNews = game.news.length;
    render();
  }));
  const view = document.getElementById('view');
  VIEWS[activeTab](view);
}

// ------------------------------------------------------------------ views

const VIEWS = { overview, ads, analytics, brand, crm, team, finance, news, journal };

function coachBlock() {
  if (!game.coachTips?.length) return '';
  return `<div class="card"><h3>🧭 Coach</h3>${game.coachTips.map(t => `<div class="callout coach">${esc(t)}</div>`).join('')}</div>`;
}

function overview(view) {
  const h = last();
  if (!h) { view.innerHTML = '<div class="card">Advance a week to generate your first reports.</div>'; return; }
  const rows = hist(52);
  const m = h.measured;
  view.innerHTML = `
    <div class="tiles">
      ${statTile('Revenue (wk)', fmtMoney(h.revenue))}
      ${statTile('Net profit (wk)', fmtMoney(h.profit), null, h.profit >= 0 ? 'good' : 'bad')}
      ${statTile('Orders' + (game.config.b2b ? ' (deals won)' : ''), fmtNum(h.orders))}
      ${statTile('Platform ROAS', m.platformSpend > 0 ? m.blendedPlatformRoas.toFixed(2) : '—', 'as reported by ad platforms')}
      ${statTile('Market share (est.)', fmtPct(h.marketShare), 'industry panel estimate')}
      ${statTile(game.config.b2b ? 'Customers' : 'Active customers', fmtNum(h.customers))}
    </div>
    ${coachBlock()}
    <div class="grid2">
      <div class="card"><div id="c-rev"></div></div>
      <div class="card"><div id="c-orders"></div>
        <div class="callout warn">The ads platforms and web analytics disagree — permanently. Platforms over-claim; analytics under-counts. Neither is the truth.</div>
      </div>
    </div>
    <div class="grid2">
      <div class="card"><div id="c-share"></div></div>
      <div class="card"><div id="c-cash"></div></div>
    </div>`;
  lineChart(document.getElementById('c-rev'), {
    title: 'Revenue & net profit (weekly)',
    series: [
      { name: 'Revenue', points: pts(rows, r => r.revenue) },
      { name: 'Net profit', points: pts(rows, r => r.profit) },
    ], yFmt: fmtMoney, xFmt: calendarLabel,
  });
  lineChart(document.getElementById('c-orders'), {
    title: 'Conversions: two dashboards, one reality',
    series: [
      { name: 'Ad platforms (claimed)', points: pts(rows, r => r.measured.platformConvTotal) },
      { name: 'Web analytics (last-click)', points: pts(rows, r => r.measured.gaOrders) },
    ], yFmt: fmtNum, xFmt: calendarLabel,
  });
  lineChart(document.getElementById('c-share'), {
    title: 'Share of voice vs share of market',
    series: [
      { name: 'Share of voice', points: pts(rows, r => r.sov * 100) },
      { name: 'Share of market', points: pts(rows, r => r.marketShare * 100) },
    ], yFmt: (v) => v.toFixed(1) + '%', xFmt: calendarLabel,
  });
  lineChart(document.getElementById('c-cash'), {
    title: game.sandbox ? 'Cash (sandbox — unlimited)' : 'Cash position',
    series: [{ name: 'Cash', points: pts(rows, r => r.cash) }], yFmt: fmtMoney, xFmt: calendarLabel,
  });
}

// ---- Media plan (ads manager + organic investments)

function ads(view) {
  const h = last();
  const m = h?.measured;
  const paid = Object.keys(PAID_CHANNELS);
  const organic = Object.keys(ORGANIC_CHANNELS);
  const totalBudget = [...paid, ...organic].reduce((s, k) => s + (game.levers.budgets[k] || 0), 0);
  const brandish = paid.reduce((s, k) => s + (game.levers.budgets[k] || 0) * PAID_CHANNELS[k].brandWeight, 0)
    + organic.reduce((s, k) => s + (game.levers.budgets[k] || 0) * 0.7, 0);
  const brandShare = totalBudget > 0 ? brandish / totalBudget : 0;
  const weeksSinceRefresh = (() => {
    for (let i = game.journal.length - 1; i >= 0; i--) if (game.journal[i].text.startsWith('Commissioned fresh creative')) return game.week - game.journal[i].week;
    return game.week;
  })();

  const groups = {};
  for (const [k, ch] of Object.entries(PAID_CHANNELS)) (groups[ch.group] ??= []).push([k, ch]);

  view.innerHTML = `
    ${coachBlock()}
    <div class="card">
      <h2>Weekly media plan <span class="pill">total ${fmtMoney(totalBudget)}/wk</span>
      ${Number.isFinite(game.budgetCap) ? `<span class="pill">CFO cap ${fmtMoney(game.budgetCap)}/wk</span>` : ''}</h2>
      <div class="mut">Brand ↔ activation balance (evidence base: ~60% brand / 40% activation for long-run growth)</div>
      <div class="split-meter">
        <div class="brand" style="width:${(brandShare * 100).toFixed(0)}%"></div>
        <div class="act" style="width:${((1 - brandShare) * 100).toFixed(0)}%"></div>
      </div>
      <div class="mut">${(brandShare * 100).toFixed(0)}% brand-building · ${((1 - brandShare) * 100).toFixed(0)}% activation</div>
      <div class="row" style="margin-top:10px">
        <button class="btn" id="refresh-creative">🎨 Commission fresh creative ($6,000)</button>
        <span class="mut">${weeksSinceRefresh >= game.week ? 'Never refreshed' : `Last refresh ${weeksSinceRefresh} wk ago`} — creative wears out with spend; you won't see fatigue on any dashboard, only in declining CTRs.</span>
      </div>
    </div>
    ${Object.entries(groups).map(([g, chans]) => `
      <div class="card"><h3>${g}</h3>
        ${chans.map(([k, ch]) => budgetRow(k, ch)).join('')}
      </div>`).join('')}
    <div class="card"><h3>Organic & Earned (compounding, delayed)</h3>
      ${organic.map(k => budgetRow(k, ORGANIC_CHANNELS[k])).join('')}
      <div class="callout">These build stocks — search authority, followers, backlinks, trust — that pay back over quarters, not days. Nothing here will ever show a ROAS.</div>
    </div>
    <div class="card">
      <h2>Ads manager <span class="pill">platform-reported</span></h2>
      ${m && Object.keys(m.platform).length ? adsTable(m) : '<div class="mut">No paid activity last week.</div>'}
      <div class="callout warn">Conversions here are claimed by the platforms (view-through, modelled, and non-incremental conversions included). Compare against Analytics — and run a lift test in Brand &amp; Market to estimate the truth.</div>
    </div>`;

  document.getElementById('refresh-creative').addEventListener('click', () => act('refreshCreative'));
  view.querySelectorAll('[data-budget]').forEach(inp => {
    inp.addEventListener('change', () => act('setBudget', inp.dataset.budget, Number(inp.value) || 0));
  });
}

function budgetRow(k, ch) {
  const b = game.levers.budgets[k] || 0;
  const bench = PAID_CHANNELS[k];
  const meta = bench
    ? `avg CPC ~$${bench.cpc.toFixed(2)}${bench.b2bOnly ? ' · B2B-focused' : ''}`
    : { seo: 'content, technical health, backlinks', content_social: 'posts, video, community', influencers: 'nano → celebrity tiers', pr: 'press, events, partnerships' }[k] ?? '';
  return `<div class="budget-row">
    <div>${ch.name}<div class="meta">${meta}</div></div>
    <input type="number" min="0" step="500" value="${b}" data-budget="${k}" aria-label="${ch.name} weekly budget" />
    <div class="meta">$/week</div>
  </div>`;
}

function adsTable(m) {
  const rows = Object.entries(m.platform);
  const t = rows.reduce((a, [, p]) => ({ spend: a.spend + p.spend, clicks: a.clicks + p.clicks, conv: a.conv + p.conversions, rev: a.rev + p.revenue }), { spend: 0, clicks: 0, conv: 0, rev: 0 });
  return `<div class="table-scroll"><table>
    <thead><tr><th>Channel</th><th>Spend</th><th>Impr.</th><th>Clicks</th><th>CTR</th><th>CPC</th><th>Conv.</th><th>CPA</th><th>ROAS</th></tr></thead>
    <tbody>
      ${rows.map(([k, p]) => `<tr><td>${channelName(k)}</td><td>${fmtMoney(p.spend)}</td><td>${fmtNum(p.impressions)}</td><td>${fmtNum(p.clicks)}</td><td>${fmtPct(p.ctr, 2)}</td><td>$${p.cpc.toFixed(2)}</td><td>${fmtNum(p.conversions)}</td><td>${p.conversions > 0.5 ? '$' + p.cpa.toFixed(0) : '—'}</td><td>${p.roas.toFixed(2)}</td></tr>`).join('')}
      <tr class="total"><td>Total</td><td>${fmtMoney(t.spend)}</td><td></td><td>${fmtNum(t.clicks)}</td><td></td><td></td><td>${fmtNum(t.conv)}</td><td>${t.conv > 0.5 ? '$' + (t.spend / t.conv).toFixed(0) : '—'}</td><td>${t.spend > 0 ? (t.rev / t.spend).toFixed(2) : '—'}</td></tr>
    </tbody></table></div>`;
}

// ---- Analytics (web analytics lens)

function analytics(view) {
  const h = last();
  if (!h) { view.innerHTML = '<div class="card">No data yet.</div>'; return; }
  const rows = hist(52);
  const m = h.measured;
  const attr = m.gaAttribution;
  const labels = {
    paid_search: 'Paid Search (generic)', brand_search: 'Paid Search (brand)', paid_social: 'Paid Social',
    display_video: 'Display & Video', seo: 'Organic Search', direct: 'Direct', social: 'Organic Social',
    email: 'Email / SMS', referral: 'Referral',
  };
  const totalAttr = Object.values(attr).reduce((s, v) => s + v, 0);
  const mobileShare = 0.74, mobileCvrGap = 0.65;
  const blendedCvr = h.sessions > 0 ? m.gaOrders / h.sessions : 0;
  const desktopCvr = blendedCvr / (mobileShare * mobileCvrGap + (1 - mobileShare));
  view.innerHTML = `
    <div class="tiles">
      ${statTile('Sessions (wk)', fmtNum(h.sessions))}
      ${statTile('Tracked orders', fmtNum(m.gaOrders), 'web analytics, last-click')}
      ${statTile('Tracked revenue', fmtMoney(m.gaRevenue))}
      ${statTile('Conversion rate', fmtPct(blendedCvr, 2), 'sitewide')}
    </div>
    <div class="callout warn">Ad platforms claim <b>${fmtNum(m.platformConvTotal)}</b> conversions this week; analytics tracked <b>${fmtNum(m.gaOrders)}</b> orders in total. Both are lenses, not the market.</div>
    <div class="grid2">
      <div class="card"><h3>Orders by last-click source</h3>
        <div class="table-scroll"><table><thead><tr><th>Source</th><th>Orders</th><th>Share</th></tr></thead><tbody>
          ${Object.entries(attr).filter(([, v]) => v > 0.05).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${labels[k] ?? k}</td><td>${fmtNum(v)}</td><td>${totalAttr > 0 ? fmtPct(v / totalAttr) : '—'}</td></tr>`).join('')}
        </tbody></table></div>
        <div class="mut">Last-click flatters bottom-funnel sources; upper-funnel work shows up as “Direct” and “Organic” weeks later.</div>
      </div>
      <div class="card"><h3>Device mix</h3>
        <div class="table-scroll"><table><thead><tr><th>Device</th><th>Sessions</th><th>Conv. rate</th></tr></thead><tbody>
          <tr><td>Mobile</td><td>${fmtNum(h.sessions * mobileShare)}</td><td>${fmtPct(desktopCvr * mobileCvrGap, 2)}</td></tr>
          <tr><td>Desktop</td><td>${fmtNum(h.sessions * (1 - mobileShare))}</td><td>${fmtPct(desktopCvr, 2)}</td></tr>
        </tbody></table></div>
        <div class="mut">Mobile carries ~74% of traffic at materially lower intent — the research-and-commit gap.</div>
        <div style="margin-top:10px" class="row">
          <button class="btn" data-site="15000">🔧 CRO sprint ($15k)</button>
          <button class="btn" data-site="60000">🏗️ Site replatform ($60k)</button>
        </div>
        <div class="mut">Site quality quietly multiplies every channel. It also quietly rots.</div>
      </div>
    </div>
    <div class="card"><div id="c-sessions"></div></div>`;
  lineChart(document.getElementById('c-sessions'), {
    title: 'Sessions (weekly)',
    series: [{ name: 'Sessions', points: pts(rows, r => r.sessions) }], yFmt: fmtNum, xFmt: calendarLabel,
  });
  view.querySelectorAll('[data-site]').forEach(b => b.addEventListener('click', () => act('investWebsite', Number(b.dataset.site))));
}

// ---- Brand & market

function brand(view) {
  const h = last();
  if (!h) { view.innerHTML = '<div class="card">No data yet.</div>'; return; }
  const rows = hist(78);
  // survey tracker: monthly readings only (lagged + noisy, from the measurement layer)
  const tracker = rows.filter(r => r.week % 4 === 0 && r.measured.trackerAwareness != null)
    .map(r => ({ x: r.week, y: r.measured.trackerAwareness * 100 }));
  const stars = '★'.repeat(Math.round(h.rating)) + '☆'.repeat(5 - Math.round(h.rating));
  const paidKeys = Object.keys(PAID_CHANNELS).filter(k => (game.levers.budgets[k] || 0) > 0);
  const pending = game.liftTests.filter(t => !t.done);
  const done = game.liftTests.filter(t => t.done);
  view.innerHTML = `
    ${coachBlock()}
    <div class="tiles">
      ${statTile('Share of voice', fmtPct(h.sov), 'competitive intel estimate')}
      ${statTile('ESOV', `${h.esovPts >= 0 ? '+' : ''}${h.esovPts.toFixed(1)} pts`, 'SOV − SOM', h.esovPts >= 0 ? 'good' : 'bad')}
      ${statTile('Review rating', `${h.rating.toFixed(1)} <span class="stars">${stars}</span>`, `${fmtNum(h.reviewCount)} reviews`)}
      ${statTile('Aided awareness', h.measured.trackerAwareness != null ? fmtPct(h.measured.trackerAwareness) : '—', 'brand tracker survey (lagged, ±noise)')}
    </div>
    <div class="grid2">
      <div class="card"><div id="c-tracker"></div>
        <div class="mut">Surveys are a lagging, noisy window into brand health — the underlying variable is never directly visible.</div>
      </div>
      <div class="card"><div id="c-sov"></div>
        <div class="mut">Sustained positive ESOV historically converts to market-share growth (~0.5 pts/yr per 10 ESOV points; more for leaders, less for challengers).</div>
      </div>
    </div>
    <div class="grid2">
      <div class="card"><h3>Competitors</h3>
        <div class="table-scroll"><table><thead><tr><th>Competitor</th><th>Est. share</th><th>Posture</th></tr></thead><tbody>
          ${(game.competitors ?? []).map(c => `<tr><td>${esc(c.name)}</td><td>${fmtPct(c.share)}</td><td>${c.spendMult > 1.15 ? '🔥 Aggressive' : c.spendMult > 1.02 ? 'Leaning in' : 'Steady'}</td></tr>`).join('')}
        </tbody></table></div>
        <div class="mut">Rivals respond to your growth — no strategy stays uncontested.</div>
      </div>
      <div class="card"><h3>Incrementality testing</h3>
        <p class="small">Geo-holdout lift test: $15,000, 4 weeks. The only way to see how many platform-claimed conversions are real.</p>
        <div class="row">
          <select id="lift-chan">${paidKeys.length ? paidKeys.map(k => `<option value="${k}">${channelName(k)}</option>`).join('') : '<option disabled>No active paid channels</option>'}</select>
          <button class="btn primary" id="lift-run" ${paidKeys.length ? '' : 'disabled'}>Run lift test</button>
        </div>
        ${pending.map(t => `<div class="callout">⏳ ${channelName(t.channel)} — results in ${Math.max(0, 4 - (game.week - t.startWeek))} wk</div>`).join('')}
        ${done.map(t => `<div class="callout coach">📐 ${channelName(t.channel)}: ~${Math.round(t.result * 100)}% of platform-claimed conversions were incremental (measured W${t.startWeek + 4})</div>`).join('')}
      </div>
    </div>`;
  lineChart(document.getElementById('c-tracker'), {
    title: 'Brand tracker: aided awareness (monthly survey)',
    series: [{ name: 'Aided awareness %', points: tracker, color: 'var(--series-3)' }],
    yFmt: (v) => v.toFixed(1) + '%', xFmt: calendarLabel,
  });
  lineChart(document.getElementById('c-sov'), {
    title: 'Share of voice vs share of market',
    series: [
      { name: 'SOV', points: pts(rows, r => r.sov * 100) },
      { name: 'SOM', points: pts(rows, r => r.marketShare * 100) },
    ], yFmt: (v) => v.toFixed(1) + '%', xFmt: calendarLabel,
  });
  const runBtn = document.getElementById('lift-run');
  if (runBtn && !runBtn.disabled) runBtn.addEventListener('click', () => act('runLiftTest', document.getElementById('lift-chan').value));
}

// ---- CRM

function crm(view) {
  const h = last();
  const rows = hist(52);
  view.innerHTML = `
    <div class="tiles">
      ${statTile('Email list', fmtNum(game.hidden.emailList), 'subscribers')}
      ${statTile('CRM revenue (wk)', h ? fmtMoney(h.crmRevenue) : '—', 'flows + campaigns')}
      ${statTile('Campaigns / wk', game.levers.campaignEmailsPerWeek, 'broadcast sends')}
    </div>
    <div class="grid2">
      <div class="card"><h3>Automated flows</h3>
        <div class="mut">Triggered flows outperform broadcast ~2.5x on engagement. Benchmarked revenue-per-recipient shown.</div>
        <div class="table-scroll"><table><thead><tr><th>Flow</th><th>RPR bench</th><th>Setup</th><th>$/wk</th><th></th></tr></thead><tbody>
        ${Object.entries(CRM_FLOWS).map(([k, f]) => `
          <tr><td>${f.name}</td><td>${f.rpr ? '$' + f.rpr.toFixed(2) : '—'}</td><td>$${f.setupCost.toLocaleString()}</td><td>$${f.weeklyCost}</td>
          <td><button class="btn ${game.levers.flows[k] ? 'primary' : ''}" data-flow="${k}">${game.levers.flows[k] ? 'On' : 'Off'}</button></td></tr>`).join('')}
        </tbody></table></div>
        <div class="callout">The referral program is dual-sided — benchmarks show +29% participation vs one-sided. Referred customers convert better, spend ~25% more, and retain longer.</div>
      </div>
      <div class="card"><h3>Broadcast cadence</h3>
        <p class="small">More sends, more revenue — until unsubscribes eat the list. Above ~2 sends/week fatigue sets in.</p>
        <input type="range" id="cadence" min="0" max="5" step="1" value="${game.levers.campaignEmailsPerWeek}" />
        <div class="mut">${game.levers.campaignEmailsPerWeek} campaign(s) per week</div>
        <div id="c-list" style="margin-top:14px"></div>
      </div>
    </div>`;
  view.querySelectorAll('[data-flow]').forEach(b => b.addEventListener('click', () => act('toggleFlow', b.dataset.flow)));
  document.getElementById('cadence').addEventListener('change', (e) => {
    game.levers.campaignEmailsPerWeek = Number(e.target.value);
    save(); render();
  });
  lineChart(document.getElementById('c-list'), {
    title: 'Email list size',
    series: [{ name: 'Subscribers', points: pts(rows, r => r.emailList) }], yFmt: fmtNum, xFmt: calendarLabel,
  });
}

// ---- Team

function team(view) {
  const morale = game.hidden.teamMorale;
  view.innerHTML = `
    ${coachBlock()}
    <div class="tiles">
      ${statTile('Headcount', game.team.length)}
      ${statTile('Payroll /wk', fmtMoney(game.team.reduce((s, m) => s + TEAM_LEVELS[m.level].weeklyCost, 0)))}
      ${statTile('Team morale', fmtPct(morale, 0), morale < 0.4 ? '⚠️ attrition risk' : morale > 0.7 ? 'healthy' : 'strained', morale < 0.4 ? 'bad' : morale > 0.7 ? 'good' : 'warn')}
    </div>
    <div class="grid2">
      <div class="card"><h3>Roster</h3>
        ${game.team.length ? `<div class="table-scroll"><table><thead><tr><th>Role</th><th>Level</th><th>Tenure</th><th></th></tr></thead><tbody>
          ${game.team.map(m => `<tr><td>${TEAM_ROLES[m.role].name}</td><td>${TEAM_LEVELS[m.level].name}</td><td>${m.weeksIn >= 99 ? 'veteran' : m.weeksIn + ' wk' + (m.weeksIn < TEAM_LEVELS[m.level].rampWeeks ? ' (ramping)' : '')}</td>
          <td><button class="btn danger" data-fire="${m.id}">Let go</button></td></tr>`).join('')}
        </tbody></table></div>` : '<p class="mut">Nobody on the team. Channels run at ~55% effectiveness without specialists; creative quality suffers most.</p>'}
        <div class="callout warn">Firing is irreversible and dents morale. Overloading a small team with a big media plan quietly degrades execution before anyone resigns.</div>
      </div>
      <div class="card"><h3>Hire</h3>
        <div class="row">
          <select id="hire-role">${Object.entries(TEAM_ROLES).map(([k, r]) => `<option value="${k}">${r.name}</option>`).join('')}</select>
          <select id="hire-level">${Object.entries(TEAM_LEVELS).map(([k, l]) => `<option value="${k}">${l.name} — $${l.weeklyCost.toLocaleString()}/wk, ${l.rampWeeks} wk ramp</option>`).join('')}</select>
          <button class="btn primary" id="hire-btn">Hire</button>
        </div>
        <p class="small mut" style="margin-top:8px">Agencies ramp in a week but cost a premium forever. Juniors are cheap and slow. Seniors unlock better creative and execution — team capability multiplies every channel you run.</p>
      </div>
    </div>`;
  view.querySelectorAll('[data-fire]').forEach(b => b.addEventListener('click', () => act('fire', b.dataset.fire)));
  document.getElementById('hire-btn').addEventListener('click', () => act('hire', document.getElementById('hire-role').value, document.getElementById('hire-level').value));
}

// ---- Finance

function finance(view) {
  const h = last();
  if (!h) { view.innerHTML = '<div class="card">No data yet.</div>'; return; }
  const rows = hist(52);
  const q = hist(13);
  const sum = (sel) => q.reduce((s, r) => s + sel(r), 0);
  const runway = h.profit < 0 && !game.sandbox ? Math.floor(game.cash / -h.profit) : null;
  view.innerHTML = `
    <div class="tiles">
      ${statTile('Cash', game.sandbox ? '∞' : fmtMoney(game.cash), runway != null ? `~${runway} wk runway at current burn` : null, game.cash < 0 ? 'bad' : null)}
      ${statTile('Quarter revenue', fmtMoney(sum(r => r.revenue)))}
      ${statTile('Quarter net', fmtMoney(sum(r => r.profit)), null, sum(r => r.profit) >= 0 ? 'good' : 'bad')}
      ${statTile('Gross margin', fmtPct(h.marginEff, 1), `price index ${game.levers.price.toFixed(2)}`)}
    </div>
    ${game.quarterlyProfitTarget != null ? `<div class="callout">Board target: <b>${fmtMoney(game.quarterlyProfitTarget)}</b> profit per quarter. Budget cap ${fmtMoney(game.budgetCap)}/wk. Miss and the CFO cuts; deliver and the cap rises.</div>` : ''}
    <div class="grid2">
      <div class="card"><h3>P&amp;L — last week / last quarter</h3>
        <div class="table-scroll"><table><thead><tr><th></th><th>Week</th><th>Quarter</th></tr></thead><tbody>
          <tr><td>Revenue</td><td>${fmtMoney(h.revenue)}</td><td>${fmtMoney(sum(r => r.revenue))}</td></tr>
          <tr><td>Cost of goods</td><td>−${fmtMoney(h.costs.cogs)}</td><td>−${fmtMoney(sum(r => r.costs.cogs))}</td></tr>
          <tr><td>Operations</td><td>−${fmtMoney(h.costs.ops)}</td><td>−${fmtMoney(sum(r => r.costs.ops))}</td></tr>
          <tr><td>Media spend</td><td>−${fmtMoney(h.costs.media)}</td><td>−${fmtMoney(sum(r => r.costs.media))}</td></tr>
          <tr><td>Payroll & fixed</td><td>−${fmtMoney(h.costs.team + h.costs.fixed)}</td><td>−${fmtMoney(sum(r => r.costs.team + r.costs.fixed))}</td></tr>
          <tr><td>Tools & tech</td><td>−${fmtMoney(h.costs.tech)}</td><td>−${fmtMoney(sum(r => r.costs.tech))}</td></tr>
          <tr class="total"><td>Net</td><td>${fmtMoney(h.profit)}</td><td>${fmtMoney(sum(r => r.profit))}</td></tr>
        </tbody></table></div>
      </div>
      <div class="card"><h3>Pricing</h3>
        <p class="small">Price index vs market average. Elasticity is industry-specific and invisible — strong brands get away with more.</p>
        <input type="range" id="price" min="0.7" max="1.4" step="0.05" value="${game.levers.price}" />
        <div class="mut">Current: ${game.levers.price.toFixed(2)}× market price</div>
        <div id="c-profit" style="margin-top:12px"></div>
      </div>
    </div>
    ${game.config.b2b && h.pipeline ? `<div class="card"><h3>Pipeline</h3>
      <div class="tiles">
        ${statTile('New leads (wk)', fmtNum(h.pipeline.leads))}
        ${statTile('Open pipeline', fmtNum(h.pipeline.open), 'leads in play')}
        ${statTile('Deals won (wk)', h.pipeline.closed)}
        ${statTile('Customers', fmtNum(h.pipeline.customers))}
      </div>
      <div class="mut">Marketing you do this quarter closes (or doesn’t) two quarters from now.</div>
    </div>` : ''}`;
  document.getElementById('price').addEventListener('change', (e) => act('setPrice', Number(e.target.value)));
  lineChart(document.getElementById('c-profit'), {
    title: 'Net profit (weekly)',
    series: [{ name: 'Net profit', points: pts(rows, r => r.profit), color: 'var(--series-3)' }], yFmt: fmtMoney, xFmt: calendarLabel,
  });
}

// ---- News & journal

function news(view) {
  view.innerHTML = `<div class="card"><h2>Newsroom</h2>
    ${game.news.length ? game.news.map(n => `
      <div class="news-item">
        <div class="when">${calendarLabel(n.week)}</div>
        <div class="head"><span class="kind ${n.kind}">${n.kind}</span>${esc(n.headline)}</div>
        <div class="body">${esc(n.body)}</div>
      </div>`).join('') : '<p class="mut">Quiet out there. It won’t last.</p>'}
  </div>`;
}

function journal(view) {
  const score = decisionQualityScore(game);
  view.innerHTML = `
    <div class="tiles">
      ${statTile('Decision-quality score', `${score}/100`, 'process, not luck: ESOV discipline, budget balance, creative upkeep, runway, testing')}
      ${statTile('Lift tests run', game.score.liftTests)}
      ${statTile('Weeks flown', game.week)}
    </div>
    <div class="card"><h2>Decision journal</h2>
      <p class="mut">Every choice, logged with the data you could see at the time. Honest retrospectives beat hindsight.</p>
      ${game.journal.length ? `<div class="table-scroll" style="max-height:480px"><table><thead><tr><th>When</th><th>Decision</th><th>Rev /wk then</th><th>ROAS then</th><th>Cash then</th></tr></thead><tbody>
        ${[...game.journal].reverse().map(j => `<tr><td>${calendarLabel(j.week)}</td><td style="white-space:normal">${esc(j.text)}</td><td>${fmtMoney(j.kpis.revenue)}</td><td>${j.kpis.roas ?? '—'}</td><td>${fmtMoney(j.kpis.cash)}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="mut">No decisions logged yet.</p>'}
    </div>`;
}

render();
