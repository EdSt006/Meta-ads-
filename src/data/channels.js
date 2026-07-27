// Channel economics, anchored to published platform benchmarks:
// Google Search CPC $5.42 / CTR 6.64% / CVR 8.18%; Microsoft ~40% cheaper CPCs;
// Meta CPC $1.11-1.72; TikTok CPMs 20-40% below Meta with weaker direct response;
// LinkedIn $5.58+ premium B2B; Display $0.63 CPC / 0.57% CVR; YouTube $3.56.
//
// intent: multiplier applied to the industry base conversion rate for sessions
//   from this channel (search >1, upper-funnel <1).
// brandWeight: share of the channel's effect that builds the brand (adstock,
//   awareness) rather than harvesting demand — the 60:40 rule is enforced
//   against the spend-weighted average of these.
// poolFactor: share of weekly category transactions reachable through the
//   channel; drives diminishing returns saturation.
// incrementality: fraction of platform-tracked conversions that would NOT have
//   happened without the spend (truth the dashboards never show directly).
// leadQuality: B2B mode lead-to-revenue quality.
export const PAID_CHANNELS = {
  google_search: {
    name: 'Google Ads (Search)', group: 'Paid Search',
    cpc: 5.42, ctr: 0.0664, intent: 2.3, brandWeight: 0.08,
    poolFactor: 0.28, incrementality: 0.80, leadQuality: 0.70,
    reachPerImpression: 0.15,
  },
  brand_search: {
    name: 'Brand Search', group: 'Paid Search',
    cpc: 0.85, ctr: 0.11, intent: 5.5, brandWeight: 0.02,
    poolFactor: 0.05, incrementality: 0.22, leadQuality: 0.80,
    reachPerImpression: 0.02, cappedByAwareness: true,
  },
  microsoft_ads: {
    name: 'Microsoft Ads (Bing)', group: 'Paid Search',
    cpc: 1.54, ctr: 0.0283, intent: 1.7, brandWeight: 0.08,
    poolFactor: 0.06, incrementality: 0.78, leadQuality: 0.72,
    reachPerImpression: 0.12,
  },
  shopping_pmax: {
    name: 'Performance Max / Shopping', group: 'Paid Search',
    cpc: 1.9, ctr: 0.018, intent: 1.9, brandWeight: 0.12,
    poolFactor: 0.2, incrementality: 0.55, leadQuality: 0.5,
    reachPerImpression: 0.2, dataHungry: true,
  },
  meta: {
    name: 'Meta Ads (FB / IG)', group: 'Paid Social',
    cpc: 1.45, ctr: 0.009, intent: 1.05, brandWeight: 0.35,
    poolFactor: 0.35, incrementality: 0.62, leadQuality: 0.45,
    reachPerImpression: 0.55,
  },
  tiktok: {
    name: 'TikTok Ads', group: 'Paid Social',
    cpc: 0.55, ctr: 0.007, intent: 0.45, brandWeight: 0.6,
    poolFactor: 0.22, incrementality: 0.55, leadQuality: 0.25,
    reachPerImpression: 0.8,
  },
  linkedin: {
    name: 'LinkedIn Ads', group: 'Paid Social',
    cpc: 5.58, ctr: 0.005, intent: 0.9, brandWeight: 0.3,
    poolFactor: 0.05, incrementality: 0.7, leadQuality: 0.85,
    reachPerImpression: 0.35, b2bOnly: true,
  },
  pinterest: {
    name: 'Pinterest Ads', group: 'Paid Social',
    cpc: 1.5, ctr: 0.006, intent: 0.85, brandWeight: 0.45,
    poolFactor: 0.08, incrementality: 0.6, leadQuality: 0.35,
    reachPerImpression: 0.5,
  },
  snapchat: {
    name: 'Snapchat Ads', group: 'Paid Social',
    cpc: 0.9, ctr: 0.006, intent: 0.4, brandWeight: 0.55,
    poolFactor: 0.07, incrementality: 0.55, leadQuality: 0.2,
    reachPerImpression: 0.7,
  },
  reddit: {
    name: 'Reddit Ads', group: 'Paid Social',
    cpc: 0.8, ctr: 0.005, intent: 0.55, brandWeight: 0.45,
    poolFactor: 0.05, incrementality: 0.65, leadQuality: 0.4,
    reachPerImpression: 0.45, adAverse: true,
  },
  display: {
    name: 'Google Display', group: 'Display & Video',
    cpc: 0.63, ctr: 0.0046, intent: 0.25, brandWeight: 0.5,
    poolFactor: 0.3, incrementality: 0.25, leadQuality: 0.15,
    reachPerImpression: 0.9,
  },
  youtube: {
    name: 'YouTube Ads', group: 'Display & Video',
    cpc: 3.56, ctr: 0.0065, intent: 0.4, brandWeight: 0.7,
    poolFactor: 0.25, incrementality: 0.5, leadQuality: 0.3,
    reachPerImpression: 1.0,
  },
};

// Organic / earned investments — stocks that compound with delay.
export const ORGANIC_CHANNELS = {
  seo: { name: 'SEO & Content', group: 'Organic' },
  content_social: { name: 'Organic Social', group: 'Organic' },
  influencers: { name: 'Influencers', group: 'Earned' },
  pr: { name: 'PR & Partnerships', group: 'Earned' },
};

export const ALL_BUDGET_KEYS = [...Object.keys(PAID_CHANNELS), ...Object.keys(ORGANIC_CHANNELS)];

// CRM flow economics (revenue per recipient, from CRM benchmark table).
export const CRM_FLOWS = {
  welcome: { name: 'Welcome Series', rpr: 2.5, setupCost: 1500, weeklyCost: 100 },
  cart_abandon: { name: 'Cart Abandonment', rpr: 5.0, setupCost: 2000, weeklyCost: 150 },
  browse_abandon: { name: 'Browse Abandonment', rpr: 0.7, setupCost: 1500, weeklyCost: 100 },
  post_purchase: { name: 'Post-Purchase', rpr: 1.6, setupCost: 1200, weeklyCost: 100 },
  winback: { name: 'Win-Back / Sunset', rpr: 0.6, setupCost: 1200, weeklyCost: 100 },
  sms: { name: 'SMS (Promotional)', rpr: 0.25, setupCost: 2500, weeklyCost: 400 },
  referral: { name: 'Referral Program (dual-sided)', rpr: 0, setupCost: 4000, weeklyCost: 500 },
};

export const TEAM_ROLES = {
  performance: { name: 'Performance Marketer', channels: ['google_search', 'brand_search', 'microsoft_ads', 'shopping_pmax', 'meta', 'tiktok', 'linkedin', 'pinterest', 'snapchat', 'reddit', 'display', 'youtube'] },
  brand: { name: 'Brand Marketer', channels: ['youtube', 'tiktok', 'pr'] },
  content: { name: 'Content / SEO', channels: ['seo', 'content_social'] },
  crm: { name: 'CRM Manager', channels: [] },
  creative: { name: 'Creative', channels: [] },
  analytics: { name: 'Analyst', channels: [] },
};

export const TEAM_LEVELS = {
  junior: { name: 'Junior', capability: 0.45, weeklyCost: 1150, rampWeeks: 8 },
  mid: { name: 'Mid-level', capability: 0.65, weeklyCost: 1750, rampWeeks: 5 },
  senior: { name: 'Senior', capability: 0.85, weeklyCost: 2700, rampWeeks: 3 },
  agency: { name: 'Agency retainer', capability: 0.75, weeklyCost: 4000, rampWeeks: 1 },
};
