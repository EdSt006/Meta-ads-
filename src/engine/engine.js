// Marketing Flight Simulator — core engine.
//
// The engine computes the TRUTH of a weekly tick (demand, brand, funnel,
// finance), then a separate measurement stage computes what each dashboard
// CLAIMS. The gap between them is a designed, tunable property.
//
// Pure ES module: runs in the browser and in Node (tests).

import { INDUSTRIES, seasonalityAt } from '../data/industries.js';
import { PAID_CHANNELS, ORGANIC_CHANNELS, CRM_FLOWS, TEAM_ROLES, TEAM_LEVELS } from '../data/channels.js';
import { SCENARIOS, DIFFICULTY } from '../data/scenarios.js';
import { EVENTS } from '../data/events.js';
import { makeRng, hashSeed, clamp, saturate } from './rng.js';

// ---------------------------------------------------------------- game setup

export function createGame(config) {
  const {
    name = 'My Company', industryKey = 'fashion', scenarioKey = 'startup',
    difficultyKey = 'operator', b2b = false, seed = null, logo = '✈️', country = 'UK',
  } = config;
  const ind = INDUSTRIES[industryKey];
  const scn = SCENARIOS[scenarioKey];
  const baseSeed = scn.fixedSeed ?? (seed ?? Math.floor(Math.random() * 1e9));

  const game = {
    config: { name, industryKey, scenarioKey, difficultyKey, b2b: b2b && !!ind.b2bCapable, seed: baseSeed, logo, country },
    industryName: ind.name,
    name,
    week: 0,
    startWeekOfYear: scn.startWeekOfYear ?? 2,
    cash: scn.cash,
    over: false,
    overReason: null,
    hidden: {
      awareness: scn.awareness,
      brandEquity: scn.brandEquity,
      trust: scn.trust ?? 0.55,
      adstock: scn.brandEquity * 0.6,
      demandIdx: 1,
      creativeFreshness: 70,
      productQuality: 0.62,
      loyalty: 0.5,
      siteQuality: 0.55,
      seoAuthority: clamp(scn.brandEquity * 0.8, 4, 70),
      followers: scn.followers,
      emailList: scn.emailList,
      customers: scn.customers,
      rating: scn.reviews.rating,
      reviewCount: scn.reviews.count,
      economy: 0.5,
      mediaInflation: 1.0,
      teamMorale: 0.7,
      stakeholderTrust: 60,
      womBoost: 1,
      aiOverviewDrag: 1,
      backlinks: scn.brandEquity,
    },
    levers: {
      budgets: Object.fromEntries([...Object.keys(PAID_CHANNELS), ...Object.keys(ORGANIC_CHANNELS)].map(k => [k, 0])),
      price: 1.0,
      flows: Object.fromEntries(Object.keys(CRM_FLOWS).map(k => [k, false])),
      campaignEmailsPerWeek: 1,
    },
    team: (scn.team || []).map(([role, level]) => makeMember(role, level, 99)),
    competitors: null,          // seeded on first tick
    pipeline: [],               // B2B lead cohorts
    b2bCustomers: b2b ? Math.round(scn.customers / 50) : 0,
    activeEvents: [],
    firedOnce: {},
    liftTests: [],
    pendingRefresh: false,
    pendingSiteInvest: 0,
    lastBudgetTotal: 0,
    history: [],
    news: [],
    journal: [],
    score: { weeks: 0, points: 0, liftTests: 0, panics: 0 },
    weeklyFixedCosts: scn.weeklyFixedCosts,
    budgetCap: scn.budgetCap,
    quarterlyProfitTarget: scn.quarterlyProfitTarget ?? null,
    sandbox: !!scn.sandbox,
  };

  if (scn.startWithEvent) startEvent(game, scn.startWithEvent, makeRng(hashSeed(baseSeed + ':init')));
  pushNews(game, 'welcome', `${logo} ${name} is live`,
    `You are now running marketing for ${name}, a ${game.config.b2b ? 'B2B' : 'B2C'} ${ind.name} business. ` +
    `Break-even ROAS in this category is ${(1 / ind.grossMargin).toFixed(1)}:1. Good luck, pilot.`);
  return game;
}

