// Savings rates read on each institution's own website on the CHECKED date.
// There is no live feed. To refresh: re-read every `url`, edit the figures,
// change CHECKED, bump CACHE in sw.js and run `npm test`.
//
// promo  total annual % during the promo (regular rate included), or null
// days   promo length, or the term for a GIC
// base   annual % outside the promo (the lowest tier when the rate is tiered)
// cap    most dollars that earn the promo rate, or null
// min    dollars needed for the listed rate, or 0
// closes last day to open the account, or null when there's no deadline
// plans  which of the user's account types can use it

export const CHECKED = "2026-12-06";
export const STALE_DAYS = 30;

export const BANKS = {
  bmo: "BMO", cibc: "CIBC", eq: "EQ Bank", neo: "Neo Financial", oaken: "Oaken Financial", rbc: "RBC",
  scotia: "Scotiabank", simplii: "Simplii Financial", tangerine: "Tangerine", td: "TD", wealthsimple: "Wealthsimple",
};

const REG = ["tfsa", "rrsp"];

export const OFFERS = [
  { id: "simplii-hisa", bank: "simplii", name: "High Interest Savings Account", kind: "promo", plans: ["nonreg"],
    promo: 5.00, days: 153, base: 0.30, cap: 100000, min: 0, closes: "2027-01-31", newOnly: true,
    note: "New clients. The regular rate is tiered; 0.30% applies up to $50,000.",
    url: "https://www.simplii.com/en/special-offers/high-interest-savings-account.html" },
  { id: "tangerine-reg", bank: "tangerine", name: "TFSA or RRSP Savings Account", kind: "promo", plans: REG,
    promo: 5.00, days: 153, base: 0.30, cap: 1000000, min: 0, closes: "2027-03-31", newOnly: true,
    note: "New clients. Open the account within 60 days of getting a client number. The 153 days start with your first eligible Tangerine savings account.",
    url: "https://www.tangerine.ca/en/rates/savings-account-rates" },
  { id: "rbc-esavings", bank: "rbc", name: "High Interest eSavings", kind: "promo", plans: ["nonreg"],
    promo: 4.70, days: 90, base: 0.65, cap: 1000000, min: 0, closes: "2026-12-08", newOnly: true,
    note: "First RBC High Interest eSavings account only. The offer closes at 3 PM EST on the deadline.",
    url: "https://www.rbcroyalbank.com/bank-accounts/savings-accounts/high-interest-savings-account.html" },
  { id: "td-epremium", bank: "td", name: "ePremium Savings Account", kind: "promo", plans: ["nonreg"],
    promo: 4.55, days: 90, base: 0.55, cap: 1000000, min: 10000, closes: "2027-01-29", newOnly: true,
    note: "4.00% bonus on top of the 0.55% posted rate, which needs $10,000 or more. Not for anyone who already had a TD savings account on Nov 2, 2026, or closed one since Nov 3, 2025.",
    url: "https://www.td.com/ca/en/personal-banking/new-bank-account-offers-promotions/savings-offer" },
  { id: "tangerine-sav", bank: "tangerine", name: "Savings Account", kind: "promo", plans: ["nonreg"],
    promo: 4.50, days: 153, base: 0.30, cap: 1000000, min: 0, closes: "2027-03-31", newOnly: true,
    note: "New clients. Open the account within 60 days of getting a client number. The 153 days start with your first eligible Tangerine savings account.",
    url: "https://www.tangerine.ca/en/offers/savings-account-promo" },
  { id: "td-tfsa", bank: "td", name: "High Interest TFSA Savings Account", kind: "promo", plans: ["tfsa"],
    promo: 4.30, days: 90, base: 0.30, cap: 1000000, min: 0, closes: "2027-01-29", newOnly: true,
    note: "4.00% bonus on top of the 0.30% posted rate. Not for anyone who already had this TD account on Nov 2, 2026, or closed one since Nov 3, 2025.",
    url: "https://www.td.com/ca/en/personal-banking/new-bank-account-offers-promotions/savings-offer" },

  { id: "oaken-sav", bank: "oaken", name: "Savings Account", kind: "everyday", plans: ["nonreg", ...REG],
    promo: null, days: 0, base: 3.00, cap: null, min: 0, closes: null, newOnly: false,
    note: "No promo to expire. Same rate on TFSA and RRSP savings.", url: "https://www.oaken.com/en/rates" },
  { id: "eq-notice30", bank: "eq", name: "30 Day Notice Savings Account", kind: "everyday", plans: ["nonreg"],
    promo: null, days: 0, base: 3.00, cap: null, min: 0, closes: null, newOnly: false,
    note: "Withdrawals need 30 days' notice.", url: "https://www.eqbank.ca/rates" },
  { id: "neo-sav", bank: "neo", name: "Savings account", kind: "everyday", plans: ["nonreg"],
    promo: null, days: 0, base: 2.25, cap: 200000, min: 0, closes: null, newOnly: false,
    note: "Rate on the Essentials membership. Other memberships pay up to 3%; fees run from $0 to $14.99 a month. Balance limit $200,000.",
    url: "https://www.neofinancial.com/accounts/interest-rates" },
  { id: "eq-reg", bank: "eq", name: "TFSA or RRSP Cash Savings", kind: "everyday", plans: REG,
    promo: null, days: 0, base: 1.75, cap: null, min: 0, closes: null, newOnly: false,
    note: "No promo to expire.", url: "https://www.eqbank.ca/rates" },
  { id: "eq-personal", bank: "eq", name: "Personal Account", kind: "everyday", plans: ["nonreg"],
    promo: null, days: 0, base: 1.50, cap: null, min: 0, closes: null, newOnly: false,
    note: "3.00% if you set up at least $2,000 a month in recurring direct deposits.", url: "https://www.eqbank.ca/rates" },
  { id: "wealthsimple-cash", bank: "wealthsimple", name: "Chequing account", kind: "everyday", plans: ["nonreg"],
    promo: null, days: 0, base: 1.25, cap: null, min: 0, closes: null, newOnly: false,
    note: "Core client rate. Higher with a $2,000 direct deposit or $100,000+ in assets.", url: "https://www.wealthsimple.com/en-ca/chequing" },
  { id: "scotia-momentum", bank: "scotia", name: "MomentumPLUS Savings", kind: "everyday", plans: ["nonreg"],
    promo: null, days: 0, base: 0.40, cap: null, min: 0, closes: null, newOnly: false,
    note: "Up to 0.70% if you leave the money for 360 days. A welcome bonus also exists, but its rate wasn't shown on the pages we read.",
    url: "https://www.scotiabank.com/ca/en/personal/rates-prices/savings-account-rates.html" },

  { id: "oaken-gic1", bank: "oaken", name: "1-year GIC", kind: "gic", plans: ["nonreg", ...REG],
    promo: 3.80, days: 365, base: 0, cap: null, min: 100, closes: null, newOnly: false,
    note: "Locked in for the year. $100 minimum online.", url: "https://www.oaken.com/en/rates" },
  { id: "eq-gic1", bank: "eq", name: "1-year GIC", kind: "gic", plans: ["nonreg", ...REG],
    promo: 3.70, days: 365, base: 0, cap: null, min: 0, closes: null, newOnly: false,
    note: "Check the early-withdrawal terms before you buy.", url: "https://www.eqbank.ca/rates" },
];

export const bankName = (id) => (Object.hasOwn(BANKS, id) ? BANKS[id] : "");
export const isOpen = (offer, day) => !offer.closes || offer.closes >= day;
