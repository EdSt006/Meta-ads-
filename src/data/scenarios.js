export const SCENARIOS = {
  startup: {
    name: 'Startup',
    blurb: 'Small budget, unknown brand, searching for product-market fit.',
    cash: 350000, awareness: 0.004, brandEquity: 6, customers: 120, marketShareHint: 0,
    reviews: { count: 3, rating: 4.4 }, emailList: 400, followers: 900,
    team: [], weeklyFixedCosts: 4500, budgetCap: Infinity, startWeekOfYear: 2,
  },
  scaleup: {
    name: 'Scale-Up',
    blurb: 'Growing fast, hiring, chasing sustainable growth.',
    cash: 1500000, awareness: 0.05, brandEquity: 24, customers: 9000,
    reviews: { count: 220, rating: 4.3 }, emailList: 26000, followers: 30000,
    team: [['performance', 'mid'], ['content', 'junior']], weeklyFixedCosts: 15000,
    budgetCap: Infinity, startWeekOfYear: 2,
  },
  enterprise: {
    name: 'Enterprise',
    blurb: 'Big team, internal politics, quarterly targets, a CFO with scissors.',
    cash: 6000000, awareness: 0.22, brandEquity: 55, customers: 90000,
    reviews: { count: 3100, rating: 4.1 }, emailList: 400000, followers: 250000,
    team: [['performance', 'senior'], ['brand', 'mid'], ['content', 'mid'], ['crm', 'mid'], ['creative', 'mid'], ['analytics', 'junior']],
    weeklyFixedCosts: 80000, budgetCap: 320000, quarterlyProfitTarget: 250000,
    stakeholders: true, startWeekOfYear: 2,
  },
  crisis: {
    name: 'Crisis',
    blurb: 'Sales collapsing, reviews on fire, CEO breathing down your neck.',
    cash: 700000, awareness: 0.12, brandEquity: 30, customers: 30000,
    reviews: { count: 1400, rating: 3.1 }, emailList: 90000, followers: 60000,
    team: [['performance', 'mid'], ['crm', 'junior']], weeklyFixedCosts: 30000,
    budgetCap: Infinity, startWithEvent: 'pr_crisis', trust: 0.32, startWeekOfYear: 2,
  },
  seasonal: {
    name: 'Seasonal Peak',
    blurb: 'Ten weeks to Black Friday. Build early or harvest late?',
    cash: 900000, awareness: 0.06, brandEquity: 26, customers: 12000,
    reviews: { count: 300, rating: 4.4 }, emailList: 40000, followers: 35000,
    team: [['performance', 'mid'], ['creative', 'junior']], weeklyFixedCosts: 16000,
    budgetCap: Infinity, startWeekOfYear: 37,
  },
  sandbox: {
    name: 'Sandbox',
    blurb: 'Unlimited money. Break things and watch what happens.',
    cash: 1e9, awareness: 0.05, brandEquity: 25, customers: 10000,
    reviews: { count: 250, rating: 4.4 }, emailList: 30000, followers: 30000,
    team: [['performance', 'senior'], ['brand', 'senior'], ['content', 'senior'], ['crm', 'senior'], ['creative', 'senior'], ['analytics', 'senior']],
    weeklyFixedCosts: 0, budgetCap: Infinity, sandbox: true, startWeekOfYear: 2,
  },
  assessment: {
    name: 'Assessment',
    blurb: 'Seeded, reproducible world. Every student faces the same market.',
    cash: 500000, awareness: 0.02, brandEquity: 15, customers: 3000,
    reviews: { count: 60, rating: 4.3 }, emailList: 8000, followers: 8000,
    team: [['performance', 'junior']], weeklyFixedCosts: 9000, budgetCap: Infinity,
    fixedSeed: 20260101, startWeekOfYear: 2,
  },
};

export const DIFFICULTY = {
  cadet: {
    name: 'Cadet', noise: 0.4, overclaim: 1.15, eventRate: 0.5, lagMult: 0.5,
    blurb: 'Faster feedback, cleaner data, forgiving stakeholders.',
  },
  operator: {
    name: 'Operator', noise: 1.0, overclaim: 1.4, eventRate: 1.0, lagMult: 1.0,
    blurb: 'Realistic noise, lags and measurement conflict.',
  },
  captain: {
    name: 'Captain', noise: 1.35, overclaim: 1.65, eventRate: 1.3, lagMult: 1.3,
    blurb: 'Heavy noise, aggressive platforms, frequent shocks.',
  },
};
