// Exogenous shock library. `weight` is the relative weekly draw probability;
// the engine scales overall frequency by difficulty. Effects are applied in
// engine/events.js; durations are in weeks.
export const EVENTS = {
  core_update: {
    name: 'Google Core Update',
    weight: 0.6, duration: 26, minWeek: 8,
    headline: (biz) => `Google rolls out a broad core update — volatility across ${biz.industryName} SERPs`,
    body: 'Sites with thin content or weak E-E-A-T signals are losing visibility overnight. Affiliate and YMYL sites hit hardest.',
  },
  recession: {
    name: 'Recession',
    weight: 0.25, duration: 44, minWeek: 20, once: true,
    headline: () => 'Consumer confidence slumps as the economy tips into recession',
    body: 'Discretionary purchases are being delayed or traded down. Essential and habitual categories are holding volume.',
  },
  cpm_spike: {
    name: 'Auction Inflation',
    weight: 0.9, duration: 8, minWeek: 4,
    headline: () => 'Media inflation: auction density pushes CPMs and CPCs up across paid channels',
    body: 'A wave of new advertiser budgets is crowding the auctions. Expect acquisition costs to rise until demand cools.',
  },
  pr_crisis: {
    name: 'PR Crisis',
    weight: 0.25, duration: 70, minWeek: 12,
    headline: (biz) => `${biz.name} under fire: negative story goes viral`,
    body: 'Trust and mental availability are being destroyed faster than they were built. Recovery of brand health typically takes 12-24 months of consistent, emotionally resonant communication.',
  },
  competitor_launch: {
    name: 'Competitor Launch',
    weight: 0.8, duration: 9999, minWeek: 10,
    headline: (biz) => `A well-funded challenger launches into ${biz.industryName}`,
    body: 'The entrant is buying share of voice aggressively. Category ad spend — your SOV denominator — just went up.',
  },
  platform_outage: {
    name: 'Platform Outage',
    weight: 0.5, duration: 1, minWeek: 2,
    headline: () => 'Major ad platform outage: campaigns paused globally for days',
    body: 'Delivery on the affected platform collapsed this week. Spend was not fully served.',
  },
  privacy_change: {
    name: 'Privacy Shift',
    weight: 0.3, duration: 9999, minWeek: 26,
    headline: () => 'New privacy rules degrade ad tracking signal',
    body: 'Platform-reported conversions drop and modelled conversions widen the gap between dashboards and reality.',
  },
  celebrity_endorsement: {
    name: 'Organic Celebrity Moment',
    weight: 0.3, duration: 6, minWeek: 8,
    headline: (biz) => `A celebrity is spotted with ${biz.name} — mentions explode`,
    body: 'Unpaid earned media is spiking awareness and word of mouth. The window will not stay open long.',
  },
  heatwave: {
    name: 'Weather Shock',
    weight: 0.5, duration: 3, minWeek: 2,
    headline: () => 'Extreme weather reshapes short-term demand',
    body: 'Weather-sensitive categories are swinging hard in both directions.',
  },
  supply_shortage: {
    name: 'Supply Shortage',
    weight: 0.4, duration: 6, minWeek: 10,
    headline: (biz) => `Supply chain disruption limits ${biz.name} stock availability`,
    body: 'Orders are capped by fulfilment. Marketing efficiency collapses when the shelf is empty.',
  },
};
