import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { isDate, addDays, daysBetween, lastDay, today } from "../js/dates.js";
import { OFFERS, BANKS, CHECKED, isOpen } from "../js/offers.js";
import { status, monthlyDrop, usableDays, earn, suggest, moveDay } from "../js/calc.js";
import { buildIcs, fold, reminders } from "../js/ics.js";
import { sanitize, cleanAccount, PLANS } from "../js/store.js";

const acct = (o = {}) => ({ id: "acct-0001", bank: "cibc", other: "", nick: "", kind: "savings", plan: "nonreg", balance: 20000, promo: 5, after: 0.3, end: "2026-12-20", ...o });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} vs ${b}`);

test("dates: validity, DST, leap years, counting", () => {
  assert.ok(isDate("2028-02-29")); assert.ok(!isDate("2027-02-29")); assert.ok(!isDate("2027-13-01")); assert.ok(!isDate("27-1-1")); assert.ok(!isDate(null));
  assert.equal(addDays("2027-03-13", 2), "2027-03-15");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(daysBetween("2026-10-31", "2026-11-02"), 2);
  assert.equal(lastDay("2026-12-01", 90), "2027-02-28");
  assert.equal(today(new Date(2026, 11, 6, 23, 59)), "2026-12-06");
});

test("status thresholds", () => {
  const s = (d) => status(acct(), d);
  assert.deepEqual(s("2026-12-12"), { left: 8, level: "ok" });
  assert.equal(s("2026-12-13").level, "soon");
  assert.equal(s("2026-12-19").level, "now");
  assert.equal(s("2026-12-20").level, "now");
  assert.equal(s("2026-12-21").level, "over");
});

test("interest figures match hand calculation", () => {
  near(monthlyDrop(acct()), 20000 * 0.047 * 30 / 365);
  assert.equal(monthlyDrop(acct({ after: 6 })), 0);
  const o = OFFERS.find((x) => x.id === "simplii-hisa");
  near(earn(o, 150000, "2026-12-21", 182), 100000 * 0.05 * 153 / 365 + 50000 * 0.003 * 153 / 365 + 150000 * 0.003 * 29 / 365);
});

test("an offer closing before the move loses promo days", () => {
  const rbc = OFFERS.find((x) => x.id === "rbc-esavings");
  assert.equal(usableDays(rbc, "2026-12-08"), 90);
  assert.equal(usableDays(rbc, "2026-12-21"), 77);
  assert.equal(usableDays(rbc, "2027-06-01"), 0);
  const s = suggest(acct(), [acct()], "2026-12-06", 90).find((x) => x.offer.id === "rbc-esavings");
  assert.equal(s.openBy, "2026-12-08"); assert.equal(s.promoDays, 77);
});

test("suggestions: ranking and exclusions", () => {
  const a = acct();
  const ids = (x, all = [x], day = "2026-12-06", hz = 182) => suggest(x, all, day, hz).map((s) => s.offer.id);
  assert.equal(ids(a)[0], "simplii-hisa");
  assert.ok(!ids(a).includes("oaken-gic1"), "GIC hidden when the horizon is shorter than the term");
  assert.ok(ids(a, [a], "2026-12-06", 365).includes("oaken-gic1"));
  assert.ok(!ids(a, [a, acct({ id: "acct-0002", bank: "simplii" })]).includes("simplii-hisa"), "new-client offer at a bank already held");
  assert.ok(!ids(a, [a], "2026-12-09").includes("rbc-esavings"), "closed offer");
  assert.ok(!ids(acct({ balance: 5000 })).includes("td-epremium"), "minimum balance");
  const t = ids(acct({ plan: "tfsa" }));
  assert.ok(t.includes("tangerine-reg") && t.includes("td-tfsa") && !t.includes("simplii-hisa"));
  assert.ok(!ids(acct({ plan: "rrsp" })).includes("td-tfsa"));
  assert.deepEqual(ids(acct({ balance: 0 })), []);
  assert.equal(moveDay(a, "2027-01-05"), "2027-01-05");
});

test("offers table is well formed", () => {
  assert.equal(new Set(OFFERS.map((o) => o.id)).size, OFFERS.length);
  for (const o of OFFERS) {
    assert.ok(BANKS[o.bank], o.id); assert.ok(o.url.startsWith("https://"), o.id);
    assert.ok(o.plans.length && o.plans.every((p) => PLANS[p]), o.id);
    assert.ok(o.promo === null ? o.days === 0 : o.promo > o.base && o.days > 0, o.id);
    assert.ok(o.closes === null || isDate(o.closes), o.id);
    assert.ok(isOpen(o, CHECKED), `${o.id} was already closed when checked`);
  }
});

test("calendar: 7-day and 1-day events, escaping, folding, no balance", () => {
  const a = acct({ nick: "House; fund, \\ é".repeat(4) + "\r\nBEGIN:VEVENT", balance: 98765 });
  const { text, count } = buildIcs([a], "2026-12-06", (x) => x.nick, new Date("2026-12-06T12:00:00Z"));
  assert.equal(count, 2);
  assert.equal(text.match(/^BEGIN:VEVENT\r$/gm).length, 2);
  assert.ok(text.includes("DTSTART:20261213T090000") && text.includes("DTSTART:20261219T090000"));
  assert.ok(text.includes("UID:acct-0001-7d@promocliff"));
  assert.ok(!text.includes("98765"));
  for (const l of text.split("\r\n")) assert.ok(Buffer.byteLength(l) <= 75);
  assert.ok(!/[^\r]\n/.test(text));
  assert.equal(fold("é".repeat(60)).replace(/\r\n /g, ""), "é".repeat(60));
  assert.equal(reminders(a, "2026-12-15").length, 1);
  assert.equal(buildIcs([a], "2026-12-20", () => "x").count, 0);
});

test("backups are rebuilt field by field", () => {
  const good = acct();
  const s = sanitize({ accounts: [{ ...good, evil: 1 }, good, acct({ id: "acct-0003", end: "2027-02-30" }), acct({ id: "<img>" }), acct({ id: "acct-0004", balance: -1 }), acct({ id: "acct-0005", promo: "5" }), null] });
  assert.deepEqual(s, { accounts: [good] });
  assert.equal(cleanAccount(acct({ bank: "__proto__", other: "X" })).bank, "other");
  assert.equal(cleanAccount(acct({ plan: "constructor" })).plan, "nonreg");
  assert.equal(cleanAccount(acct({ bank: "other", other: " " })), null);
  for (const bad of [null, 1, "x", [], { accounts: {} }]) assert.deepEqual(sanitize(bad), { accounts: [] });
  assert.equal(sanitize({ accounts: Array.from({ length: 500 }, (_, i) => acct({ id: `acct-${1000 + i}` })) }).accounts.length, 100);
});

test("shell: every script is cached offline, CSP copies agree, no unsafe sinks", () => {
  const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  const sw = read("sw.js"), js = fs.readdirSync(new URL("../js/", import.meta.url));
  for (const f of js) assert.ok(sw.includes(`"js/${f}"`), `sw.js is missing js/${f}`);
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(read("index.html"))[1];
  const hdr = [...read("_headers").matchAll(/Content-Security-Policy: (.+)/g)].map((m) => m[1]);
  assert.deepEqual(hdr, [`${csp}; frame-ancestors 'none'`, `${csp}; frame-ancestors 'none'`]);
  assert.ok(csp.includes("connect-src 'none'"));
  for (const f of js) assert.ok(!/\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write|\beval\(|\bfetch\(/.test(read(`js/${f}`)), f);
});
