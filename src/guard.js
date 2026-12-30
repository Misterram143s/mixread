// Leak guard: a direct request to a protected host is a bug, so make it loud.
// This is detection inside the page. The Content-Security-Policy in index.html is
// the enforcement layer: it has no https: RPC host in connect-src, so even code
// that reaches around this guard is stopped by the browser.

export class RoutingBypassError extends Error {
  constructor(host) {
    super(
      `RoutingBypassError: blocked a direct request to ${host}. ` +
        'Protected hosts must be reached through the mixnet.',
    );
    this.name = 'RoutingBypassError';
    this.host = host;
  }
}

const isProtected = (host, hosts) => hosts.some((h) => host === h || host.endsWith(`.${h}`));

export function installLeakGuard(protectedHosts, onBlock) {
  const nativeFetch = window.fetch.bind(window);
  const nativeOpen = XMLHttpRequest.prototype.open;

  const hostOf = (url) => {
    try {
      return new URL(url, location.href).host;
    } catch {
      return '';
    }
  };

  window.fetch = function guardedFetch(input, init) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const host = hostOf(url);
    if (isProtected(host, protectedHosts)) {
      onBlock?.(host, 'fetch');
      return Promise.reject(new RoutingBypassError(host));
    }
    return nativeFetch(input, init);
  };

  XMLHttpRequest.prototype.open = function guardedOpen(method, url, ...rest) {
    const host = hostOf(url);
    if (isProtected(host, protectedHosts)) {
      onBlock?.(host, 'xhr');
      throw new RoutingBypassError(host);
    }
    return nativeOpen.call(this, method, url, ...rest);
  };

  // The raw fetch, kept only so the demo can show the second layer (CSP) at work.
  return { nativeFetch, restore: () => { window.fetch = nativeFetch; XMLHttpRequest.prototype.open = nativeOpen; } };
}
