// Feasibility check: can the Nym mixnet carry BSC RPC traffic from this machine?
import { setupMixTunnel, mixFetch, disconnectMixTunnel } from '@nymproject/mix-fetch';

const RPC = 'https://bsc-dataseed.bnbchain.org';
const ECHOES = ['https://api.ipify.org', 'https://icanhazip.com', 'https://checkip.amazonaws.com'];

const isIp = (s) => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) || /^[0-9a-f]*:[0-9a-f:.]+$/i.test(s);

async function sourceIp(fetchFn) {
  for (const url of ECHOES) {
    try {
      const res = await fetchFn(url, { signal: AbortSignal.timeout(40000) });
      const ip = (await res.text()).trim();
      if (isIp(ip)) return { ip, via: url };
    } catch (e) {
      console.log(`  echo ${url} failed: ${e.message}`);
    }
  }
  return { ip: null, via: null };
}

const t0 = Date.now();
await setupMixTunnel();
const setupMs = Date.now() - t0;
console.log(`tunnel ready in ${setupMs} ms`);

const mixed = await sourceIp(mixFetch);
const direct = await sourceIp(fetch);
console.log('mixnet source ip:', mixed.ip, `(${mixed.via})`);
console.log('direct source ip:', direct.ip, `(${direct.via})`);
console.log('differ:', mixed.ip && direct.ip && mixed.ip !== direct.ip);

for (const method of ['eth_blockNumber', 'eth_gasPrice']) {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: [] });
  const t = Date.now();
  const res = await mixFetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(60000) });
  const json = await res.json();
  console.log(`${method}: ${Date.now() - t} ms ->`, JSON.stringify(json.result || json.error));
}

await disconnectMixTunnel();
process.exit(0);
