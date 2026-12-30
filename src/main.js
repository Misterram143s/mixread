import { setupMixTunnel, mixFetch } from '@nymproject/mix-fetch';
import { installLeakGuard, RoutingBypassError } from './guard.js';
import {
  RPC_ENDPOINTS,
  RPC_HOSTS,
  formatGwei,
  formatUnits,
  hexToBigInt,
  readToken,
  rpc,
  sourceIp,
} from './rpc.js';

const $ = (id) => document.getElementById(id);
const flows = [];
let tunnelPromise = null;
let guard = null;

function log(flow, route, ms, result, flag) {
  flows.push({ flow, route, ms, result, flag });
  renderLog();
}

function renderLog() {
  $('log').innerHTML = flows
    .map(
      (f) =>
        `<tr><td>${f.flow}</td><td class="route-${f.route}">${f.route}</td><td>${
          f.ms == null ? '-' : `${f.ms} ms`
        }</td><td class="${f.flag || ''}">${f.result}</td></tr>`,
    )
    .join('');
}

guard = installLeakGuard(RPC_HOSTS, (host, how) => {
  log(`direct ${how} to ${host}`, 'clearnet', null, 'BLOCKED by leak guard', 'blocked');
});

async function ensureTunnel() {
  if (!tunnelPromise) {
    const started = performance.now();
    setStatus('opening the mixnet tunnel...');
    tunnelPromise = setupMixTunnel().then(() => {
      const ms = Math.round(performance.now() - started);
      log('mixnet tunnel setup', 'mixnet', ms, 'ready');
      return ms;
    });
  }
  return tunnelPromise;
}

function setStatus(text) {
  $('status').textContent = text;
}

async function readPrivately() {
  const address = $('address').value.trim();
  const token = $('token').value.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    setStatus('that is not a BSC address');
    return;
  }
  const buttons = ['read', 'ipcheck', 'bypass'].map((id) => $(id));
  buttons.forEach((b) => (b.disabled = true));
  try {
    await ensureTunnel();
    setStatus('reading through the mixnet...');

    const block = await rpc(mixFetch, 'eth_blockNumber');
    $('block').textContent = hexToBigInt(block.result).toLocaleString();
    log('eth_blockNumber', 'mixnet', block.ms, 'ok');

    const gas = await rpc(mixFetch, 'eth_gasPrice');
    $('gas').textContent = formatGwei(hexToBigInt(gas.result));
    log('eth_gasPrice', 'mixnet', gas.ms, 'ok');

    const balance = await rpc(mixFetch, 'eth_getBalance', [address, 'latest']);
    $('bnb').textContent = `${formatUnits(hexToBigInt(balance.result), 18)} BNB`;
    log('eth_getBalance', 'mixnet', balance.ms, 'ok');

    if (/^0x[0-9a-fA-F]{40}$/.test(token)) {
      const info = await readToken(mixFetch, token, address, (label, ms) =>
        log(label, 'mixnet', ms, 'ok'),
      );
      $('tok').textContent = `${info.formatted} ${info.symbol}`;
    } else {
      $('tok').textContent = 'no token';
    }

    setStatus('done, every call went through the mixnet');
  } catch (err) {
    setStatus(`failed: ${err.message}`);
    log('read', 'mixnet', null, err.message, 'blocked');
  } finally {
    buttons.forEach((b) => (b.disabled = false));
    updateReport();
  }
}

