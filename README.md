# ✈️ Marketing Flight Simulator

*Learn marketing by running one.*

An interactive strategy simulation that teaches how entire marketing ecosystems work — not just individual platforms. You run a complete business: paid media, organic, CRM, pricing, team and finance. Every decision updates a living economy that responds over time — sometimes immediately, often with a delay, and never with perfect visibility.

Built from the [Product Brief: Marketing Flight Simulator v2] and calibrated against the *Marketing Simulation Architecture* benchmark research.

## Quick start

No build step, no dependencies. Serve the folder and open it:

```bash
npm start          # python3 -m http.server 8000
# then open http://localhost:8000
```

Run the engine test suite (Node ≥ 18):

```bash
npm test
```

## The core idea: dashboards are unreliable narrators

The engine computes the **truth** of every weekly tick — demand, brand health, conversions, cash — and then a separate **measurement stage** computes what each dashboard *claims*:

| Lens | Distortion |
|---|---|
| Ads manager | Over-claims conversions (view-through, modelled, non-incremental included). Severity scales with difficulty. |
| Web analytics | Under-counts (~12%), last-click biased: flatters search & email, buries upper-funnel work in "Direct". |
| Brand tracker | Surveys awareness with a ~4-week lag and sampling noise, monthly. |
| Lift tests | The only way to estimate true incrementality — $15k, 4 weeks, ± error. |

Winning players triangulate. Players who optimise to a single dashboard get systematically misled — exactly as in real marketing. (Try pouring budget into Brand Search: the reported ROAS is spectacular, and ~78% of it would have happened anyway.)

## What's simulated

**Brand dynamics** — the Binet & Field long/short split. Every channel has a brand weight vs activation weight; activation harvests the demand pool and decays in weeks, brand spend builds adstock, awareness and equity that pay back over quarters. Drift far from ~60:40 and the coach (and eventually your revenue) will let you know.

**ESOV → market share** — share of voice above share of market drives share growth (~0.5 pts/yr per 10 ESOV points, scaled for leaders vs challengers vs new launches).

**15 industries** — each with benchmark-grounded AOV, gross margin (break-even ROAS = 1/margin), purchase cycle, repeat behaviour, price elasticity (including a Veblen-ish luxury segment) and seasonality curve. Coffee plays nothing like luxury cars.

**B2C and B2B modes** — B2C runs on traffic × conversion × repeat; B2B runs on pipeline: leads mature into deals over ~2 quarters, weighted by per-channel lead quality and sales alignment.

**Channels** — 12 paid channels priced from published CPC/CTR benchmarks with saturating response curves, plus compounding organic stocks (SEO authority, followers, backlinks), influencers, PR, and a CRM suite with benchmark revenue-per-recipient flows and a dual-sided referral program.

**Customer behaviour** — review count & rating multiply conversion (peaking at ~4.2–4.7 stars, not 5.0), mobile/desktop intent gap, word-of-mouth referral loops with better-behaving referred cohorts.

**People** — hires with ramp time, capability by discipline, agencies, morale, overload and attrition. A weak team quietly degrades every channel; creative quality gates your ads.

**Events** — core algorithm updates, recessions (elastic categories suffer; essentials shrug), CPM inflation, PR crises with 12–24 month trust recovery, competitor launches, outages, privacy shifts, supply shortages, weather.

**Competitors** — simulated rivals that lean into the auction when you get big enough to threaten them.

**Finance** — full weekly P&L (COGS, ops, media, payroll, tools), pricing lever with hidden elasticity, insolvency, and in Enterprise mode a CFO who cuts your budget cap when you miss quarterly targets.

**Scenarios** — Startup, Scale-Up, Enterprise, Crisis, Seasonal, Sandbox, and seeded Assessment mode (identical world for every student). Three difficulty levels tune noise, over-claiming, lag and event frequency.

**Process scoring** — a decision-quality score rewards process (positive ESOV, budget balance, creative upkeep, runway discipline, running lift tests) rather than outcomes, and a decision journal logs every choice with the KPIs you could see at the time.

## Architecture

```
index.html            app shell
styles.css            theme (light + dark), validated dataviz palette
src/
  data/
    industries.js     15 industry economic architectures + seasonality curves
    channels.js       paid channel benchmarks, organic channels, CRM flows, team roles
    scenarios.js      scenario starting states + difficulty tuning
    events.js         exogenous shock library
  engine/
    rng.js            seeded deterministic RNG (mulberry32) — reproducible worlds
    engine.js         createGame / tick / actions / measurement / scoring / coach
  ui/
    charts.js         SVG line charts + stat tiles (crosshair tooltips, table fallback)
    app.js            setup wizard + 9 dashboard views, localStorage persistence
tests/
  engine.test.mjs     16 behavioural tests (see below)
```

The engine is a pure ES module with no DOM dependencies — the same code runs in the browser and under `node --test`. A weekly tick executes the stages from the brief in order: external events → competitors → team/creative → brand perception → channel performance → funnel & orders → retention → finance → **measurement** → generated news/coach.

Determinism: the RNG is re-seeded per week from `hash(seed, week)`, so identical seeds produce identical worlds regardless of when you pause or save.

## Validation

`npm test` asserts the engine reproduces the empirical findings it was built on:

- deterministic seeded trajectories (assessment mode)
- all 15 industries stable over 52+ weeks (no NaN, bounded shares)
- diminishing returns on spend
- brand-weighted mixes out-build activation-only mixes on awareness/equity
- platform-claimed conversions exceed true incremental conversions
- brand search: best-looking ROAS, mostly non-incremental
- price elasticity differs across elastic vs inelastic industries
- seasonality peaks (Q4 retail), break-even ROAS follows margins
- B2B pipeline lag, insolvency, lift-test mechanics, journal & scoring

## Roadmap (not yet implemented)

- Generative-AI layer: LLM-written news, reviews, board emails, conversational CFO/coach characters (engine hooks: `game.news`, `game.coachTips`, state snapshots)
- MMM-style quarterly report as a third conflicting lens
- Instructor tooling: cohort dashboards, scenario authoring, rubric export
- Creative studio (briefs, qualitative evaluation) and richer stakeholder politics
- Country/market selection effects

[Product Brief: Marketing Flight Simulator v2]: ./docs/Product_Brief_Marketing_Flight_Simulator_v2.md
