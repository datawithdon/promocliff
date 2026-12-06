# PromoCliff

Know before your promo savings rate drops. PromoCliff tracks when Canadian promo savings rates and GICs end, puts reminders in your calendar, and compares where the money could go next.

**Use it:** https://datawithdon.github.io/promocliff/

## What it does

- **Countdown.** Enter each account's balance, rate, rate after the promo and end date. You see the days left and roughly how much interest you'd lose every 30 days by doing nothing.
- **Calendar reminders.** Export an `.ics` file with events at 9:00, 7 days and 1 day before the end. A static page can't alert you while it's closed, so your calendar does it. Balances are never written to the file.
- **Where to move it.** Ranks the listed accounts by estimated interest over 3, 6 or 12 months. It accounts for promo length, balance caps and minimums, TFSA/RRSP eligibility, and new-client offers at banks you already use. If an offer closes before your current promo ends, it counts only the promo days you'd have left.
- **Rates table.** A dated snapshot with a source link for each entry.

Everything runs in the browser. There are no accounts, bank logins, analytics or uploads. See [SECURITY.md](SECURITY.md).

## Limits

- **Rates aren't live.** They were read on each institution's own site on the date shown in the app. The app warns you once they're more than 30 days old, and hides offers past their deadline.
- **Not the whole market.** BMO and CIBC have no listed offers because their sites refused automated reading. Scotiabank's welcome bonus is missing because its rate wasn't shown on the pages read.
- **Estimates are simple interest before tax**, with a constant balance. Tiered regular rates use the lowest tier.
- This isn't financial advice. Confirm the terms with the bank before you move money.

## Updating the rates

All figures are in [js/offers.js](js/offers.js). Re-read each `url`, edit the entry, set `CHECKED` to today, bump `CACHE` in `sw.js`, and run the tests.

## Development

No dependencies and no build step. Needs Node 20+ for the tests.

```sh
npm test
npm start   # http://127.0.0.1:8000
```

| File | Purpose |
| --- | --- |
| `js/offers.js` | Rates, terms and source links |
| `js/calc.js` | Interest estimates and ranking |
| `js/ics.js` | Calendar export |
| `js/store.js` | Saving and validating accounts |
| `js/app.js` | Interface |

## License

MIT
