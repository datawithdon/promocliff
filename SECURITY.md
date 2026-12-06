# Security

PromoCliff is a static site with no backend, accounts, cookies or analytics.

- **Your accounts stay on the device**, in `localStorage`. The Content-Security-Policy sets `connect-src 'none'`, so the page can't make background requests. There are no third-party scripts, fonts or images.
- **Links to banks** open in a new tab with no referrer and no opener.
- **No HTML injection sinks.** All text is rendered with `textContent`, and Trusted Types are enforced where the browser supports them.
- **Backups are untrusted.** `js/store.js` rebuilds every account field by field with type, range and length checks. Files over 1 MB are refused.
- **Calendar files** escape user text so a nickname can't add events, and never contain balances.
- The app refuses to run inside a frame.

## Known limits

- **Data is stored unencrypted.** Anyone with access to the browser profile can read it. Don't enter account numbers.
- **Shared origin.** GitHub Pages serves every `datawithdon.github.io/*` project from one browser origin, so a bug in another app there could read PromoCliff's data. Self-host on your own domain for isolation.
- **GitHub Pages can't send custom HTTP headers.** The `_headers` file adds them on hosts that support it, such as Cloudflare Pages.
- **Calendar reminders** go wherever your calendar syncs. They include the bank name, nickname, rates and dates.

## Reporting

Please open a private security advisory on the GitHub repository rather than a public issue.
