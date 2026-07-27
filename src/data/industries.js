// Industry economic architectures.
// Calibrated to "Marketing Simulation Architecture" benchmark research:
// AOV, gross margin, purchase cycle, repeat behaviour, price elasticity and
// seasonality are industry-specific. Break-even ROAS = 1 / gross margin.

// 12 monthly demand multipliers (Jan..Dec), average ~1.0.
export const SEASONALITY = {
  flat:        [1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00],
  q4retail:    [0.82, 0.80, 0.90, 0.95, 1.00, 0.95, 0.90, 0.95, 1.00, 1.05, 1.33, 1.55],
  fashion:     [0.80, 0.85, 1.00, 1.10, 1.05, 0.95, 0.90, 0.95, 1.05, 1.05, 1.20, 1.30],
  travel:      [1.20, 1.10, 1.05, 1.00, 1.10, 1.30, 1.40, 1.25, 0.85, 0.75, 0.70, 0.90],
  newYear:     [1.60, 1.30, 1.10, 1.00, 0.95, 0.90, 0.85, 0.90, 1.05, 0.95, 0.90, 0.85],
  weatherFood: [1.10, 1.05, 1.00, 0.95, 0.90, 0.95, 1.00, 1.00, 1.00, 1.05, 1.10, 1.15],
  insurance:   [1.15, 1.00, 1.05, 1.10, 1.00, 0.95, 0.90, 0.95, 1.00, 1.05, 1.00, 0.90],
  moderate:    [0.95, 0.95, 1.00, 1.05, 1.05, 1.00, 0.95, 0.95, 1.00, 1.05, 1.05, 1.00],
};

