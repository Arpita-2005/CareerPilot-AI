import pkg from '/opt/appjet/browser/node_modules/playwright/index.js';
const { chromium } = pkg;
import fs from 'node:fs';
const BASE = 'https://q88d7q53mx.dev.ap-jt.com';
const OUT = 'docs/screenshots';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
await page.screenshot({ path: OUT + '/login-1440.png' });
await page.getByRole('button', { name: /open the sample profile/i }).click({ timeout: 25000 });
await page.waitForTimeout(7000);
console.log('after login url:', page.url());
console.log('snippet:', (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 220));
const shot = async (path, name) => {
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${OUT}/${name}-1440.png` });
  const t = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 90);
  console.log(name, '|', t);
};
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500);
await page.screenshot({ path: OUT + '/landing-1440.png' });
for (const [p, n] of [['/dashboard','dashboard'],['/gap','gap'],['/roadmap','roadmap'],['/projects','projects']]) await shot(p, n);
await page.setViewportSize({ width: 390, height: 844 });
for (const [p, n] of [['/','landing'],['/dashboard','dashboard']]) {
  await page.goto(BASE + p, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${OUT}/${n}-390.png` });
}
await browser.close();
