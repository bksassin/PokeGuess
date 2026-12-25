/**
 * Optional one-time tips through Stripe Payment Links. Paste each link's https://buy.stripe.com/...
 * address here. An amount without one is left out, and with none set the tip button only shows on localhost.
 */
export interface Tip { amount: number; name: string; url: string }

export const TIPS: Tip[] = [
  { amount: 5, name: 'Quick Attack', url: 'https://buy.stripe.com/aFa00jcwognwe8dgPv2kw06' },
  { amount: 10, name: 'Critical Hit', url: 'https://buy.stripe.com/bJe28rgME3AK9RX0Qx2kw07' },
  { amount: 20, name: 'Super Effective', url: 'https://buy.stripe.com/dRm8wP3ZS5IS5BHbvb2kw08' },
];

export const isLive = (tip: Tip) => /^https:\/\/buy\.stripe\.com\/\w/.test(tip.url);

/** The amounts to show: those that work, or all of them on localhost to see how it looks. */
export const tipsFor = (host: string, tips = TIPS) => (host === 'localhost' ? tips : tips.filter(isLive));