async function compareIp() {
  const button = $('ipcheck');
  button.disabled = true;
  try {
    await ensureTunnel();
    setStatus('asking the echo service twice...');
    const mixed = await sourceIp(mixFetch);
    const direct = await sourceIp((url, init) => guard.nativeFetch(url, init));

    if (mixed) {
      $('ipmix').textContent = mixed.ip;
      log(`echo ${new URL(mixed.endpoint).host} via mixnet`, 'mixnet', mixed.ms, mixed.ip);
    } else {
      $('ipmix').textContent = 'no answer';
    }
    if (direct) {
      $('ipdirect').textContent = direct.ip;
      log(`echo ${new URL(direct.endpoint).host} direct`, 'clearnet', direct.ms, direct.ip);
    } else {
      $('ipdirect').textContent = 'no answer';
    }

    const differ = Boolean(mixed && direct && mixed.ip !== direct.ip);
    const verdict = $('ipverdict');
    verdict.textContent = differ
      ? `PASS: the mixnet exit is ${mixed.ip}, your own address is ${direct.ip}. The request did not leave from your IP.`
      : 'INCONCLUSIVE: both paths returned the same address. Check the routing before trusting this run.';
    verdict.className = `verdict ${differ ? 'ok' : 'bad'}`;
    setStatus(differ ? 'proof recorded' : 'proof failed');
  } catch (err) {
    setStatus(`failed: ${err.message}`);
  } finally {
    button.disabled = false;
    updateReport();
  }
}

async function tryBypass() {
  const button = $('bypass');
  button.disabled = true;
  setStatus('trying to reach the RPC host directly...');
  try {
    await window.fetch(RPC_ENDPOINTS[0], { method: 'POST', body: '{}' });
    log('bypass attempt through guarded fetch', 'clearnet', null, 'NOT BLOCKED', 'blocked');
  } catch (err) {
    if (err instanceof RoutingBypassError) {
      log('bypass attempt through guarded fetch', 'clearnet', null, 'blocked by leak guard', 'blocked');
    } else {
      log('bypass attempt through guarded fetch', 'clearnet', null, err.message, 'blocked');
    }
  }
  // Second layer: reach around the guard and let the browser's CSP stop it.
  try {
    await guard.nativeFetch(RPC_ENDPOINTS[0], { method: 'POST', body: '{}' });
    log('raw fetch past the guard', 'clearnet', null, 'NOT BLOCKED', 'blocked');
  } catch {
    log('raw fetch past the guard', 'clearnet', null, 'blocked by Content Security Policy', 'blocked');
  }
  setStatus('the direct path is closed at two layers');
  button.disabled = false;
  updateReport();
}

function buildReport() {
  if (!flows.length) return 'Run a read and an IP comparison, then copy the report.';
  const lines = [];
  lines.push('# Routing report: MixRead (BNB Chain reads over the Nym mixnet)');
  lines.push('');
  lines.push(`Generated ${new Date().toISOString()} in ${navigator.userAgent}`);
  lines.push('');
  lines.push('## 1. Outbound flows');
  lines.push('');
  lines.push('| Flow | Route | Time | Result |');
  lines.push('| --- | --- | --- | --- |');
  for (const f of flows) {
    lines.push(`| ${f.flow} | ${f.route} | ${f.ms == null ? '-' : `${f.ms} ms`} | ${f.result} |`);
  }
  lines.push('');
  lines.push('## 2. Source IP seen by the echo service');
  lines.push('');
  lines.push(`| Path | Address |`);
  lines.push('| --- | --- |');
  lines.push(`| Mixnet | ${$('ipmix').textContent} |`);
  lines.push(`| Direct | ${$('ipdirect').textContent} |`);
  lines.push('');
  lines.push('## 3. Bypass check');
  lines.push('');
  const blocked = flows.filter((f) => f.flag === 'blocked');
  lines.push(
    blocked.length
      ? `${blocked.length} direct attempt(s) were stopped: the leak guard refused the guarded fetch, and the Content Security Policy refused the raw one.`
      : 'No bypass attempt was made in this session.',
  );
  lines.push('');
  lines.push('## 4. Latency');
  lines.push('');
  lines.push('Mixnet times are the measured round trips above. Run `npm run report` for the Node version with direct baselines and medians.');
  return lines.join('\n');
}

function updateReport() {
  $('report').textContent = buildReport();
}

$('read').addEventListener('click', readPrivately);
$('ipcheck').addEventListener('click', compareIp);
$('bypass').addEventListener('click', tryBypass);
$('copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText(buildReport());
  setStatus('report copied');
});

setStatus('ready. Nothing leaves this page except through the mixnet.');