let memberSeq = 0;
function makeMember(role, level, weeksIn = 0) {
  // ids must stay unique across save/load, so don't use a bare counter
  const id = `m${Date.now().toString(36)}${(memberSeq++).toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  return { id, role, level, weeksIn, morale: 0.75 };
}

// ---------------------------------------------------------------- player API
// Every lever change is journaled with what the player could see at the time.

function journal(game, text) {
  game.journal.push({ week: game.week, text, kpis: visibleKpis(game) });
}

function visibleKpis(game) {
  const h = game.history[game.history.length - 1];
  if (!h) return { revenue: 0, roas: 0, cash: Math.round(game.cash) };
  return { revenue: Math.round(h.revenue), roas: +(h.measured.blendedPlatformRoas).toFixed(2), cash: Math.round(game.cash) };
}

export const actions = {
  setBudget(game, channel, amount) {
    const prev = game.levers.budgets[channel] ?? 0;
    game.levers.budgets[channel] = Math.max(0, Math.round(amount));
    if (Math.abs(amount - prev) >= 500) journal(game, `Set ${channelName(channel)} budget to $${Math.round(amount).toLocaleString()}/wk (was $${prev.toLocaleString()})`);
  },
  setPrice(game, idx) {
    game.levers.price = clamp(idx, 0.7, 1.4);
    journal(game, `Set price index to ${game.levers.price.toFixed(2)} vs market`);
  },
  toggleFlow(game, key) {
    const on = !game.levers.flows[key];
    game.levers.flows[key] = on;
    if (on) game.cash -= CRM_FLOWS[key].setupCost;
    journal(game, `${on ? 'Enabled' : 'Disabled'} CRM flow: ${CRM_FLOWS[key].name}`);
  },
  hire(game, role, level) {
    game.team.push(makeMember(role, level));
    journal(game, `Hired ${TEAM_LEVELS[level].name} ${TEAM_ROLES[role].name} ($${TEAM_LEVELS[level].weeklyCost.toLocaleString()}/wk)`);
  },
  fire(game, id) {
    const i = game.team.findIndex(m => m.id === id);
    if (i < 0) return;
    const m = game.team[i];
    game.team.splice(i, 1);
    game.hidden.teamMorale = clamp(game.hidden.teamMorale - 0.08, 0, 1);
    journal(game, `Let go ${TEAM_LEVELS[m.level].name} ${TEAM_ROLES[m.role].name}. Team morale took a hit.`);
  },
  refreshCreative(game) {
    game.pendingRefresh = true;
    game.cash -= 6000;
    journal(game, 'Commissioned fresh creative ($6,000)');
  },
  investWebsite(game, amount) {
    game.pendingSiteInvest += amount;
    game.cash -= amount;
    journal(game, `Invested $${amount.toLocaleString()} in website / CRO`);
  },
  runLiftTest(game, channel) {
    game.cash -= 15000;
    game.liftTests.push({ channel, startWeek: game.week, done: false });
    game.score.liftTests++;
    journal(game, `Started geo-holdout lift test on ${channelName(channel)} ($15,000, results in 4 weeks)`);
  },
};

export function channelName(key) {
  return PAID_CHANNELS[key]?.name ?? ORGANIC_CHANNELS[key]?.name ?? key;
}

// ---------------------------------------------------------------- team layer

function capability(game, role) {
  let best = 0, extra = 0;
  for (const m of game.team) {
    if (m.role !== role) continue;
    const lv = TEAM_LEVELS[m.level];
    const ramp = clamp(m.weeksIn / lv.rampWeeks, 0.25, 1);
    const cap = lv.capability * ramp * (0.6 + 0.5 * m.morale);
    if (cap > best) { extra += best; best = cap; } else extra += cap;
  }
  return clamp(best + extra * 0.25, 0, 1.1);
}

function execMult(game, role) { return 0.55 + 0.5 * capability(game, role); }

function teamStep(game, rng, totalPaidSpend) {
  const marketers = game.team.filter(m => ['performance', 'brand'].includes(m.role)).length;
  const capacity = Math.max(1, marketers) * 30000 + 15000;
  const overload = totalPaidSpend / capacity;
  let morale = game.hidden.teamMorale;
  morale += overload > 1.15 ? -0.02 * Math.min(overload, 2.5) : 0.012;
  morale = clamp(morale, 0.1, 1);
  game.hidden.teamMorale = morale;
  for (const m of game.team) { m.weeksIn++; m.morale = clamp(m.morale * 0.8 + morale * 0.2 + rng.normal(0, 0.01), 0.1, 1); }
  // Attrition: overworked or demoralised people leave, setting channels back.
  if (game.team.length && morale < 0.38 && rng.chance(0.12)) {
    const m = rng.pick(game.team);
    actions.fire(game, m.id);
    pushNews(game, 'team', 'Key team member resigns',
      `Your ${TEAM_ROLES[m.role].name} handed in their notice, citing workload. Execution quality on their channels will suffer until you re-hire.`);
  }
  return { overloadPenalty: overload > 1.15 ? clamp(1 - (overload - 1.15) * 0.25, 0.6, 1) : 1 };
}

// ---------------------------------------------------------------- events

function startEvent(game, key, rng) {
  const def = EVENTS[key];
  const ev = { key, weeksLeft: def.duration, startedWeek: game.week, severity: rng.range(0.7, 1.3) };
  game.activeEvents.push(ev);
  game.firedOnce[key] = true;
  if (key === 'pr_crisis') {
    game.hidden.trust = clamp(game.hidden.trust - 0.28 * ev.severity, 0.05, 1);
    game.hidden.rating = clamp(game.hidden.rating - 0.8 * ev.severity, 1.5, 5);
  }
  if (key === 'competitor_launch' && game.competitors) {
    game.competitors.push({ name: 'NewWave ' + Math.floor(rng.range(10, 99)), spendMult: 1.3, share: 0.02, aggression: 0.8 });
  }
  if (key === 'celebrity_endorsement') {
    game.hidden.awareness = clamp(game.hidden.awareness + 0.03 * ev.severity, 0, 1);
    game.hidden.womBoost = 1.6;
  }
  pushNews(game, 'event', def.headline(game), def.body);
}

function eventsStep(game, rng, diff) {
  // decay / expire
  game.activeEvents = game.activeEvents.filter(ev => {
    ev.weeksLeft--;
    if (ev.weeksLeft <= 0 && EVENTS[ev.key].duration < 9000) {
      pushNews(game, 'event', `${EVENTS[ev.key].name} subsides`, 'Conditions are returning to baseline.');
      return false;
    }
    return ev.weeksLeft > 0 || EVENTS[ev.key].duration >= 9000;
  });
  // draw new events (~1 per 10 weeks at operator difficulty)
  const totalWeight = Object.values(EVENTS).reduce((s, e) => s + e.weight, 0);
  if (rng.chance(0.11 * diff.eventRate)) {
    let r = rng.next() * totalWeight;
    for (const [key, def] of Object.entries(EVENTS)) {
      r -= def.weight;
      if (r <= 0) {
        const active = game.activeEvents.some(e => e.key === key);
        const blocked = (def.once && game.firedOnce[key]) || game.week < def.minWeek || active;
        if (!blocked) startEvent(game, key, rng);
        break;
      }
    }
  }
  return {
    recession: game.activeEvents.some(e => e.key === 'recession'),
    coreUpdate: game.activeEvents.find(e => e.key === 'core_update'),
    cpmSpike: game.activeEvents.some(e => e.key === 'cpm_spike'),
    crisis: game.activeEvents.find(e => e.key === 'pr_crisis'),
    outage: game.activeEvents.some(e => e.key === 'platform_outage'),
    privacy: game.activeEvents.some(e => e.key === 'privacy_change'),
    celebrity: game.activeEvents.some(e => e.key === 'celebrity_endorsement'),
    heatwave: game.activeEvents.find(e => e.key === 'heatwave'),
    shortage: game.activeEvents.some(e => e.key === 'supply_shortage'),
  };
}

// ---------------------------------------------------------------- main tick

export function tick(game) {
  if (game.over) return null;
  const ind = INDUSTRIES[game.config.industryKey];
  const diff = DIFFICULTY[game.config.difficultyKey];
  const rng = makeRng(hashSeed(game.config.seed + ':' + game.week));
  const H = game.hidden;
  const cal = game.startWeekOfYear + game.week;

  // -- 1. external world -----------------------------------------------------
  const ev = eventsStep(game, rng, diff);
  const seas = seasonalityAt(game.config.industryKey, cal)
    * (ev.heatwave ? (SEASONALITY_WEATHER_SENSITIVE.has(game.config.industryKey) ? rng.range(0.75, 1.35) : 1) : 1);

  // economy drifts toward 0.5 (or 0.32 in recession)
  const econTarget = ev.recession ? 0.32 : 0.5;
  H.economy += (econTarget - H.economy) * 0.12 + rng.normal(0, 0.006 * diff.noise);
  H.economy = clamp(H.economy, 0.2, 0.7);
  const elastAbs = Math.abs(ind.elasticity);
  const econDemand = clamp(1 + (H.economy - 0.5) * (0.4 + elastAbs * 0.55), 0.5, 1.3);

  // media inflation: secular drift + auction shocks
  H.mediaInflation = clamp(H.mediaInflation * 1.0006 * (ev.cpmSpike ? 1.02 : 0.998), 0.9, 1.9);

  const categoryRevenue = ind.categoryRevenue * seas * econDemand;
  const categoryTransactions = categoryRevenue / ind.aov;

  // -- competitors -----------------------------------------------------------
  if (!game.competitors) {
    game.competitors = [
      { name: 'Category Leader', spendMult: 1.0, share: 0.26, aggression: rng.range(0.3, 0.6) },
      { name: 'Challenger Co', spendMult: 1.0, share: 0.12, aggression: rng.range(0.5, 0.9) },
      { name: 'Discount Rival', spendMult: 1.0, share: 0.07, aggression: rng.range(0.4, 0.8) },
    ];
  }
  const lastShare = game.history.length ? game.history[game.history.length - 1].marketShare : 0;
  const prevShare = game.history.length > 4 ? game.history[game.history.length - 5].marketShare : lastShare;
  for (const c of game.competitors) {
    // rivals notice growth and lean into the auction — but only once the
    // player is big enough to register on their radar
    const threat = clamp((lastShare - prevShare) * 40, 0, 0.05) * clamp(lastShare / 0.05, 0, 1);
    c.spendMult = clamp(c.spendMult + threat * c.aggression + rng.normal(0, 0.01), 0.8, 1.6);
  }
  const rivalPressure = game.competitors.reduce((s, c) => s + c.spendMult, 0) / game.competitors.length;
  const auctionPressure = 0.75 + 0.28 * rivalPressure; // ~1.03 at baseline
  const categoryAdSpend = ind.categoryAdSpend * rivalPressure * (game.activeEvents.some(e => e.key === 'competitor_launch') ? 1.15 : 1);

  // -- 2/3. budgets, team, creative -----------------------------------------
  const L = game.levers;
  let requested = 0;
  for (const k of Object.keys(L.budgets)) requested += L.budgets[k];
  let budgetScale = 1;
  if (Number.isFinite(game.budgetCap) && requested > game.budgetCap) {
    budgetScale = game.budgetCap / requested;
    pushNews(game, 'finance', 'CFO enforces the budget cap', `The plan requested $${Math.round(requested).toLocaleString()}/wk against a cap of $${game.budgetCap.toLocaleString()}/wk. Spend was scaled down pro-rata.`);
  }
  // Committed spend is committed: there is no safety net between a media plan
  // and the bank balance. Finance constrains strategy.
  if (!game.sandbox && requested * budgetScale > game.cash * 0.5 && requested > 0 && game.cash > 0) {
    pushNews(game, 'finance', 'CFO flags cash exposure', `This week's media plan is $${Math.round(requested * budgetScale).toLocaleString()} against $${Math.round(game.cash).toLocaleString()} in the bank. One bad month ends the company.`);
  }
  const budget = (k) => (L.budgets[k] || 0) * budgetScale;
  const paidSpend = Object.keys(PAID_CHANNELS).reduce((s, k) => s + budget(k), 0);
  const organicSpend = Object.keys(ORGANIC_CHANNELS).reduce((s, k) => s + budget(k), 0);
  const totalMediaSpend = paidSpend + organicSpend;

  // panic detection (process scoring): huge week-over-week swings
  if (game.lastBudgetTotal > 5000 && Math.abs(totalMediaSpend - game.lastBudgetTotal) / game.lastBudgetTotal > 0.6) game.score.panics++;
  game.lastBudgetTotal = totalMediaSpend;

  const { overloadPenalty } = teamStep(game, rng, paidSpend);
  const creativeCap = capability(game, 'creative');
  const creativeQuality = clamp(0.35 + 0.5 * creativeCap + 0.15 * capability(game, 'brand'), 0.3, 1);
  if (game.pendingRefresh) { H.creativeFreshness = 50 + 50 * creativeQuality; game.pendingRefresh = false; }
  else H.creativeFreshness = clamp(H.creativeFreshness - (1.2 + 7 * Math.min(1.5, paidSpend / 80000)), 5, 100);
  const creativeEff = (0.6 + 0.4 * H.creativeFreshness / 100) * (0.75 + 0.35 * creativeQuality) * overloadPenalty;

  if (game.pendingSiteInvest > 0) {
    H.siteQuality = clamp(H.siteQuality + game.pendingSiteInvest / 120000 * (1 - H.siteQuality), 0.2, 0.96);
    game.pendingSiteInvest = 0;
  }
  H.siteQuality = clamp(H.siteQuality - 0.0015, 0.2, 0.96); // slow rot without upkeep

  // -- shared conversion multipliers (truth) --------------------------------
  const reviewPresence = 0.32 + 0.68 * (1 - Math.exp(-H.reviewCount / (ind.highTicket ? 14 : 8)));
  const dist = Math.abs(H.rating - 4.45);
  const ratingFactor = H.rating >= 4.2 && H.rating <= 4.7 ? 1.08
    : H.rating > 4.7 ? 1.0
    : clamp(1.05 - (4.2 - H.rating) * 0.38, 0.35, 1.05);
  const reviewMult = clamp(1 + (reviewPresence * ratingFactor - 1) * ind.reviewSensitivity, 0.25, 1.35);

  const effElast = ind.elasticity * (1 - 0.45 * H.brandEquity / 100) * (ev.recession ? 1.35 : 1);
  const priceMult = Math.pow(L.price, effElast);
  const marginEff = clamp(1 - (1 - ind.grossMargin) / L.price, 0.02, 0.95);

  const cvrShared = (0.55 + 0.75 * H.siteQuality)
    * reviewMult * priceMult
    * (0.6 + 0.8 * H.trust)
    * (1 + 0.25 * H.brandEquity / 100)
    * (0.9 + 0.2 * H.economy)
    * clamp(0.85 + 0.3 * (creativeEff - 0.85), 0.75, 1.15);

  // -- 5. paid channels ------------------------------------------------------
  const perf = execMult(game, 'performance');
  const searchInterest = clamp(H.awareness * H.demandIdx, 0, 1.5);
  const channels = {};
  let sessionsPaid = 0, brandReachFrac = 0, brandSpend = 0, weightedIncr = 0;

  for (const [key, ch] of Object.entries(PAID_CHANNELS)) {
    let spend = budget(key);
    if (spend <= 0) { continue; }
    if (ev.outage && (key === 'meta' || key === 'tiktok') ) spend *= 0.25;
    const aff = ind.affinity?.[key] ?? 1;
    const b2bPenalty = ch.b2bOnly && !game.config.b2b ? 0.35 : 1;
    const cpc = ch.cpc * H.mediaInflation
      * (['google_search', 'brand_search', 'microsoft_ads', 'shopping_pmax'].includes(key) ? auctionPressure : (0.9 + 0.2 * rivalPressure))
      / clamp(creativeEff, 0.5, 1.3) / clamp(perf, 0.6, 1.1)
      / (1 + 0.0018 * H.brandEquity)
      * rng.noise(0.05 * diff.noise);
    const rawClicks = spend / cpc;
    let pool = categoryTransactions * ch.poolFactor * Math.sqrt(aff) * 30; // ~30 sessions per transaction in category
    if (ch.cappedByAwareness) pool = categoryTransactions * 0.9 * clamp(searchInterest, 0.002, 1.5) * 6;
    if (ch.dataHungry) pool *= clamp(0.4 + game.week / 40, 0.4, 1); // PMax needs data liquidity
    const clicks = saturate(rawClicks, Math.max(pool, 50)) * rng.noise(0.06 * diff.noise);
    const cvr = clamp(ind.baseCVR * ch.intent * b2bPenalty * Math.pow(aff, 0.35) * cvrShared * (ch.adAverse ? 0.85 : 1), 0.0001, 0.65);
    const conv = clicks * cvr;
    const impressions = clicks / ch.ctr;
    const audience = categoryTransactions * 45;
    brandReachFrac += clamp(impressions * ch.reachPerImpression / audience, 0, 0.25) * ch.brandWeight;
    brandSpend += spend * ch.brandWeight;
    weightedIncr += conv * ch.incrementality;
    sessionsPaid += clicks;
    channels[key] = { spend, cpc, clicks, impressions, conv, incremental: conv * ch.incrementality, cvr };
  }

  // -- organic stocks --------------------------------------------------------
  const contentCap = execMult(game, 'content');
  // SEO authority: content + backlinks compound slowly; PR builds backlinks that insulate against core updates
  const seoBudgetW = budget('seo');
  H.backlinks = clamp(H.backlinks + budget('pr') / 8000 + seoBudgetW / 20000, 0, 400);
  const authorityGain = (Math.log1p(seoBudgetW / 1000) * 0.55) * contentCap * (0.7 + 0.3 * H.siteQuality);
  H.seoAuthority = clamp(H.seoAuthority * 0.996 + authorityGain, 0, 100);
  let algoMult = 1;
  if (ev.coreUpdate) {
    const resilience = clamp(0.35 + H.siteQuality * 0.4 + H.backlinks / 500, 0.3, 0.95);
    const phase = clamp((EVENTS.core_update.duration - ev.coreUpdate.weeksLeft) / EVENTS.core_update.duration, 0, 1);
    const drop = (1 - resilience) * ev.coreUpdate.severity * (ind.ymyl ? 1.35 : 1);
    algoMult = clamp(1 - drop * (1 - phase * 0.8), 0.25, 1); // partial recovery over the update window
  }
  H.aiOverviewDrag = clamp(H.aiOverviewDrag - 0.0007, 0.72, 1); // AI Overviews slowly erode informational CTR
  const organicPool = categoryTransactions * 0.35 * 30;
  const seoSessions = organicPool * Math.pow(H.seoAuthority / 100, 2.2) * clamp(0.35 + searchInterest, 0.35, 1.4) * algoMult * H.aiOverviewDrag * rng.noise(0.05 * diff.noise);

  // organic social: followers stock, decaying organic reach
  const contentSpend = budget('content_social');
  H.followers = Math.max(0, H.followers * 0.998 + contentSpend / 2 * contentCap + H.awareness * 900);
  const socialSessions = H.followers * 0.022 * contentCap * rng.noise(0.08 * diff.noise);

  // direct / brand demand: mental availability harvesting
  const directSessions = categoryTransactions * 0.9 * H.awareness * H.demandIdx * rng.noise(0.04 * diff.noise);

  // influencers & PR: awareness, trust, WOM
  const inflSpend = budget('influencers');
  const prSpendW = budget('pr');
  const inflReach = saturate(inflSpend / 4000, 12) / 100;    // diminishing tiers: nano → celebrity
  const prReach = saturate(prSpendW / 6000, 10) / 120;
  H.womBoost = clamp((H.womBoost - 1) * 0.85 + 1 + inflReach * 1.2, 1, 2.2);
  if (ev.celebrity) H.womBoost = Math.max(H.womBoost, 1.5);

  // -- 4. brand perception ---------------------------------------------------
  const reachFrac = clamp(brandReachFrac + inflReach + prReach + socialSessions / (categoryTransactions * 45), 0, 0.35);
  H.adstock = H.adstock * 0.87 + reachFrac * 260 * clamp(creativeQuality + 0.25, 0.5, 1.2);
  const adstockNorm = H.adstock / (H.adstock + 60);
  H.awareness = clamp(H.awareness + (1 - H.awareness) * reachFrac * 0.12 * (0.6 + 0.6 * creativeQuality) - H.awareness * 0.004, 0.001, 0.95);

  const som = lastShare;
  const playerVoice = totalMediaSpend + prSpendW * 1.5 + inflSpend * 0.6;
  const sov = playerVoice / Math.max(1, playerVoice + categoryAdSpend);
  const esovPts = (sov - som) * 100;
  let esovCoef = som > 0.2 ? 1.4 : som > 0.05 ? 0.7 : 0.4;
  if (som < 0.01) esovCoef *= 1.2; // new launches convert ESOV faster
  const weeklyShareDrift = (esovPts / 10) * esovCoef / 100 / 52; // share points (fraction) per week
  H.demandIdx = clamp(H.demandIdx * (1 + clamp(weeklyShareDrift / Math.max(0.004, som || 0.004), -0.02, 0.02)), 0.25, 12);

  const trustTarget = ev.crisis ? 0.34 : clamp(0.4 + 0.35 * H.productQuality + (H.rating - 4) * 0.06 + prReach * 2, 0.2, 0.9);
  const trustRate = ev.crisis ? 0.01 + prSpendW / 400000 : 0.018 + prSpendW / 500000;
  H.trust = clamp(H.trust + (trustTarget - H.trust) * trustRate * (ev.crisis ? 1 : 3), 0.05, 0.95);

  const equityTarget = 100 * (0.4 * Math.pow(H.awareness, 0.7) + 0.25 * H.trust + 0.15 * clamp(som * 5, 0, 1) + 0.2 * adstockNorm);
  H.brandEquity = clamp(H.brandEquity + (equityTarget - H.brandEquity) * 0.035, 0, 100);

  // -- 6/7. funnel → orders --------------------------------------------------
  const seoConvBase = seoSessions * clamp(ind.baseCVR * 1.6 * cvrShared, 0, 0.6);
  const directConvBase = directSessions * clamp(ind.baseCVR * 3.0 * cvrShared, 0, 0.6);
  const socialConv = socialSessions * clamp(ind.baseCVR * 0.7 * cvrShared, 0, 0.6);

  // Non-incremental paid conversions cannibalise organic/direct (brand search especially)
  const totalPaidTouched = Object.values(channels).reduce((s, c) => s + c.conv, 0);
  const cannibal = totalPaidTouched - weightedIncr;
  const organicPoolConv = seoConvBase + directConvBase;
  const cannibalApplied = Math.min(cannibal, organicPoolConv * 0.6);
  const scaleOrganic = organicPoolConv > 0 ? (organicPoolConv - cannibalApplied) / organicPoolConv : 1;
  const seoConv = seoConvBase * scaleOrganic;
  const directConv = directConvBase * scaleOrganic;

  // referral / WOM
  const refWeekly = 0.0235 / 13;
  const referralOn = L.flows.referral;
  const refOrders = H.customers * refWeekly * H.womBoost * (0.5 + H.trust) * (referralOn ? 1.29 : 1) * clamp(H.rating / 4.4, 0.4, 1.2);

  // CRM flows
  const crm = crmStep(game, ind, seas, cvrShared, rng, diff);

  // repeat purchases from the customer base
  const crmCap = execMult(game, 'crm');
  const repeatBoost = (L.flows.post_purchase ? 1.06 : 1) * (L.flows.winback ? 1.04 : 1) * (0.8 + 0.3 * crmCap);
  H.loyalty = clamp(H.loyalty * 0.97 + 0.03 * (0.4 * H.productQuality + 0.3 * H.trust + 0.3 * (L.flows.post_purchase ? 0.8 : 0.4)), 0.1, 1);
  const repeatOrders = game.config.b2b ? 0
    : H.customers * (1 / ind.cycleWeeks) * (0.55 + 0.6 * H.loyalty) * repeatBoost * clamp(seas, 0.7, 1.4) * 0.55;

  let acquisitionOrders = weightedIncr + cannibalApplied /* shifted, still real orders */ + seoConv + directConv + socialConv + refOrders + crm.orders;
  let orders, revenue, newCustomers, pipelineReport = null;

  if (game.config.b2b) {
    // conversions are leads; revenue comes from a lagged pipeline + renewals
    const leadQ = Object.entries(channels).reduce((s, [k, c]) => s + c.conv * (PAID_CHANNELS[k].leadQuality ?? 0.4), 0)
      + (seoConv + directConv) * 0.75 + socialConv * 0.35 + refOrders * 0.9 + crm.orders * 0.6;
    const leads = acquisitionOrders;
    game.pipeline.push({ week: game.week, leads, quality: leads > 0 ? leadQ / leads : 0.5 });
    let closed = 0;
    const align = 0.7 + 0.5 * capability(game, 'analytics');
    for (const cohort of game.pipeline) {
      const age = game.week - cohort.week;
      const lag = 16 * diff.lagMult;
      if (age < 6 || cohort.leads <= 0) continue;
      const p = Math.exp(-Math.pow(age - lag, 2) / (2 * 36)) * 0.032; // closes spread around ~lag weeks
      const wins = cohort.leads * p * 0.16 * 6 * cohort.quality * align * (1 + 0.3 * H.brandEquity / 100);
      cohort.leads -= wins / Math.max(0.01, 0.16 * 6 * cohort.quality * align);
      closed += wins;
    }
    game.pipeline = game.pipeline.filter(c => game.week - c.week < 40 && c.leads > 0.01);
    game.b2bCustomers += closed;
    const churn = game.b2bCustomers * (1 - 0.955) / 4.33; // ~95.5% monthly logo retention
    game.b2bCustomers = Math.max(0, game.b2bCustomers - churn);
    const nrr = 1 + 0.1 * H.brandEquity / 100;
    revenue = closed * ind.b2bAov * 0.35 /* upfront */ + game.b2bCustomers * (ind.b2bAov / 52) * nrr * L.price;
    orders = closed;
    newCustomers = closed;
    pipelineReport = { leads: Math.round(leads), open: Math.round(game.pipeline.reduce((s, c) => s + c.leads, 0)), closed: +closed.toFixed(1), customers: Math.round(game.b2bCustomers) };
  } else {
    orders = acquisitionOrders + repeatOrders;
    if (ev.shortage) {
      const cap = orders * 0.68;
      H.trust = clamp(H.trust - 0.01, 0.05, 0.95);
      orders = cap;
      acquisitionOrders *= 0.68;
    }
    newCustomers = acquisitionOrders * (ind.cycleWeeks < 4 ? 0.55 : 0.85); // fast-cycle categories see repeat buys inside acquisition too
    revenue = orders * ind.aov * L.price * (refOrders > 0 ? 1 + (refOrders / Math.max(orders, 1)) * 0.25 : 1); // referred customers spend 25% more
    const churnMult = ind.frontLoadedChurn ? 1.5 : 1;
    H.customers = Math.max(0, H.customers + newCustomers - H.customers * (1 / ind.lifetimeWeeks) * churnMult);
  }

  // reviews accrue from orders; rating drifts toward product quality
  const reviewRate = (L.flows.post_purchase ? 0.035 : 0.02);
  H.reviewCount += orders * reviewRate;
  const ratingTarget = ev.crisis ? 3.0 : clamp(3.05 + 2.05 * H.productQuality, 2.5, 4.9);
  H.rating = clamp(H.rating + (ratingTarget - H.rating) * clamp(orders * reviewRate / Math.max(H.reviewCount, 1) * 6, 0.005, 0.2), 1.5, 5);

  // -- 9. finance ------------------------------------------------------------
  const teamCost = game.team.reduce((s, m) => s + TEAM_LEVELS[m.level].weeklyCost, 0);
  const techCost = 600 + totalMediaSpend * 0.01 + Object.entries(L.flows).filter(([, on]) => on).reduce((s, [k]) => s + CRM_FLOWS[k].weeklyCost, 0);
  const grossProfit = revenue * marginEff;
  const opsCost = revenue * ind.opsRate; // fulfilment, returns, support, G&A — scales with volume
  const totalCosts = totalMediaSpend + teamCost + game.weeklyFixedCosts + techCost + opsCost;
  const profit = grossProfit - totalCosts;
  if (!game.sandbox) game.cash += profit;
  if (game.cash < 0 && !game.sandbox) { game.over = true; game.overReason = 'insolvency'; pushNews(game, 'finance', 'Out of cash', 'The company is insolvent. The board has ended the experiment.'); }

  const marketShare = clamp(revenue / Math.max(1, categoryRevenue), 0, 0.9);

  // enterprise stakeholder loop: quarterly target reviews
  if (game.quarterlyProfitTarget != null && game.week > 0 && game.week % 13 === 0) {
    const qProfit = game.history.slice(-12).reduce((s, h) => s + h.profit, 0) + profit;
    if (qProfit >= game.quarterlyProfitTarget) {
      H.stakeholderTrust = clamp(H.stakeholderTrust + 8, 0, 100);
      game.budgetCap = Math.round(game.budgetCap * 1.08);
      pushNews(game, 'board', 'Board review: target met', `Quarterly profit of $${Math.round(qProfit).toLocaleString()} beat target. The CFO raises your budget cap to $${game.budgetCap.toLocaleString()}/wk.`);
    } else {
      H.stakeholderTrust = clamp(H.stakeholderTrust - 12, 0, 100);
      game.budgetCap = Math.round(game.budgetCap * 0.85);
      pushNews(game, 'board', 'Board review: target missed', `Quarterly profit of $${Math.round(qProfit).toLocaleString()} missed the $${game.quarterlyProfitTarget.toLocaleString()} target. Budget cap cut to $${game.budgetCap.toLocaleString()}/wk.`);
    }
  }

  // -- lift tests maturing ---------------------------------------------------
  for (const t of game.liftTests) {
    if (!t.done && game.week - t.startWeek >= 4) {
      t.done = true;
      const ch = PAID_CHANNELS[t.channel];
      const measured = clamp((ch?.incrementality ?? 0.5) * rng.noise(0.12 * diff.noise), 0.02, 1);
      t.result = measured;
      pushNews(game, 'test', `Lift test result: ${channelName(t.channel)}`,
        `The geo-holdout estimates ~${Math.round(measured * 100)}% of platform-tracked conversions on ${channelName(t.channel)} are truly incremental. The rest would have happened anyway.`);
      journal(game, `Lift test read-out: ${channelName(t.channel)} ≈ ${Math.round(measured * 100)}% incremental`);
    }
  }

  // -- 10. measurement layer -------------------------------------------------
  const measured = measurementStep(game, rng, diff, ev, channels, {
    orders, revenue, seoSessions, socialSessions, directSessions, sessionsPaid,
    seoConv, directConv, socialConv, refOrders, crmOrders: crm.orders, repeatOrders,
  }, ind);

  // -- score (process quality, not just outcomes) ---------------------------
  scoreStep(game, { esovPts, brandSpend, totalMediaSpend, freshness: H.creativeFreshness, profit });

  // -- snapshot --------------------------------------------------------------
  const brandShareOfSpend = totalMediaSpend > 0 ? (brandSpend + organicSpend * 0.7) / totalMediaSpend : 0;
  const snap = {
    week: game.week, calWeek: cal % 52,
    revenue, profit, orders, cash: game.cash,
    sessions: sessionsPaid + seoSessions + socialSessions + directSessions,
    marketShare, sov, esovPts,
    awareness: H.awareness, brandEquity: H.brandEquity, trust: H.trust,
    creativeFreshness: H.creativeFreshness, demandIdx: H.demandIdx,
    customers: game.config.b2b ? game.b2bCustomers : H.customers,
    emailList: H.emailList, rating: H.rating, reviewCount: Math.round(H.reviewCount),
    seasonality: seas, economy: H.economy, mediaInflation: H.mediaInflation,
    totalMediaSpend, brandShareOfSpend, morale: H.teamMorale, seoAuthority: H.seoAuthority,
    channels, pipeline: pipelineReport, crmRevenue: crm.revenue,
    marginEff, costs: { media: totalMediaSpend, team: teamCost, fixed: game.weeklyFixedCosts, tech: techCost, ops: opsCost, cogs: revenue - grossProfit },
    measured,
  };
  game.history.push(snap);
  if (game.history.length > 400) game.history.shift();
  coachStep(game, snap, ev);
  game.week++;
  return snap;
}

