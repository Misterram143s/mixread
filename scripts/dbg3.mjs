import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('console', (m) => console.log('[console]', m.text().slice(0, 260)));
page.on('request', (r) => { if (!/validator\.nymtech/.test(r.url())) console.log('[req]', r.method(), r.url().slice(0, 110)); });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'load', timeout: 40000 });
await new Promise(r=>setTimeout(r,800));
await page.evaluate(() => {
  const orig = window.fetch;
  window.fetch = function (u, i) { console.log('fetch called:', typeof u === 'string' ? u : String(u), '| method:', i && i.method); return orig.call(window, u, i); };
});
await page.click('#bypass');
await new Promise(r=>setTimeout(r,4000));
console.log('log rows:', await page.$eval('#log', (e) => e.innerText));
await browser.close();
