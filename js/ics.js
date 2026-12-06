// Calendar export (RFC 5545). Each reminder is its own 9:00 event instead of an
// alarm on the end date, because some calendars drop alarms when importing a
// file. Times are "floating", so 9:00 means 9:00 wherever the phone is.
// Balances are never written to the file: calendars sync to other services.

import { addDays } from "./dates.js";

export const LEADS = [7, 1];

const esc = (s) => String(s).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/;/g, "\;").replace(/,/g, "\\,");

/** Fold to 75 octets per line without splitting a character. */
export function fold(line) {
  const te = new TextEncoder();
  let out = "", n = 0;
  for (const ch of line) {
    const w = te.encode(ch).length;
    if (n + w > 75) { out += "\r\n "; n = 1; }
    out += ch; n += w;
  }
  return out;
}

/** Reminders still ahead of `day` (or on it) for one account. */
export const reminders = (a, day) => LEADS.map((lead) => ({ lead, date: addDays(a.end, -lead) })).filter((r) => r.date >= day);

export function buildIcs(accounts, day, label, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PromoCliff//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  let count = 0;
  for (const a of accounts) {
    for (const r of reminders(a, day)) {
      const d = r.date.replace(/-/g, "");
      const when = r.lead === 1 ? "tomorrow" : `in ${r.lead} days`;
      const what = a.kind === "gic" ? "GIC matures" : "promo rate ends";
      const text = a.kind === "gic"
        ? `Matures on ${a.end}. It pays ${a.promo.toFixed(2)}% until then. Check the renewal instructions so it doesn't roll over at a rate you didn't pick.`
        : `Last day at ${a.promo.toFixed(2)}% is ${a.end}. After that it pays ${a.after.toFixed(2)}%. Open PromoCliff to compare where to move the money.`;
      lines.push("BEGIN:VEVENT", `UID:${a.id}-${r.lead}d@promocliff`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(now.getTime() / 1000) % 2000000000}`,
        `DTSTART:${d}T090000`, `DTEND:${d}T091500`,
        `SUMMARY:${esc(`${label(a)}: ${what} ${when}`)}`, `DESCRIPTION:${esc(text)}`,
        "TRANSP:TRANSPARENT", "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(`${label(a)}: ${what} ${when}`)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
      count++;
    }
  }
  lines.push("END:VCALENDAR");
  return { text: lines.map(fold).join("\r\n") + "\r\n", count };
}
