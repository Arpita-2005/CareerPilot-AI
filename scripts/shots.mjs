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
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('dialog', d => d.dismiss().catch(() => {}));
await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: OUT + '/login-1440.png' });
// one-click sample student
const sample = page.getByText(/sample|demo/i).first();
await sample.click({ timeout: 20000 }).catch(async () => {
  await page.locator('form button[type=submit]').first().click({ timeout: 20000 });
});
await page.waitForTimeout(6000);
console.log('after login url:', page.url());
const shot = async (path, name) => {
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${OUT}/${name}-1440.png` });
  console.log(name, '->', (await page.title()).slice(0, 60));
};
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500);
await page.screenshot({ path: OUT + '/landing-1440.png' });
for (const [p, n] of [['/dashboard','dashboard'],['/gap','gap'],['/roadmap','roadmap'],['/projects','projects']]) await shot(p, n);
await page.setViewportSize({ width: 390, height: 844 });
for (const [p, n] of [['/','landing'],['/dashboard','dashboard']]) {
  await page.goto(BASE + p, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/${n}-390.png` });
}
await browser.close();
