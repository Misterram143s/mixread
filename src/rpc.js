// BNB Chain reads. Every call takes the fetch function to use, so the same code
// runs over the mixnet in the browser and over a plain fetch for the baseline.

export const RPC_ENDPOINTS = [
  'https://bsc-dataseed.bnbchain.org',
  'https://bsc-dataseed1.bnbchain.org',
  'https://bsc-rpc.publicnode.com',
];

export const RPC_HOSTS = RPC_ENDPOINTS.map((u) => new URL(u).host);

export const ECHO_ENDPOINTS = [
  'https://api.ipify.org',
  'https://icanhazip.com',
  'https://checkip.amazonaws.com',
];

let nextId = 0;

export async function rpc(fetchFn, method, params = [], { timeoutMs = 90000 } = {}) {
  const body = JSON.stringify({ jsonrpc: '2.0', id: ++nextId, method, params });
  let lastError;
  for (const endpoint of RPC_ENDPOINTS) {
    const started = now();
    try {
      const res = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${endpoint}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error.message || `RPC error from ${endpoint}`);
      return { result: json.result, ms: Math.round(now() - started), endpoint };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('every RPC endpoint failed');
}

export function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export const isIp = (value) =>
  /^(\d{1,3}\.){3}\d{1,3}$/.test(value) || /^[0-9a-f]*:[0-9a-f:.]+$/i.test(value);

// Ask several echo services at once and take the first real answer. One exit can
// be slow or refuse a host, so a single echo service is not enough.
export async function sourceIp(fetchFn, { timeoutMs = 45000 } = {}) {
  const attempts = ECHO_ENDPOINTS.map(async (url) => {
    const started = now();
    const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs) });
    const ip = (await res.text()).trim();
    if (!isIp(ip)) throw new Error(`not an IP address: ${ip.slice(0, 40)}`);
    return { ip, ms: Math.round(now() - started), endpoint: url };
  });
  try {
    return await Promise.any(attempts);
  } catch {
    return null;
  }
}

export const hexToBigInt = (hex) => BigInt(hex);

export function formatUnits(value, decimals, precision = 4) {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const frac = value % base;
  if (frac === 0n) return whole.toString();
  const fracStr = frac.toString().padStart(decimals, '0').slice(0, precision).replace(/0+$/, '');
  return fracStr ? `${whole}.${fracStr}` : whole.toString();
}

export function formatGwei(wei) {
  const gwei = Number(wei) / 1e9;
  return `${gwei.toFixed(gwei < 1 ? 3 : 1)} gwei`;
}

const pad32 = (address) => address.toLowerCase().replace(/^0x/, '').padStart(64, '0');

export const ABI = {
  symbol: '0x95d89b41',
  decimals: '0x313ce567',
  balanceOf: (address) => `0x70a08231${pad32(address)}`,
};

// ABI string decode that tolerates both `string` and legacy bytes32 symbols.
export function decodeAbiString(hex) {
  if (!hex || hex === '0x') return '';
  const data = hex.slice(2);
  if (data.length === 64) {
    const bytes = data.replace(/(00)+$/, '');
    return hexToString(bytes);
  }
  const offset = Number(BigInt(`0x${data.slice(0, 64)}`)) * 2;
  const length = Number(BigInt(`0x${data.slice(offset, offset + 64)}`)) * 2;
  return hexToString(data.slice(offset + 64, offset + 64 + length));
}

function hexToString(hex) {
  let out = '';
  for (let i = 0; i < hex.length; i += 2) {
    const code = parseInt(hex.slice(i, i + 2), 16);
    if (!code) continue;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

export async function readToken(fetchFn, token, holder, onCall) {
  const call = async (label, data) => {
    const { result, ms, endpoint } = await rpc(fetchFn, 'eth_call', [{ to: token, data }, 'latest']);
    onCall?.(`eth_call ${label}`, ms, endpoint);
    return result;
  };
  const symbol = decodeAbiString(await call('symbol()', ABI.symbol));
  const decimalsRaw = await call('decimals()', ABI.decimals);
  const decimals = Number(BigInt(decimalsRaw));
  const balanceRaw = await call('balanceOf(address)', ABI.balanceOf(holder));
  const balance = BigInt(balanceRaw);
  return { symbol: symbol || 'token', decimals, balance, formatted: formatUnits(balance, decimals) };
}