const SEASONALITY_WEATHER_SENSITIVE = new Set(['food_delivery', 'coffee', 'travel', 'hotels', 'fashion']);

// ---------------------------------------------------------------- CRM

function crmStep(game, ind, seas, cvrShared, rng, diff) {
  const H = game.hidden, L = game.levers;
  const lastSnap = game.history[game.history.length - 1];
  const weeklySessions = lastSnap ? lastSnap.sessions : 2000;
  const weeklyOrders = lastSnap ? lastSnap.orders : 20;
  // list growth: buyer opt-ins + site capture; unsubscribe pressure from volume
  const sends = H.emailList * (L.campaignEmailsPerWeek + (L.flows.sms ? 0.5 : 0));
  const unsubRate = 0.0046 * (1 + Math.max(0, L.campaignEmailsPerWeek - 2) * 0.5);
  H.emailList = Math.max(200, H.emailList + weeklyOrders * 0.45 + weeklySessions * 0.012 - H.emailList * unsubRate * L.campaignEmailsPerWeek * 0.5);

  const aovScale = Math.pow(ind.aov / 150, 0.55);
  const crmEff = (0.7 + 0.5 * (0.55 + 0.5 * capability(game, 'crm'))) * clamp(cvrShared, 0.3, 1.3);
  let revenue = 0;
  const add = (recipients, rpr) => { revenue += recipients * rpr * aovScale * crmEff; };
  if (L.flows.welcome) add(weeklyOrders * 0.45 + weeklySessions * 0.012, CRM_FLOWS.welcome.rpr);
  if (L.flows.cart_abandon) add(weeklySessions * 0.06, CRM_FLOWS.cart_abandon.rpr);
  if (L.flows.browse_abandon) add(weeklySessions * 0.11, CRM_FLOWS.browse_abandon.rpr);
  if (L.flows.post_purchase) add(weeklyOrders, CRM_FLOWS.post_purchase.rpr);
  if (L.flows.winback) add(H.emailList * 0.03, CRM_FLOWS.winback.rpr);
  if (L.flows.sms) add(H.emailList * 0.5, CRM_FLOWS.sms.rpr);
  // broadcast campaigns: modest RPR with fatigue beyond 2/wk
  const campaignRpr = 0.11 * aovScale * (L.campaignEmailsPerWeek > 2 ? 0.7 : 1);
  revenue += sends * campaignRpr * crmEff * clamp(seas, 0.8, 1.3);
  revenue *= rng.noise(0.07 * diff.noise);
  return { revenue, orders: revenue / Math.max(1, ind.aov) };
}

