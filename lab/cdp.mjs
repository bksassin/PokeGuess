// Drives a headless Chrome for pictures and checks.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
const S = os.tmpdir().replaceAll('\\', '/') + '/pokeguess-lab';
fs.mkdirSync(`${S}/shots`, { recursive: true });
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function chrome(port) {
  const dir = `${S}/prof-${port}-${Date.now()}`;
  const p = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio', '--disable-popup-blocking', 'about:blank'], { stdio: 'ignore' });
  let v; for (let i = 0; i < 60 && !v; i++) { await wait(200); v = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
  const ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const waiting = new Map(); const targets = new Map(); const logs = [];
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const n = ++id; waiting.set(n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const [ok, no] = waiting.get(d.id); waiting.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
    else if (d.method === 'Target.targetCreated' || d.method === 'Target.targetInfoChanged') targets.set(d.params.targetInfo.targetId, d.params.targetInfo);
    else if (d.method === 'Target.targetDestroyed') targets.delete(d.params.targetId);
    else if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 300));
    else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) logs.push(d.params.type + ' ' + d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  };
  await send('Target.setDiscoverTargets', { discover: true });
  const attach = async (targetId, ctx) => {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, q) => send(m, q, sessionId);
    await s('Runtime.enable'); await s('Page.enable'); await s('Network.enable');
    const ev = async (expression) => { const r = await s('Runtime.evaluate', { expression: `(async()=>{${HELP};${expression}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'eval'); return r.result.value; };
    return { s, ev, ctx, targetId, size: (width, height) => s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 }), shot: async (name) => (await s('Page.bringToFront'), 0) || fs.writeFileSync(`${S}/shots/${name}.png`, Buffer.from((await s('Page.captureScreenshot')).data, 'base64')) };
  };
  return {
    logs, send,
    device: async (storage = {}, w = 360, h = 643, url = 'http://localhost:5180/', ctx) => {
      const { browserContextId } = ctx ? { browserContextId: ctx } : await send('Target.createBrowserContext');
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
      const d = await attach(targetId, browserContextId);
      await d.size(w, h);
      await d.s('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.port==='5180'&&!localStorage.seeded){localStorage.seeded=1;for(const [k,v] of Object.entries(${JSON.stringify(storage)}))localStorage[k]=v}` });
      await d.s('Page.navigate', { url }); await wait(+(process.env.LAB_WAIT ?? 6500));
      return d;
    },
    /** Google's window: a new account, or the one with this email. */
    google: async (d, email, fresh) => {
      let t; for (let i = 0; i < 60 && !t; i++) { await wait(150); t = [...targets.values()].find((x) => x.browserContextId === d.ctx && x.targetId !== d.targetId && x.type === 'page' && x.url.includes('emulator/auth/handler')); }
      if (!t) throw new Error('no google window');
      const p = await attach(t.targetId, d.ctx); await wait(900);
      if (fresh) await p.ev(`document.querySelector('.js-new-account').click(); await w(300); const i=document.querySelector('#email-input'); i.value='${email}'; i.dispatchEvent(new Event('input',{bubbles:true})); await w(200); document.querySelector('#sign-in').click(); return 1`).catch((e) => { if (!/closed|navigated|Session/i.test(e.message)) throw e; });
      else await p.ev(`[...document.querySelectorAll('.js-reuse-account')].find(x=>x.textContent.includes('${email}')).click(); return 1`).catch((e) => { if (!/closed|navigated|Session/i.test(e.message)) throw e; });
      await wait(2500);
    },
    close: async () => { await send('Browser.close').catch(() => {}); p.kill(); await wait(800); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}; },
  };
}
const HELP = `const w=ms=>new Promise(r=>setTimeout(r,ms));
const b=t=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim().startsWith(t)&&!x.closest('[inert]'));
const tap=async(t,ms=1300)=>{const e=b(t);if(!e)throw new Error('no button '+t+' in: '+[...document.querySelectorAll('button')].filter(x=>!x.closest('[inert]')).map(x=>x.textContent).join('|'));e.click();await w(ms)};
const shut=async()=>{document.querySelector('[aria-label="Close the Pokédex"]').click();await w(1300)};
const uid=()=>JSON.parse(localStorage['pokeguess.account.v2']??'null')?.uid;
const sv=()=>JSON.parse(localStorage['pokeguess.save.v1'+(uid()?'.'+uid():'')]??'null');
const type=async(v)=>{const i=document.querySelector('.field input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,v);i.dispatchEvent(new Event('input',{bubbles:true}));await w(100)};
const side=()=>document.querySelector('.panel').innerText.replaceAll('\\n',' | ');
const toast=()=>document.querySelector('.toast').textContent;
const answer=async(ok=true)=>{for(let j=0;j<150&&!document.querySelector('.card.card-open');j++)await w(100);await w(200);const s=sv(),q=(s.inDaily?s.daily:s.run).question;for(const n of ok?[q.card.name]:q.choices.filter(c=>c!==q.card.name).slice(0,2)){[...document.querySelectorAll('.answer')].find(e=>e.querySelector('span').textContent===n).click();await w(200)}return q.card};
const nxt=async()=>{(b('Next card')??b('See result')).click();await w(300)}`;
const DB = 'http://127.0.0.1:8085/v1/projects/demo-pokeguess/databases/(default)/documents';
const own = { headers: { authorization: 'Bearer owner', 'content-type': 'application/json' } };
const plain = (v) => v.stringValue ?? (v.integerValue !== undefined ? +v.integerValue : v.timestampValue ?? v);
export const db = async (c) => ((await fetch(`${DB}/${c}?pageSize=300`, own).then((r) => r.json())).documents ?? []).map((d) => ({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, plain(v)])) }));
export const put = (path, o) => fetch(`${DB}/${path}`, { ...own, method: 'PATCH', body: JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }])) }) });
export const lastLink = async (email) => (await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-pokeguess/oobCodes').then((r) => r.json())).oobCodes.filter((c) => c.email === email).at(-1)?.oobLink;
export const askLink = async (d, email) => { await d.ev(`document.querySelector('.chip').click(); await w(2500); await tap('Continue with email',300); await type('${email}'); await tap('Email me a link',2500); return 1`); return lastLink(email); };
