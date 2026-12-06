// Accounts live in this browser's localStorage and nowhere else.

import { isDate } from "./dates.js";
import { BANKS } from "./offers.js";

const KEY = "promocliff:v1";
export const MAX_ACCOUNTS = 100;
export const PLANS = { nonreg: "Non-registered", tfsa: "TFSA", rrsp: "RRSP" };
export const KINDS = { savings: "Savings promo", gic: "GIC" };

const num = (v, max) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
const str = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "");

/** Rebuild one account field by field. Returns null if anything required is wrong. */
export function cleanAccount(a) {
  if (!a || typeof a !== "object") return null;
  if (typeof a.id !== "string" || !/^[a-z0-9-]{8,40}$/.test(a.id)) return null;
  const bank = typeof a.bank === "string" && Object.hasOwn(BANKS, a.bank) ? a.bank : "other";
  const other = bank === "other" ? str(a.other, 40) : "";
  if (bank === "other" && !other) return null;
  const promo = num(a.promo, 25), after = num(a.after, 25), balance = num(a.balance, 1e8);
  if (promo === null || after === null || balance === null || !isDate(a.end)) return null;
  return { id: a.id, bank, other, nick: str(a.nick, 40),
    kind: Object.hasOwn(KINDS, a.kind) ? a.kind : "savings", plan: Object.hasOwn(PLANS, a.plan) ? a.plan : "nonreg",
    balance: Math.round(balance * 100) / 100, promo, after, end: a.end };
}

export function sanitize(raw) {
  const out = { accounts: [] };
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.accounts)) return out;
  const seen = new Set();
  for (const r of raw.accounts.slice(0, MAX_ACCOUNTS)) {
    const a = cleanAccount(r);
    if (a && !seen.has(a.id)) { seen.add(a.id); out.accounts.push(a); }
  }
  return out;
}

export function load() {
  try { return sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { return { accounts: [] }; }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export function wipe() {
  try { localStorage.removeItem(KEY); return true; } catch { return false; }
}