// ---------------------------------------------------------------- measurement
// The dashboards are unreliable narrators — computed here, on purpose.

function measurementStep(game, rng, diff, ev, channels, truth, ind) {
  const privacyMult = ev.privacy ? 0.76 : 1;
  const platform = {};
  let platformConvTotal = 0, platformSpend = 0;
  for (const [key, c] of Object.entries(channels)) {
    const reportedConv = c.conv * diff.overclaim * privacyMult * rng.noise(0.09 * diff.noise);
    const reportedRevenue = reportedConv * ind.aov * game.levers.price;
    platform[key] = {
      spend: c.spend, impressions: Math.round(c.impressions), clicks: Math.round(c.clicks),
      ctr: c.impressions > 0 ? c.clicks / c.impressions : 0,
      cpc: c.cpc, conversions: reportedConv, revenue: reportedRevenue,
      roas: c.spend > 0 ? reportedRevenue / c.spend : 0,
      cpa: reportedConv > 0 ? c.spend / reportedConv : 0,
    };
    platformConvTotal += reportedConv; platformSpend += c.spend;
  }
  // Web analytics: undercounts, last-click biased
  const gaOrders = truth.orders * 0.88 * rng.noise(0.03 * diff.noise);
  const bias = { paid_search: 1.35, brand_search: 1.5, email: 1.25, direct: 1.0, seo: 1.1, paid_social: 0.55, display_video: 0.3, social: 0.5, referral: 0.8 };
  const touch = {
    paid_search: (channels.google_search?.conv ?? 0) + (channels.microsoft_ads?.conv ?? 0) + (channels.shopping_pmax?.conv ?? 0),
    brand_search: channels.brand_search?.conv ?? 0,
    paid_social: ['meta', 'tiktok', 'linkedin', 'pinterest', 'snapchat', 'reddit'].reduce((s, k) => s + (channels[k]?.conv ?? 0), 0),
    display_video: (channels.display?.conv ?? 0) + (channels.youtube?.conv ?? 0),
    seo: truth.seoConv, direct: truth.directConv + truth.repeatOrders, social: truth.socialConv,
    email: truth.crmOrders, referral: truth.refOrders,
  };
  let wsum = 0;
  const weights = {};
  for (const [k, v] of Object.entries(touch)) { weights[k] = v * (bias[k] ?? 1); wsum += weights[k]; }
  const gaAttribution = {};
  for (const k of Object.keys(touch)) gaAttribution[k] = wsum > 0 ? gaOrders * weights[k] / wsum : 0;

  // Brand tracker: lagged, noisy, monthly survey of awareness
  const lagWeeks = Math.round(4 * diff.lagMult);
  const lagged = game.history[game.history.length - lagWeeks];
  const trackerAwareness = lagged ? clamp(lagged.awareness * rng.noise(0.1 * diff.noise) + rng.normal(0, 0.008 * diff.noise), 0, 1) : null;

  return {
    platform,
    platformConvTotal, platformSpend,
    blendedPlatformRoas: platformSpend > 0 ? Object.values(platform).reduce((s, p) => s + p.revenue, 0) / platformSpend : 0,
    gaOrders, gaRevenue: gaOrders * ind.aov * game.levers.price, gaAttribution,
    trackerAwareness,
    trueRoas: platformSpend > 0 ? (Object.values(channels).reduce((s, c) => s + c.incremental, 0) * ind.aov * game.levers.price) / platformSpend : 0, // hidden; used for scoring & coach, never shown raw
  };
}

