import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'node:http';

const require = createRequire('D:/makefun-work/bf-repo/');
const { chromium } = require('playwright');

const repo = 'D:/makefun-work/token-radar-03-repo';
const outDir = path.join(repo, 'out');
const shotsDir = path.join(repo, 'screenshots');
const outShotsDir = path.join(outDir, 'screenshots');

fs.mkdirSync(shotsDir, { recursive: true });
fs.mkdirSync(outShotsDir, { recursive: true });

for (const f of fs.readdirSync(shotsDir)) {
  if (f.endsWith('.jpg') || f.endsWith('.png')) fs.unlinkSync(path.join(shotsDir, f));
}
for (const f of fs.readdirSync(outShotsDir)) {
  if (f.endsWith('.jpg') || f.endsWith('.png')) fs.unlinkSync(path.join(outShotsDir, f));
}

const dataText = fs.readFileSync(path.join(outDir, 'data.js'), 'utf8');
const radar = JSON.parse(dataText.slice(dataText.indexOf('{'), dataText.lastIndexOf('}') + 1));
const rows = radar.rows || [];
const top = rows[0];
const topCat = top.category || 'Other';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.resolve(path.join(outDir, path.normalize(p)));
  if (!f.startsWith(path.resolve(outDir))) { res.writeHead(403).end(); return; }
  try {
    const st = fs.statSync(f);
    if (!st.isFile()) throw new Error('dir');
    res.writeHead(200, { 'content-type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'content-length': st.size });
    fs.createReadStream(f).pipe(res);
  } catch { res.writeHead(404).end('not found'); }
});

await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const port = server.address().port;
const base = `http://127.0.0.1:${port}/dashboard/index.html`;

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
page.on('console', msg => console.log('PAGE LOG:', msg.text()));
page.on('pageerror', err => console.log('PAGE ERROR:', err.stack || err.message));

const views = [
  ['1-board.jpg', ''],
  ['2-detail.jpg', '#p=' + encodeURIComponent(top.slug)],
  ['3-filtered.jpg', '#category=' + encodeURIComponent(topCat)],
];

for (const [name, hash] of views) {
  await page.goto('about:blank');
  await page.goto(base + hash, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(800);

  let quality = 92;
  let buf = await page.screenshot({ type: 'jpeg', quality, fullPage: false });
  while (buf.length < 300000 && quality < 100) {
    quality += 2;
    buf = await page.screenshot({ type: 'jpeg', quality, fullPage: false });
  }
  while (buf.length > 350000 && quality > 60) {
    quality -= 2;
    buf = await page.screenshot({ type: 'jpeg', quality, fullPage: false });
  }

  fs.writeFileSync(path.join(shotsDir, name), buf);
  fs.writeFileSync(path.join(outShotsDir, name), buf);
  console.log(name, buf.length, 'bytes (quality:', quality, ')');
}
await browser.close();
server.close();
