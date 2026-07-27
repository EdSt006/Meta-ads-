import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, tick, actions, decisionQualityScore } from '../src/engine/engine.js';
import { INDUSTRIES, breakEvenRoas, seasonalityAt } from '../src/data/industries.js';
import { PAID_CHANNELS } from '../src/data/channels.js';

function newGame(overrides = {}) {
  return createGame({ name: 'TestCo', industryKey: 'fashion', scenarioKey: 'startup', difficultyKey: 'operator', seed: 42, ...overrides });
}

function run(game, weeks) {
  let snap = null;
  for (let i = 0; i < weeks && !game.over; i++) snap = tick(game);
  return snap;
}

function setPlan(game, plan) {
  for (const [k, v] of Object.entries(plan)) actions.setBudget(game, k, v);
}

test('determinism: same seed → identical trajectories', () => {
  const a = newGame(), b = newGame();
  setPlan(a, { meta: 8000, google_search: 5000 });
  setPlan(b, { meta: 8000, google_search: 5000 });
  run(a, 30); run(b, 30);
  assert.equal(a.history.length, b.history.length);
  for (let i = 0; i < a.history.length; i++) {
    assert.ok(Math.abs(a.history[i].revenue - b.history[i].revenue) < 1e-6);
  }
});

test('all industries simulate 52 weeks without NaN or blow-ups', () => {
  for (const key of Object.keys(INDUSTRIES)) {
    const g = newGame({ industryKey: key, scenarioKey: 'scaleup' });
    setPlan(g, { meta: 10000, google_search: 8000, seo: 3000, youtube: 4000 });
    run(g, 52);
    for (const h of g.history) {
      assert.ok(Number.isFinite(h.revenue) && h.revenue >= 0, `${key} revenue finite`);
      assert.ok(Number.isFinite(h.cash), `${key} cash finite`);
      assert.ok(h.marketShare >= 0 && h.marketShare <= 0.9, `${key} share bounded`);
      assert.ok(h.awareness >= 0 && h.awareness <= 1, `${key} awareness bounded`);
    }
  }
});

test('spending money produces more revenue than spending nothing', () => {
  const idle = newGame({ scenarioKey: 'scaleup' });
  const active = newGame({ scenarioKey: 'scaleup' });
  setPlan(active, { meta: 15000, google_search: 10000, seo: 4000 });
  run(idle, 40); run(active, 40);
  const rev = (g) => g.history.slice(-10).reduce((s, h) => s + h.revenue, 0);
  assert.ok(rev(active) > rev(idle) * 1.15, `active ${rev(active)} should beat idle ${rev(idle)}`);
});

test('diminishing returns: doubling spend does not double incremental clicks', () => {
  const small = newGame(), big = newGame();
  setPlan(small, { google_search: 10000 });
  setPlan(big, { google_search: 80000 });
  const s = run(small, 8), b = run(big, 8);
  const cs = s.channels.google_search.clicks, cb = b.channels.google_search.clicks;
  assert.ok(cb / cs < 8, `8x spend gave ${cb / cs}x clicks — should be < 8 (saturation)`);
});

test('brand investment compounds: heavy brand mix beats zero-brand mix on awareness and long-run demand', () => {
  const perfOnly = newGame({ scenarioKey: 'scaleup' });
  const balanced = newGame({ scenarioKey: 'scaleup' });
  setPlan(perfOnly, { google_search: 12000, brand_search: 4000, microsoft_ads: 4000 });
  setPlan(balanced, { google_search: 6000, youtube: 7000, tiktok: 4000, meta: 3000 });
  run(perfOnly, 78); run(balanced, 78);
  assert.ok(balanced.hidden.awareness > perfOnly.hidden.awareness * 1.3, 'brand-weighted mix should build materially more awareness');
  assert.ok(balanced.hidden.brandEquity > perfOnly.hidden.brandEquity, 'and more brand equity');
});

test('platform dashboards over-claim vs truth (measurement gap exists)', () => {
  const g = newGame({ scenarioKey: 'scaleup' });
  setPlan(g, { google_search: 8000, brand_search: 3000, meta: 8000 });
  const snap = run(g, 12);
  const truthIncr = Object.values(snap.channels).reduce((s, c) => s + c.incremental, 0);
  assert.ok(snap.measured.platformConvTotal > truthIncr * 1.3, 'platform-reported conversions should exceed true incremental conversions');
});

