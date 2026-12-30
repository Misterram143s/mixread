# Routing report: MixRead

Measured 2026-12-30T01:45:02.884Z on Node v22.24.0. Every mixnet number below is a real
round trip to BNB Chain, not an estimate. Re-run with `node scripts/routing-report.mjs`.

## 1. Outbound flows

| Flow | Route | Reason it is not on the mixnet |
| --- | --- | --- |
| Nym topology and exit discovery (`validator.nymtech.net`) | clearnet | The tunnel has to learn the network before it can send anything into it. |
| Entry gateway connection (WebSocket, port 9001) | clearnet | This carries the mixnet packets. The gateway sees my IP, not my destinations. |
| eth_blockNumber | mixnet | |
| eth_gasPrice | mixnet | |
| eth_getBalance | mixnet | |
| eth_call balanceOf | mixnet | |
| Source-IP echo service | mixnet and clearnet | One direct call is the baseline the proof is measured against. |
| Direct RPC baseline in the latency test | clearnet | Deliberate: it is the comparison arm. It runs in a marked baseline phase. |

In the browser build there are no direct RPC flows at all: the leak guard rejects them and the
Content Security Policy has no RPC host in `connect-src`, so the browser refuses the connection.

## 2. Source IP seen by an echo service

| Path | Address |
| --- | --- |
| Mixnet | 128.127.180.251 |
| Direct | 35.85.222.219 |

Result: PASS. The two addresses differ, so the request did not leave from my own address.

## 3. Bypass check

Mechanism: a subscriber on the Node `net.client.socket` diagnostics channel records every new
TCP client socket, tagged with the phase it opened in. Tunnel setup is allowed its sockets;
anything opened while the app runs is a request that went around the mixnet.

Sockets opened during the app phase: **0**. Result: PASS.

Limits of this check: it sees new TCP connections only, so a reused keep-alive socket, a UDP
flow or a worker thread would not show. The browser build carries the stronger pair: the leak
guard rejects a direct fetch, and the CSP refuses the connection even when the guard is bypassed.

## 4. Latency

Median of 3 runs each, in milliseconds.

| Flow | Mixnet | Direct | Slowdown |
| --- | --- | --- | --- |
| eth_blockNumber | 640 | 71 | 9.0x |
| eth_gasPrice | 553 | 65 | 8.5x |
| eth_getBalance | 509 | 69 | 7.4x |
| eth_call balanceOf | 905 | 69 | 13.1x |

Tunnel setup: 7014 ms, once per process or page load.

The first call after setup carries a DNS lookup, a TCP connection and a TLS handshake through
the mixnet, so it is the slowest. Later calls to the same host are much faster.

## Checklist

- [x] Every outbound flow named and marked mixnet or clearnet, with a reason for each clearnet one
- [x] Source IP compared across both paths (PASS)
- [x] Bypass check that fails loudly (PASS in Node, guard plus CSP in the browser)
- [x] Latency medians for four real flows, mixnet and direct
- [x] No private key, wallet address or personal IP in this report
