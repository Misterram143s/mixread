# MixRead

Read BNB Chain without showing your IP. Every RPC call leaves the page through the Nym mixnet, and the
app proves it: the same echo service is asked twice, once over the mixnet and once straight from the
browser, and the two source addresses are shown side by side.

Built for the Nym track of the BNB Chain Privacy Hackathon (Network Privacy for Wallets, Apps and Agents).

## What it does

- Reads an address: latest block, gas price, BNB balance, and a BEP-20 token balance.
- Routes every one of those calls through the Nym mixnet with `@nymproject/mix-fetch`.
- Blocks the direct path twice: a leak guard rejects a direct fetch in the page, and a Content Security
  Policy with no RPC host in `connect-src` makes the browser refuse the connection even if the guard is
  circumvented.
- Shows a live routing log and builds the routing report in the page, ready to copy.
- Needs no account, no wallet, no API key, no gas. Public BSC RPC only.

## Why it matters

A wallet or dashboard that reads BNB Chain normally tells its RPC provider, and anyone watching that
provider, three things at once: which IP is asking, which addresses it cares about, and when. That is a
link between a person and their money that never has to exist. Routing the reads through the mixnet
breaks the link between the requester and the request. The queries themselves still work; they just stop
arriving from an address that identifies you.

## Run it

```bash
npm install
npm run dev          # local dev server
npm run build        # static build in dist/
npm run preview      # serve the build
npm run report       # measured routing report, writes docs/ROUTING-REPORT.md
node scripts/e2e.mjs # headless pass over the built app (needs Chrome and a server on :4173)
```

## How the proof works

1. **Outbound flows.** Every destination the app contacts is listed in `docs/ROUTING-REPORT.md` and marked
   mixnet or clearnet. Two clearnet flows belong to the tunnel itself: Nym topology discovery and the
   entry gateway connection. There are no clearnet RPC flows.
2. **Source IP.** `https://api.ipify.org` (with two fallbacks) is asked over both paths. Different answers
   mean the request did not leave from this machine's address.
3. **Bypass check.** In Node, a subscriber on `net.client.socket` records every new TCP socket by phase, so
   a request that skipped the mixnet shows up as a socket during the app phase. In the browser, the leak
   guard throws and the CSP blocks; the app has a button that demonstrates both.
4. **Latency.** Medians of three runs for four real BSC calls, mixnet against direct.

Measured on 2026-12-30 (see `docs/ROUTING-REPORT.md`): tunnel setup 7.0 s, mixnet calls 509 to 905 ms
against 65 to 71 ms direct, source IP 128.127.180.251 through the mixnet against 35.85.222.219 direct,
zero bypass sockets.

## What is not private

Read `docs/PRIVACY-MODEL.md`. In short: the entry gateway learns your IP but not what you ask for, the
exit gateway learns the destination but not your IP, and the RPC provider still sees the query itself.
This protects network metadata, not onchain data. It is not a mixer and it does not hide transactions.

## Stack

Vanilla JavaScript, Vite, `@nymproject/mix-fetch` 3.1.2. No framework, no analytics, no backend.

## License

MIT
