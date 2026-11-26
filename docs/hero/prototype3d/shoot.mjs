// Screenshots of the prototype at fixed moments: ?t freezes the clock, ?scroll the progress.
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/portfolio/package.json')('playwright');
const [,, out, query, w = '1920', h = '1080', scale = '1'] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(`http://127.0.0.1:8766/index.html?${query}`);
await p.waitForSelector('html[data-ready="1"]', { timeout: 180000 }).catch(() => errs.push('never ready'));
await p.waitForTimeout(400);
await p.screenshot({ path: out });
if (errs.length) console.log('ERRORS', errs.join(' | '));
else console.log('ok', out);
await b.close();
