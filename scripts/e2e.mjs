// Full pass over the built app: private reads, source-IP proof, and both bypass layers.
import puppeteer from 'puppeteer-core';

const BASE = process.env.APP_URL || 'http://127.0.0.1:4173/';
const OUT = '/workspace/mixread/shots';

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--js-flags=--max-old-space-size=3072'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 1000 });
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 200)));

await page.goto(BASE, { waitUntil: 'load', timeout: 40000 });
console.log('title:', await page.title());

page.on('error', (e) => console.log('[crash]', e.message.slice(0, 200)));
await page.click('#read');
await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('done'), { timeout: 120000 });
console.log('block:', await page.$eval('#block', (e) => e.textContent));
console.log('gas:', await page.$eval('#gas', (e) => e.textContent));
console.log('bnb:', await page.$eval('#bnb', (e) => e.textContent));
console.log('token:', await page.$eval('#tok', (e) => e.textContent));
await page.screenshot({ path: `${OUT}/01-read.png`, captureBeyondViewport: false });

await page.click('#ipcheck');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('proof'), { timeout: 120000 });
console.log('mix ip:', await page.$eval('#ipmix', (e) => e.textContent));
console.log('direct ip:', await page.$eval('#ipdirect', (e) => e.textContent));
console.log('verdict:', await page.$eval('#ipverdict', (e) => e.textContent));
await page.screenshot({ path: `${OUT}/02-ip.png`, captureBeyondViewport: false });

await page.click('#bypass');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('two layers'), { timeout: 60000 });
console.log('status:', await page.$eval('#status', (e) => e.textContent));
await page.screenshot({ path: `${OUT}/03-bypass.png`, captureBeyondViewport: false });

console.log('--- log table ---');
console.log(await page.$eval('#log', (e) => e.innerText));
console.log('--- report ---');
console.log(await page.$eval('#report', (e) => e.textContent));
await browser.close();
