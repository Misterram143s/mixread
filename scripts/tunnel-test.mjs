import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
page.on('console', (m) => console.log('[console]', m.text().slice(0, 240)));
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 240)));
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'load', timeout: 40000 });
await page.click('#read');
for (let i = 0; i < 12; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  const status = await page.$eval('#status', (e) => e.textContent);
  const block = await page.$eval('#block', (e) => e.textContent);
  console.log(`t+${(i + 1) * 5}s status="${status}" block=${block}`);
  if (block !== '-') break;
}
await page.screenshot({ path: 'shots/01-read.png' });
await browser.close();
