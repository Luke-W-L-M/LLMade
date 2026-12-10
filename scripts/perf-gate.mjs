// Usage: npm run preview -- --port 4322, then: node scripts/perf-gate.mjs "http://localhost:4322/" [cpuThrottle=4] [width=390] [height=844]   (REDUCED=1 for the no-motion baseline)
// Phone-sized, 4x CPU-throttled scroll sweep through the page; reports frame times per region.
import { spawn } from 'node:child_process';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const [, , url, throttle = '4', width = '390', height = '844'] = process.argv;
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9333', '--use-angle=metal', '--enable-gpu', '--user-data-dir=' + process.env.TMPDIR + '/perfgate', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch('http://127.0.0.1:9333/json')).json(); break; } catch { await sleep(250); } }
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Emulation.setDeviceMetricsOverride', { width: +width, height: +height, deviceScaleFactor: 3, mobile: +width < 768 });
await send('Emulation.setCPUThrottlingRate', { rate: +throttle });
if (process.env.REDUCED) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await send('Page.navigate', { url });
await sleep(4000);
const expr = `(async () => {
  document.documentElement.style.scrollBehavior = 'auto';
  const hero = document.querySelector('[data-ground]');
  const heroEnd = Math.max(1, hero.offsetHeight - innerHeight);
  // One sweep per section after the hero
  const heads = [...document.querySelectorAll('[data-ground]')].slice(1);
  const stops = heads.map((h) => Math.min(h.getBoundingClientRect().bottom + scrollY - innerHeight, document.documentElement.scrollHeight - innerHeight));
  const label = (h) => h.dataset.ground;
  async function sweep(a, b, steps = 90) {
    const f = []; let last = performance.now();
    for (let i = 0; i <= steps; i++) { scrollTo(0, a + (b - a) * i / steps); await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); f.push(n - last); last = n; }
    f.sort((x, y) => x - y);
    return { median: +f[f.length >> 1].toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1), fps: Math.round(1000 / f[f.length >> 1]) };
  }
  scrollTo(0, 0); await new Promise(r => setTimeout(r, 300));
  const out = {};
  out.hero = await sweep(0, heroEnd);
  for (let i = 0; i < stops.length; i++) out['to_' + label(heads[i])] = await sweep(i ? stops[i - 1] : heroEnd, stops[i], 120);
  return JSON.stringify(out);
})()`;
const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
console.log(r.result?.result?.value ?? JSON.stringify(r.result));
ws.close(); chrome.kill();
