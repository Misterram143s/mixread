import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
page.on('request', (r) => { const u = r.url(); if (!/127\.0\.0\.1/.test(u)) console.log('[req]', r.method(), u.slice(0, 90)); });
page.on('requestfailed', (r) => console.log('[reqfail]', r.method(), r.url().slice(0, 90), r.failure()?.errorText));
page.on('console', (m) => { const t = m.text(); if (!/smolmix|keys|storage|Websocket|deprecated/i.test(t)) console.log('[console]', t.slice(0, 200)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 200)));
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'load', timeout: 40000 });
await page.click('#ipcheck');
for (let i = 0; i < 12; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  const s = await page.$eval('#status', (e) => e.textContent);
  const mix = await page.$eval('#ipmix', (e) => e.textContent);
  console.log(`t+${(i + 1) * 5}s status="${s}" mix=${mix}`);
  if (mix !== '-') break;
}
console.log('mix:', await page.$eval('#ipmix', (e) => e.textContent));
console.log('direct:', await page.$eval('#ipdirect', (e) => e.textContent));
await page.screenshot({ path: 'shots/02-ip.png' });
console.log('--- bypass ---');
await page.click('#bypass');
await new Promise((r) => setTimeout(r, 4000));
console.log('status:', await page.$eval('#status', (e) => e.textContent));
console.log(await page.$eval('#log', (e) => e.innerText));
await page.screenshot({ path: 'shots/03-bypass.png' });
await browser.close();