// ---------------------------------------------------------------- scoring

function scoreStep(game, { esovPts, brandSpend, totalMediaSpend, freshness, profit }) {
  const s = game.score;
  s.weeks++;
  if (esovPts > 0) s.points += 1;
  const brandShare = totalMediaSpend > 0 ? brandSpend / totalMediaSpend : 0;
  if (brandShare >= 0.35 && brandShare <= 0.7) s.points += 1;
  if (freshness > 35) s.points += 1;
  if (game.cash > Math.abs(Math.min(profit, 0)) * 10) s.points += 1;
}

export function decisionQualityScore(game) {
  const s = game.score;
  if (s.weeks === 0) return 0;
  const process = (s.points / (s.weeks * 4)) * 70;
  const tests = Math.min(s.liftTests, 3) * 8;
  const panic = Math.min(s.panics * 3, 20);
  return Math.round(clamp(process + tests - panic, 0, 100));
}

// ---------------------------------------------------------------- news & coach

function pushNews(game, kind, headline, body) {
  game.news.unshift({ week: game.week, kind, headline, body });
  if (game.news.length > 120) game.news.pop();
}

function coachStep(game, snap, ev) {
  const tips = [];
  const H = game.hidden;
  if (snap.totalMediaSpend > 1000) {
    if (snap.brandShareOfSpend < 0.3) tips.push('Over 70% of your spend is short-term activation. Activation spikes decay within weeks; without brand investment you will exhaust the demand pool and lose pricing power. The evidence base points to roughly 60:40 brand-to-activation.');
    if (snap.brandShareOfSpend > 0.8) tips.push('Almost all your spend is brand. Brand builds the demand pool, but you still need activation to harvest it — revenue will lag badly without bottom-funnel capture.');
  }
  if (snap.esovPts < -1 && snap.totalMediaSpend > 0) tips.push(`Your share of voice (${(snap.sov * 100).toFixed(1)}%) is below your share of market. Negative ESOV historically predicts share decline. Either accept slow contraction or fund voice.`);
  if (H.creativeFreshness < 35) tips.push('Creative fatigue is severe. The same ads are wearing out; CTRs and CPCs are degrading. Commission fresh creative.');
  const bs = game.levers.budgets.brand_search || 0;
  if (bs > 0 && snap.totalMediaSpend > 0 && bs / snap.totalMediaSpend > 0.25) tips.push('Brand search looks like your best ROAS — but much of it would have converted anyway. Platform dashboards cannot see incrementality. A geo-holdout lift test would tell you the truth.');
  if (snap.rating < 3.8 && !game.levers.flows.post_purchase) tips.push('Your review rating is dragging conversion across every channel. A post-purchase flow would generate more (and better) reviews.');
  if (!game.sandbox && snap.profit < 0 && game.cash / Math.max(1, -snap.profit) < 10) tips.push(`Runway warning: at this burn you have roughly ${Math.floor(game.cash / Math.max(1, -snap.profit))} weeks of cash.`);
  if (ev.recession) tips.push('Recession mechanics are active: discretionary demand is elastic and CACs rise. Essentials and habitual categories hold. Defending share of voice in a downturn is historically cheap — competitors go quiet.');
  game.coachTips = tips.slice(0, 3);
}

export { INDUSTRIES, PAID_CHANNELS, ORGANIC_CHANNELS, CRM_FLOWS, TEAM_ROLES, TEAM_LEVELS, SCENARIOS, DIFFICULTY };
