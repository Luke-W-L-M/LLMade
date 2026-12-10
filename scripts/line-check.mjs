// Checks the page's one line in a real browser. Usage: node scripts/line-check.mjs http://localhost:4322/ [outDir] [widths=375,768,1440,1920] [theme]
// For each width: line never crosses text, nothing scrolls sideways, no errors, same picture scrolling down and back up.
// With outDir it also saves screenshots down the page. NOJS=1 or REDUCED=1 checks the fallbacks.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
const [, , url, out, widths = '375,768,1440,1920', look] = process.argv;
const port = 9400 + Math.floor(Math.random() * 400);
const profile = `${process.env.TMPDIR}/linecheck${port}`;
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, '--hide-scrollbars', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.some((t) => t.type === 'page')) break; } catch { /* starting */ } await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); let errors = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); if (out) writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64')); return r.result.data; };
if (out) mkdirSync(out, { recursive: true });
await send('Runtime.enable'); await send('Page.enable');
if (process.env.NOJS) await send('Emulation.setScriptExecutionDisabled', { value: true });
if (process.env.REDUCED) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
// everything the script sets: how much of each piece is drawn, the tip, the ground and each picture's place
const state = `JSON.stringify([...document.querySelectorAll('.line-layer path')].map((p) => p.getAttribute('d')).concat([...document.querySelectorAll('.line-tip,[data-settle]')].map((e) => e.style.transform), document.documentElement.style.getPropertyValue('--ground')))`;
let failed = false;
for (const w of widths.split(',').map(Number)) {
  const h = w < 768 ? 812 : w === 768 ? 1024 : w === 1920 ? 1080 : w === 1366 ? 650 : 900;
  errors = [];
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 768 });
  await send('Page.navigate', { url: look ? `${url}?theme=${look}` : url });
  await sleep(4000);
  await js(`document.documentElement.style.scrollBehavior='auto'`);
  const total = await js('document.documentElement.scrollHeight') ?? 0;
  const info = JSON.parse(await js(`JSON.stringify((() => { const l = window.__line; const hit = l ? l.boxes.filter((b) => l.pts.some((p) => p.x > b.left - 2 && p.x < b.right + 2 && p.y > b.top - 2 && p.y < b.bottom + 2)) : []; return { line: !!l, ms: l && Math.round(l.ms), crossed: hit.map((b) => [b.left, b.top, b.right, b.bottom].map(Math.round)), wide: document.documentElement.scrollWidth, off: l ? l.pts.filter((p) => p.x < 0 || p.x > innerWidth).length : 0 }; })())`) ?? '{"crossed":[]}');
  const ys = []; for (let y = 0; y < total - h; y += Math.round(h * 0.6)) ys.push(y); ys.push(Math.max(0, total - h));
  for (const y of ys) { await js(`scrollTo(0,${y})`); await sleep(120); } // let every picture load first
  const down = [];
  for (const [i, y] of ys.entries()) { await js(`scrollTo(0,${y})`); await sleep(750); await shot(`${look ?? 'x'}-${w}-${String(i).padStart(2, '0')}`); down.push(await js(state)); }
  let differ = 0;
  for (const [i, y] of [...ys.entries()].reverse()) { await js(`scrollTo(0,${y})`); await sleep(750); if (await js(state) !== down[i]) differ++; }
  const bad = info.crossed.length || info.off || info.wide > w || errors.length || differ;
  failed ||= !!bad;
  console.log(`${w}: ${bad ? 'CHECK' : 'ok'}`, JSON.stringify({ height: total, ...info, shots: ys.length, differ, errors }));
}
ws.close();
// each run's throwaway browser folder is ~70 MB, so take it away again
await new Promise((r) => { chrome.once('exit', r); chrome.kill(); });
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
process.exit(failed ? 1 : 0);
