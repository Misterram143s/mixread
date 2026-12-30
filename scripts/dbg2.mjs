import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('console', (m) => console.log('[console]', m.text().slice(0, 300)));
page.on('request', (r) => { if (!/127\.0\.0\.1|validator\.nymtech/.test(r.url())) console.log('[req]', r.method(), r.url().slice(0, 100)); });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'load', timeout: 40000 });
await new Promise(r=>setTimeout(r,1000));
const info = await page.evaluate(async () => {
  const out = {};
  out.fetchSource = window.fetch.toString().slice(0, 120);
  out.csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content.slice(0, 200);
  try {
    const r = await window.fetch('https://bsc-dataseed.bnbchain.org', { method: 'POST', body: '{}' });
    out.guarded = 'resolved ' + r.status;
  } catch (e) { out.guarded = 'threw ' + e.name + ': ' + e.message.slice(0, 120); }
  return out;
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