test('brand search reports stellar ROAS but is mostly non-incremental', () => {
  const g = newGame({ scenarioKey: 'enterprise' });
  setPlan(g, { brand_search: 6000, google_search: 10000 });
  const snap = run(g, 12);
  const bsReported = snap.measured.platform.brand_search.roas;
  const bsTrue = snap.channels.brand_search.incremental / snap.channels.brand_search.conv;
  assert.ok(bsReported > snap.measured.platform.google_search.roas, 'brand search should look better than generic on the dashboard');
  assert.ok(bsTrue < 0.35, 'while truly being mostly non-incremental');
});

test('price elasticity: raising price cuts conversion in elastic industries, not inelastic ones', () => {
  const elastic = newGame({ industryKey: 'travel', scenarioKey: 'scaleup' });
  const elasticHi = newGame({ industryKey: 'travel', scenarioKey: 'scaleup' });
  actions.setPrice(elasticHi, 1.3);
  setPlan(elastic, { google_search: 10000 }); setPlan(elasticHi, { google_search: 10000 });
  run(elastic, 10); run(elasticHi, 10);
  const o = (g) => g.history.slice(-4).reduce((s, h) => s + h.orders, 0);
  assert.ok(o(elasticHi) < o(elastic) * 0.75, 'elastic: +30% price should materially cut volume');

  const inelastic = newGame({ industryKey: 'saas', scenarioKey: 'scaleup' });
  const inelasticHi = newGame({ industryKey: 'saas', scenarioKey: 'scaleup' });
  actions.setPrice(inelasticHi, 1.3);
  setPlan(inelastic, { google_search: 10000 }); setPlan(inelasticHi, { google_search: 10000 });
  run(inelastic, 10); run(inelasticHi, 10);
  assert.ok(o(inelasticHi) > o(inelastic) * 0.75, 'inelastic: volume should hold much better');
});

test('seasonality: Q4 retail peaks in November/December', () => {
  const nov = seasonalityAt('electronics', 46), june = seasonalityAt('electronics', 24);
  assert.ok(nov > june * 1.3);
});

test('break-even ROAS follows margin structure', () => {
  assert.ok(breakEvenRoas('coffee') > 4);          // ~20% margin → 5:1
  assert.ok(breakEvenRoas('saas') < 1.5);          // ~71.5% margin → 1.4:1
});

test('B2B mode: revenue arrives with a pipeline lag', () => {
  const g = newGame({ industryKey: 'saas', scenarioKey: 'scaleup', b2b: true });
  setPlan(g, { linkedin: 10000, google_search: 8000 });
  run(g, 6);
  const early = g.history.slice(-3).reduce((s, h) => s + h.orders, 0);
  run(g, 24);
  const late = g.history.slice(-3).reduce((s, h) => s + h.orders, 0);
  assert.ok(late > early, `deals should close later (early=${early}, late=${late})`);
  assert.ok(g.history[g.history.length - 1].pipeline.open >= 0);
});

test('insolvency ends the game', () => {
  const g = newGame({ scenarioKey: 'startup' });
  setPlan(g, { google_search: 200000, meta: 200000 });
  run(g, 60);
  assert.ok(g.over && g.overReason === 'insolvency');
});

test('lift tests mature and reveal approximate incrementality', () => {
  const g = newGame({ scenarioKey: 'scaleup' });
  setPlan(g, { brand_search: 4000 });
  actions.runLiftTest(g, 'brand_search');
  run(g, 6);
  const t = g.liftTests[0];
  assert.ok(t.done && t.result > 0.05 && t.result < 0.6, `measured ${t.result} should be near true 0.22`);
});

test('decision journal records lever changes with visible KPIs', () => {
  const g = newGame();
  actions.setBudget(g, 'meta', 5000);
  actions.setPrice(g, 1.1);
  assert.equal(g.journal.length, 2);
  assert.ok('cash' in g.journal[0].kpis);
});

test('decision quality score stays within 0..100', () => {
  const g = newGame({ scenarioKey: 'scaleup' });
  setPlan(g, { meta: 8000, youtube: 6000, google_search: 8000 });
  run(g, 30);
  const s = decisionQualityScore(g);
  assert.ok(s >= 0 && s <= 100);
});

test('channel benchmark data is complete', () => {
  for (const [k, ch] of Object.entries(PAID_CHANNELS)) {
    assert.ok(ch.cpc > 0 && ch.ctr > 0 && ch.intent > 0 && ch.incrementality > 0 && ch.incrementality <= 1, k);
    assert.ok(ch.brandWeight >= 0 && ch.brandWeight <= 1, k);
  }
});