// elasticity: price elasticity of demand (negative = demand falls when price rises;
// luxury cars have a mild Veblen component so effective elasticity is near zero).
// cycleWeeks: average time between purchases; lifetimeWeeks: average customer lifetime.
// categoryRevenue: weekly category revenue ($) in the simulated market;
// categoryAdSpend: weekly category-wide marketing spend, the SOV denominator base.
export const INDUSTRIES = {
  saas: {
    name: 'SaaS', aov: 55, b2bAov: 7500, grossMargin: 0.715, opsRate: 0.45, baseCVR: 0.038,
    cycleWeeks: 4.33, lifetimeWeeks: 120, elasticity: -0.6, seasonality: 'flat',
    categoryRevenue: 25e6, categoryAdSpend: 2.4e6, reviewSensitivity: 1.0,
    b2bCapable: true, trialToPaid: 0.4, churnNote: 'monthly retention 93-95%',
    affinity: { linkedin: 1.5, google_search: 1.2, tiktok: 0.5, pinterest: 0.4, snapchat: 0.4 },
  },
  finance: {
    name: 'Finance (Banking / Fintech)', aov: 240, b2bAov: 15000, grossMargin: 0.78, opsRate: 0.5, baseCVR: 0.032,
    cycleWeeks: 8, lifetimeWeeks: 260, elasticity: -0.5, seasonality: 'insurance',
    categoryRevenue: 90e6, categoryAdSpend: 8e6, reviewSensitivity: 1.2,
    b2bCapable: true,
    affinity: { google_search: 1.3, linkedin: 1.3, microsoft_ads: 1.3, tiktok: 0.6, snapchat: 0.5 },
  },
  insurance: {
    name: 'Insurance', aov: 900, grossMargin: 0.27, opsRate: 0.14, baseCVR: 0.028,
    cycleWeeks: 52, lifetimeWeeks: 320, elasticity: -1.6, seasonality: 'insurance',
    categoryRevenue: 60e6, categoryAdSpend: 5.5e6, reviewSensitivity: 1.2,
    b2bCapable: true, b2bAov: 12000,
    affinity: { google_search: 1.4, microsoft_ads: 1.3, tiktok: 0.5, snapchat: 0.5 },
  },
  fashion: {
    name: 'Fashion & Apparel', aov: 200, grossMargin: 0.52, opsRate: 0.38, baseCVR: 0.019,
    cycleWeeks: 9, lifetimeWeeks: 110, elasticity: -1.8, seasonality: 'fashion',
    categoryRevenue: 30e6, categoryAdSpend: 2.6e6, reviewSensitivity: 1.0,
    affinity: { meta: 1.2, tiktok: 1.3, pinterest: 1.4, influencers: 1.3, linkedin: 0.3 },
  },
  luxury_cars: {
    name: 'Luxury Cars', aov: 95000, grossMargin: 0.125, opsRate: 0.06, baseCVR: 0.0025,
    cycleWeeks: 200, lifetimeWeeks: 420, elasticity: -0.1, seasonality: 'moderate',
    categoryRevenue: 150e6, categoryAdSpend: 9e6, reviewSensitivity: 1.5, highTicket: true,
    affinity: { youtube: 1.3, display: 1.2, tiktok: 0.5, snapchat: 0.3, pinterest: 0.6 },
  },
  travel: {
    name: 'Travel & Hospitality', aov: 800, grossMargin: 0.34, opsRate: 0.2, baseCVR: 0.021,
    cycleWeeks: 32, lifetimeWeeks: 200, elasticity: -2.2, seasonality: 'travel',
    categoryRevenue: 80e6, categoryAdSpend: 7e6, reviewSensitivity: 1.5, highTicket: true,
    affinity: { google_search: 1.2, meta: 1.1, youtube: 1.1, pinterest: 1.1, linkedin: 0.4 },
  },
  hotels: {
    name: 'Hotels & Resorts', aov: 320, grossMargin: 0.6, opsRate: 0.42, baseCVR: 0.024,
    cycleWeeks: 30, lifetimeWeeks: 220, elasticity: -1.7, seasonality: 'travel',
    categoryRevenue: 60e6, categoryAdSpend: 5e6, reviewSensitivity: 1.6, highTicket: true,
    affinity: { google_search: 1.3, display: 1.1, pinterest: 1.0, linkedin: 0.5 },
  },
  electronics: {
    name: 'Consumer Electronics', aov: 150, grossMargin: 0.3, opsRate: 0.19, baseCVR: 0.017,
    cycleWeeks: 70, lifetimeWeeks: 210, elasticity: -2.0, seasonality: 'q4retail',
    categoryRevenue: 70e6, categoryAdSpend: 5.5e6, reviewSensitivity: 1.4, highTicket: true,
    affinity: { google_search: 1.2, youtube: 1.2, meta: 1.0, linkedin: 0.4 },
  },
  furniture: {
    name: 'Furniture & Home Goods', aov: 1100, grossMargin: 0.26, opsRate: 0.15, baseCVR: 0.011,
    cycleWeeks: 320, lifetimeWeeks: 380, elasticity: -1.9, seasonality: 'moderate',
    categoryRevenue: 25e6, categoryAdSpend: 2.2e6, reviewSensitivity: 1.5, highTicket: true,
    affinity: { pinterest: 1.5, display: 1.1, meta: 1.1, tiktok: 0.7, linkedin: 0.3 },
  },
  coffee: {
    name: 'Coffee (D2C)', aov: 18, grossMargin: 0.2, opsRate: 0.1, baseCVR: 0.055,
    cycleWeeks: 1.5, lifetimeWeeks: 130, elasticity: -0.5, seasonality: 'weatherFood',
    categoryRevenue: 8e6, categoryAdSpend: 0.6e6, reviewSensitivity: 0.9,
    affinity: { meta: 1.2, tiktok: 1.1, influencers: 1.2, linkedin: 0.3, microsoft_ads: 0.6 },
  },
  food_delivery: {
    name: 'Food Delivery', aov: 30, grossMargin: 0.125, opsRate: 0.08, baseCVR: 0.062,
    cycleWeeks: 1, lifetimeWeeks: 90, elasticity: -2.4, seasonality: 'weatherFood',
    categoryRevenue: 50e6, categoryAdSpend: 4e6, reviewSensitivity: 1.1,
    affinity: { meta: 1.2, tiktok: 1.2, snapchat: 1.1, google_search: 1.1, linkedin: 0.3 },
  },
  pets: {
    name: 'Pets (Consumables)', aov: 60, grossMargin: 0.35, opsRate: 0.22, baseCVR: 0.03,
    cycleWeeks: 6, lifetimeWeeks: 200, elasticity: -0.6, seasonality: 'flat',
    categoryRevenue: 12e6, categoryAdSpend: 1e6, reviewSensitivity: 1.1,
    affinity: { meta: 1.2, tiktok: 1.1, influencers: 1.2, linkedin: 0.3 },
  },
  fitness: {
    name: 'Fitness (Digital & Physical)', aov: 45, grossMargin: 0.62, opsRate: 0.4, baseCVR: 0.033,
    cycleWeeks: 4.33, lifetimeWeeks: 55, elasticity: -1.3, seasonality: 'newYear',
    categoryRevenue: 10e6, categoryAdSpend: 0.9e6, reviewSensitivity: 1.0,
    frontLoadedChurn: true,
    affinity: { meta: 1.2, tiktok: 1.3, influencers: 1.3, youtube: 1.1, linkedin: 0.4 },
  },
  gaming: {
    name: 'Gaming (Software)', aov: 42, grossMargin: 0.63, opsRate: 0.4, baseCVR: 0.026,
    cycleWeeks: 10, lifetimeWeeks: 120, elasticity: -1.6, seasonality: 'q4retail',
    categoryRevenue: 40e6, categoryAdSpend: 3.5e6, reviewSensitivity: 1.3,
    affinity: { youtube: 1.3, tiktok: 1.3, reddit: 1.4, influencers: 1.3, linkedin: 0.3, pinterest: 0.4 },
  },
  healthcare: {
    name: 'Healthcare (Services / Tech)', aov: 180, grossMargin: 0.46, opsRate: 0.3, baseCVR: 0.029,
    cycleWeeks: 16, lifetimeWeeks: 140, elasticity: -0.4, seasonality: 'flat',
    categoryRevenue: 40e6, categoryAdSpend: 3.2e6, reviewSensitivity: 1.6, ymyl: true,
    b2bCapable: true, b2bAov: 20000,
    affinity: { google_search: 1.3, microsoft_ads: 1.1, tiktok: 0.5, snapchat: 0.4 },
  },
};

export function seasonalityAt(industryKey, calendarWeek) {
  const ind = INDUSTRIES[industryKey];
  const curve = SEASONALITY[ind.seasonality];
  const w = ((calendarWeek % 52) + 52) % 52;
  const monthPos = (w / 52) * 12;
  const m0 = Math.floor(monthPos) % 12;
  const m1 = (m0 + 1) % 12;
  const frac = monthPos - Math.floor(monthPos);
  return curve[m0] * (1 - frac) + curve[m1] * frac;
}

export function breakEvenRoas(industryKey) {
  return 1 / INDUSTRIES[industryKey].grossMargin;
}
