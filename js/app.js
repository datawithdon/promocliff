import "./tt.js"; // first: Trusted Types policy
import { h, svg, clear } from "./dom.js";
import { today, isDate, lastDay, daysBetween } from "./dates.js";
import { BANKS, OFFERS, CHECKED, STALE_DAYS, bankName, isOpen } from "./offers.js";
import { status, monthlyDrop, suggest, moveDay } from "./calc.js";
import { buildIcs } from "./ics.js";
import * as store from "./store.js";

// Refuse to run inside a frame: GitHub Pages can't send X-Frame-Options.
if (window.top !== window.self) {
  document.documentElement.replaceChildren();
  throw new Error("PromoCliff will not run inside a frame.");
}

const view = document.getElementById("view");
const toastEl = document.getElementById("toast");
let state = store.load();
let horizon = 182;

const put = (...kids) => view.append(...kids.flat(Infinity).filter(Boolean));
const CAD = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
const money = (n) => CAD.format(n);
const rate = (n) => `${n.toFixed(2)}%`;
const date = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const bankLabel = (a) => (a.bank === "other" ? a.other : bankName(a.bank));
const label = (a) => (a.nick ? `${bankLabel(a)} (${a.nick})` : bankLabel(a));
const link = (o) => h("a", { href: o.url, target: "_blank", rel: "noopener noreferrer" }, `${bankName(o.bank)} ${o.name}`);

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.add("hidden"), 4000);
}
function persist() {
  if (store.save(state)) return true;
  toast("Couldn't save: browser storage is full or blocked.");
  return false;
}
function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h("a", { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ---------- Router ----------
const ROUTES = { accounts: renderAccounts, add: renderForm, edit: renderForm, move: renderMove, rates: renderRates, data: renderData };
function route() {
  const m = /^#\/([a-z]+)(?:\/([a-z0-9-]{1,40}))?$/.exec(location.hash) || [];
  const name = Object.hasOwn(ROUTES, m[1] || "") ? m[1] : "accounts";
  const tab = name === "rates" || name === "data" ? name : "accounts";
  document.querySelectorAll("nav a").forEach((a) => a.setAttribute("aria-current", a.dataset.view === tab ? "page" : "false"));
  clear(view);
  ROUTES[name](m[2]);
  window.scrollTo(0, 0);
  view.focus({ preventScroll: true });
}
const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
window.addEventListener("hashchange", route);

// ---------- Accounts ----------
function exportCalendar(accounts) {
  const { text, count } = buildIcs(accounts, today(), label);
  if (!count) return toast("No reminders left to add. The 7-day and 1-day dates have passed.");
  download("promocliff-reminders.ics", "text/calendar;charset=utf-8", text);
  toast(`${count} reminder${count === 1 ? "" : "s"} saved. Open the file to add ${count === 1 ? "it" : "them"} to your calendar.`);
}

/** The rate as a line that drops on the end date, with a dot for today. */
function cliff(a, left) {
  const W = 320, edge = 220, hi = 18, lo = a.after < a.promo ? 48 : 18;
  const x = left >= 0 ? edge - Math.min(1, left / 150) * (edge - 10) : edge + Math.min(1, -left / 60) * (W - edge - 10);
  return svg("svg", { class: "cliff", viewBox: `0 0 ${W} 64`, preserveAspectRatio: "xMinYMid meet", role: "img", "aria-label": `${rate(a.promo)} until ${date(a.end)}, then ${rate(a.after)}` },
    svg("path", { class: "ln", d: `M4 ${hi} H${edge} V${lo} H${W - 4}` }),
    svg("line", { class: "end", x1: edge, x2: edge, y1: 4, y2: 60 }),
    svg("circle", { class: "dot", cx: x, cy: left >= 0 ? hi : lo, r: 5 }),
    svg("text", { x: 4, y: 36 }, rate(a.promo)),
    svg("text", { x: edge + 8, y: lo - 8 }, a.kind === "gic" ? "matures" : rate(a.after)));
}

function leftText(a, s) {
  if (s.left < 0) return a.kind === "gic" ? "Matured" : "Ended";
  if (s.left === 0) return a.kind === "gic" ? "Matures today" : "Last day";
  return `${s.left} day${s.left === 1 ? "" : "s"} left`;
}

function accountCard(a) {
  const s = status(a, today());
  const drop = monthlyDrop(a);
  const gic = a.kind === "gic";
  return h("section", { class: `card ${s.level}` },
    h("div", { class: "top" },
      h("div", {}, h("h2", {}, label(a)), h("div", { class: "muted small" }, `${gic ? "GIC" : "Savings"}, ${store.PLANS[a.plan]}, ${money(a.balance)}`)),
      h("div", { class: "left" }, leftText(a, s))),
    cliff(a, s.left),
    h("p", { class: "small" }, gic
      ? `${s.left < 0 ? "Matured" : "Matures"} ${date(a.end)} at ${rate(a.promo)}.`
      : `${s.left < 0 ? "Last promo day was" : "Last day at the promo rate is"} ${date(a.end)}.`,
      drop > 0.5 ? ` At ${rate(a.after)} you'd earn about ${money(drop)} less every 30 days.` : ""),
    h("div", { class: "row" },
      h("a", { class: "btn", href: `#/move/${a.id}` }, "Where to move it"),
      h("button", { class: "btn ghost", type: "button", onclick: () => exportCalendar([a]) }, "Add to calendar"),
      h("a", { class: "btn ghost", href: `#/edit/${a.id}` }, "Edit")));
}

function renderAccounts() {
  if (!state.accounts.length) {
    put(h("h1", {}, "Know before your promo rate drops"),
      h("p", {}, "Add each promo savings account or GIC with its rate and end date. PromoCliff counts down, gives you calendar reminders 7 days and 1 day before the end, and compares where the money could go next."),
      h("p", { class: "muted" }, "Your accounts stay in this browser. There's no sign-up and no bank login."),
      h("div", { class: "row" }, h("a", { class: "btn", href: "#/add" }, "Add an account"), h("a", { class: "btn ghost", href: "#/rates" }, "See current rates")));
    return;
  }
  const list = [...state.accounts].sort((a, b) => (a.end < b.end ? -1 : a.end > b.end ? 1 : 0));
  put(h("h1", {}, "Your accounts"),
    h("div", { class: "row" },
      h("a", { class: "btn", href: "#/add" }, "Add an account"),
      h("button", { class: "btn ghost", type: "button", onclick: () => exportCalendar(list) }, "Add all reminders to calendar")),
    list.map(accountCard),
    h("p", { class: "muted small" }, "PromoCliff can't alert you while it's closed, so the reminders live in your calendar. If you change an end date, export again and remove the old reminders if your calendar keeps both."));
}

// ---------- Add / edit ----------
const options = (map, sel) => Object.entries(map).map(([v, t]) => h("option", { value: v, selected: v === sel }, t));

function renderForm(id) {
  const old = id ? state.accounts.find((a) => a.id === id) : null;
  if (id && !old) return go("#/accounts");
  const v = old || { bank: "", other: "", nick: "", kind: "savings", plan: "nonreg", balance: "", promo: "", after: "", end: "" };
  const bank = h("select", { required: true }, h("option", { value: "" }, "Choose…"), options({ ...BANKS, other: "Other" }, v.bank));
  const other = h("input", { type: "text", maxlength: 40, value: v.other });
  const otherWrap = h("label", {}, "Bank name", other);
  const kind = h("select", {}, options(store.KINDS, v.kind));
  const plan = h("select", {}, options(store.PLANS, v.plan));
  const nick = h("input", { type: "text", maxlength: 40, value: v.nick, autocomplete: "off" });
  const n = (val, max) => h("input", { type: "number", inputmode: "decimal", min: 0, max, step: "0.01", required: true, value: val });
  const balance = n(v.balance, 1e8), promo = n(v.promo, 25), after = n(v.after, 25);
  const end = h("input", { type: "date", required: true, min: "2000-01-01", max: "2100-12-31", value: v.end });
  const start = h("input", { type: "date" });
  const days = h("input", { type: "number", min: 1, max: 4000, step: 1, inputmode: "numeric" });
  const afterText = h("span", {}), endText = h("span", {}), err = h("p", { class: "error", role: "alert" });
  const sync = () => {
    otherWrap.classList.toggle("hidden", bank.value !== "other");
    other.required = bank.value === "other";
    const gic = kind.value === "gic";
    afterText.textContent = gic ? "Rate if you do nothing (%)" : "Rate after the promo (%)";
    endText.textContent = gic ? "Maturity date" : "Last day at the promo rate";
  };
  const calcEnd = () => {
    const d = Number(days.value);
    if (isDate(start.value) && Number.isInteger(d) && d >= 1 && d <= 4000) end.value = lastDay(start.value, d);
  };
  bank.addEventListener("change", sync); kind.addEventListener("change", sync);
  start.addEventListener("input", calcEnd); days.addEventListener("input", calcEnd);
  sync();

  const submit = (e) => {
    e.preventDefault();
    const a = store.cleanAccount({ id: old ? old.id : crypto.randomUUID(), bank: bank.value, other: other.value, nick: nick.value, kind: kind.value, plan: plan.value,
      balance: balance.valueAsNumber, promo: promo.valueAsNumber, after: after.valueAsNumber, end: end.value });
    if (!a) { err.textContent = "Check the bank name, amounts and end date."; return; }
    if (!old && state.accounts.length >= store.MAX_ACCOUNTS) { err.textContent = `PromoCliff holds up to ${store.MAX_ACCOUNTS} accounts.`; return; }
    state.accounts = old ? state.accounts.map((x) => (x.id === a.id ? a : x)) : [...state.accounts, a];
    if (persist()) toast(old ? "Saved." : "Account added. Add its reminders to your calendar next.");
    go("#/accounts");
  };
  const remove = () => {
    if (!confirm(`Delete ${label(old)}? Calendar reminders you already added stay in your calendar.`)) return;
    state.accounts = state.accounts.filter((x) => x.id !== old.id);
    persist(); go("#/accounts");
  };
  put(h("h1", {}, old ? "Edit account" : "Add an account"),
    h("form", { onsubmit: submit },
      h("div", { class: "fields" },
        h("label", {}, "Bank", bank), otherWrap,
        h("label", {}, "Type", kind), h("label", {}, "Account type", plan),
        h("label", {}, "Balance ($)", balance),
        h("label", {}, "Rate now (%)", promo, h("span", { class: "hint" }, "The total, with any bonus included.")),
        h("label", {}, afterText, after, h("span", { class: "hint" }, "The bank's regular posted rate. Enter 0 if it stops earning.")),
        h("label", {}, endText, end),
        h("label", {}, "Nickname (optional)", nick, h("span", { class: "hint" }, "Appears in calendar reminders. Don't use account numbers."))),
      h("details", {}, h("summary", {}, "Work out the end date from the start"),
        h("div", { class: "fields" },
          h("label", {}, "Promo started", start),
          h("label", {}, "Length in days", days, h("span", { class: "hint" }, "The start day counts as day 1. Check the date against your bank's terms.")))),
      err,
      h("div", { class: "row" },
        h("button", { class: "btn", type: "submit" }, old ? "Save" : "Add account"),
        h("a", { class: "btn ghost", href: "#/accounts" }, "Cancel"),
        old ? h("button", { class: "btn danger", type: "button", onclick: remove }, "Delete") : null)));
}

// ---------- Where to move it ----------
function staleNotice() {
  const age = daysBetween(CHECKED, today());
  return age > STALE_DAYS ? h("p", { class: "notice" }, `These rates were last checked ${age} days ago, so some have probably changed. Confirm each one on the bank's site.`) : null;
}

function renderMove(id) {
  const a = state.accounts.find((x) => x.id === id);
  if (!a) return go("#/accounts");
  const pick = h("select", {}, options({ 91: "3 months", 182: "6 months", 365: "12 months" }, String(horizon)));
  pick.addEventListener("change", () => { horizon = Number(pick.value); route(); });
  const list = suggest(a, state.accounts, today(), horizon);
  const heldNew = OFFERS.some((o) => o.newOnly && isOpen(o, today()) && o.plans.includes(a.plan) && state.accounts.some((x) => x.bank === o.bank));
  put(h("h1", {}, `Where to move ${label(a)}`),
    h("p", {}, `Estimated interest on ${money(a.balance)} from ${date(moveDay(a, today()))}, compared with leaving it at ${rate(a.after)}.`),
    h("label", { class: "inline" }, "Compare over", pick),
    staleNotice(),
    a.plan !== "nonreg" ? h("p", { class: "notice" }, `Ask the new bank for a direct ${store.PLANS[a.plan]} transfer. Withdrawing it yourself can cost you contribution room${a.plan === "rrsp" ? " and is taxed" : " until next year"}. Your current bank may charge a transfer fee.`) : null,
    list.length ? h("div", { class: "table-wrap" }, h("table", {},
      h("thead", {}, h("tr", {}, h("th", {}, "Account"), h("th", { class: "num" }, "Rate"), h("th", { class: "num" }, "Interest"), h("th", { class: "num" }, "More than staying"))),
      h("tbody", {}, list.map((s) => h("tr", {},
        h("td", {}, link(s.offer),
          h("div", { class: "muted small" }, s.offer.note),
          s.openBy ? h("div", { class: "small strong" }, `Open by ${date(s.openBy)}, before your current rate ends. That leaves ${s.promoDays} promo days for this money.`) : null),
        h("td", { class: "num", "data-label": "Rate" }, s.offer.promo !== null && s.promoDays > 0 ? `${rate(s.offer.promo)} for ${s.promoDays} days` : rate(s.offer.base)),
        h("td", { class: "num", "data-label": "Interest" }, money(s.total)),
        h("td", { class: "num strong good", "data-label": "Extra" }, `+${money(s.gain)}`))))))
      : h("p", { class: "empty" }, a.balance ? "Nothing on the list beats leaving it where it is." : "Add a balance to compare."),
    heldNew ? h("p", { class: "muted small" }, "New-client offers from banks already in your list are left out.") : null,
    h("p", { class: "muted small" }, `Simple interest before tax, with no deposits or withdrawals. Rates checked ${date(CHECKED)}. You may not qualify if you've been a client before, and some accounts aren't offered in every province.`),
    h("div", { class: "row" }, h("a", { class: "btn ghost", href: "#/accounts" }, "Back to accounts")));
}

// ---------- Rates ----------
function rateTable(list, head, cells) {
  return h("div", { class: "table-wrap" }, h("table", {},
    h("thead", {}, h("tr", {}, h("th", {}, "Account"), head.map((t) => h("th", { class: "num" }, t)))),
    h("tbody", {}, list.map((o) => h("tr", {}, h("td", {}, link(o), h("div", { class: "muted small" }, o.note)),
      cells(o).map((c, i) => h("td", { class: "num", "data-label": head[i] }, c)))))));
}
function renderRates() {
  const day = today();
  const open = OFFERS.filter((o) => isOpen(o, day));
  const of = (k) => open.filter((o) => o.kind === k).sort((a, b) => (b.promo ?? b.base) - (a.promo ?? a.base));
  const promos = of("promo");
  put(h("h1", {}, "Current rates"),
    h("p", {}, `Read on each institution's own site on ${date(CHECKED)}. It's a snapshot of a few institutions, not a live feed or the whole market. BMO and CIBC are missing because their sites couldn't be read.`),
    staleNotice(),
    h("section", { class: "sec" }, h("h2", {}, "Promo rates"),
      promos.length ? rateTable(promos, ["Promo", "Length", "After", "Up to", "Open by"], (o) => [rate(o.promo), `${o.days} days`, rate(o.base), money(o.cap), date(o.closes)])
        : h("p", { class: "empty" }, "Every promo on this list has closed.")),
    h("section", { class: "sec" }, h("h2", {}, "Everyday rates"), rateTable(of("everyday"), ["Rate"], (o) => [rate(o.base)])),
    h("section", { class: "sec" }, h("h2", {}, "1-year GICs"), rateTable(of("gic"), ["Rate"], (o) => [rate(o.promo)])));
}

// ---------- Data ----------
function renderData() {
  const file = h("input", { type: "file", accept: ".json,application/json", class: "visually-hidden", id: "restore" });
  file.addEventListener("change", async () => {
    const f = file.files[0];
    file.value = "";
    if (!f) return;
    if (f.size > 1024 * 1024) return toast("That file is too big to be a PromoCliff backup.");
    let next;
    try { next = store.sanitize(JSON.parse(await f.text())); } catch { return toast("That isn't a PromoCliff backup."); }
    if (!next.accounts.length) return toast("No accounts found in that file.");
    if (state.accounts.length && !confirm(`Replace your ${state.accounts.length} saved account(s) with ${next.accounts.length} from the backup?`)) return;
    state = next;
    if (persist()) toast(`Restored ${next.accounts.length} account(s).`);
    go("#/accounts");
  });
  put(h("h1", {}, "Your data"),
    h("p", {}, "Accounts are stored unencrypted in this browser. Clearing site data deletes them, so keep a backup. Anyone who can use this browser profile can see them."),
    h("div", { class: "row" },
      h("button", { class: "btn", type: "button", onclick: () => state.accounts.length ? download(`promocliff-backup-${today()}.json`, "application/json", JSON.stringify(state, null, 2)) : toast("Nothing to back up yet.") }, "Download backup"),
      h("button", { class: "btn ghost", type: "button", onclick: () => file.click() }, "Restore backup"), file,
      h("button", { class: "btn danger", type: "button", onclick: () => {
        if (!state.accounts.length) return toast("Nothing saved.");
        if (!confirm("Delete every account saved in this browser?")) return;
        if (!store.wipe()) return toast("Couldn't delete: browser storage is blocked.");
        state = { accounts: [] }; toast("Deleted."); go("#/accounts");
      } }, "Delete everything")));
}

// Another tab changed the data: reload it, unless a form is open here.
window.addEventListener("storage", (e) => {
  if (e.key !== null && e.key !== "promocliff:v1") return;
  state = store.load();
  if (!/^#\/(add|edit)/.test(location.hash)) route();
});
// Refresh the countdown when the app comes back on a new day.
let shown = today();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && shown !== today() && !/^#\/(add|edit)/.test(location.hash)) { shown = today(); route(); }
});

route();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* offline support is optional */ });
