// Pure calculations. Simple daily interest (rate / 365), before tax, balance unchanged.

import { addDays, daysBetween } from "./dates.js";
import { OFFERS, isOpen } from "./offers.js";

const interest = (dollars, rate, days) => (dollars * rate / 100) * Math.max(0, days) / 365;

/** Where an account stands today. `end` is the last day that earns the promo rate. */
export function status(acct, day) {
  const left = daysBetween(day, acct.end);
  const level = left < 0 ? "over" : left <= 1 ? "now" : left <= 7 ? "soon" : "ok";
  return { left, level };
}

/** Interest lost per 30 days once the balance drops to the rate after the promo. */
export const monthlyDrop = (a) => Math.max(0, interest(a.balance, a.promo, 30) - interest(a.balance, a.after, 30));

/** First day the money could be moved without giving up promo interest. */
export const moveDay = (a, day) => (a.end >= day ? addDays(a.end, 1) : day);

/**
 * Promo days still usable if the money arrives on `move`. An offer that closes
 * sooner has to be opened by its deadline, and its clock starts at opening.
 */
export function usableDays(o, move) {
  if (o.promo === null) return 0;
  if (!o.closes || o.closes >= move) return o.days;
  return Math.max(0, o.days - daysBetween(o.closes, move));
}

/** Interest on `balance` over `horizon` days after the move. */
export function earn(o, balance, move, horizon) {
  const capped = o.cap === null ? balance : Math.min(balance, o.cap);
  if (o.promo === null) return interest(capped, o.base, horizon);
  const p = Math.min(horizon, usableDays(o, move));
  return interest(capped, o.promo, p) + interest(balance - capped, o.base, p) + interest(balance, o.base, horizon - p);
}

/**
 * Rank places to move one account's money, best first. Skips offers that are
 * closed, don't fit the account type or balance, or are for new clients at a
 * bank the user already has an account with.
 */
export function suggest(acct, accounts, day, horizon, offers = OFFERS) {
  const held = new Set(accounts.map((a) => a.bank));
  const move = moveDay(acct, day);
  const stay = interest(acct.balance, acct.after, horizon);
  return offers
    .filter((o) => isOpen(o, day) && o.plans.includes(acct.plan) && acct.balance >= o.min)
    .filter((o) => !(o.newOnly && held.has(o.bank)))
    .filter((o) => !(o.kind === "gic" && horizon < o.days))
    .map((o) => {
      const total = earn(o, acct.balance, move, horizon);
      return { offer: o, total, gain: total - stay, openBy: o.closes && o.closes < move ? o.closes : null, promoDays: Math.min(horizon, usableDays(o, move)) };
    })
    .filter((s) => s.gain > 0.005)
    .sort((a, b) => b.total - a.total);
}
