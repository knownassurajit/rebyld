#!/usr/bin/env node
/**
 * rebyld. — Real-Browser Acceptance, Responsive & Stress Test Suite
 *
 * Zero external npm dependencies: uses Node built-ins + native WebSocket +
 * local Google Chrome (--headless=new) over Chrome DevTools Protocol (CDP)
 * against an in-process static HTTP server on 127.0.0.1:0.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawPath = (req.url || '/').split('?')[0];
      let relPath = decodeURIComponent(rawPath);
      if (relPath === '/') relPath = '/index.html';
      const resolved = path.resolve(rootDir, '.' + relPath);

      if (!resolved.startsWith(rootDir + path.sep) && resolved !== rootDir) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      fs.stat(resolved, (err, stat) => {
        if (err) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const target = stat.isDirectory() ? path.join(resolved, 'index.html') : resolved;
        const ext = path.extname(target).toLowerCase();
        const mime = MIME_TYPES[ext] || 'application/octet-stream';
        fs.readFile(target, (readErr, buf) => {
          if (readErr) {
            res.writeHead(500);
            res.end('Internal Server Error');
            return;
          }
          res.writeHead(200, {
            'Content-Type': mime,
            'Cache-Control': 'no-store',
          });
          res.end(buf);
        });
      });
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function launchChrome(userDataDir) {
  if (!fs.existsSync(CHROME_PATH)) {
    throw new Error(`Google Chrome binary not found at: ${CHROME_PATH}`);
  }

  const args = [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    '--window-size=1280,800',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ];

  const proc = spawn(CHROME_PATH, args, { stdio: ['ignore', 'pipe', 'pipe'] });

  const debugPort = await new Promise((resolve, reject) => {
    let stderrBuf = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools port. stderr:\n${stderrBuf}`));
    }, 15000);

    const onData = (chunk) => {
      const text = chunk.toString('utf8');
      stderrBuf += text;
      const match = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (match) {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        resolve(Number(match[1]));
      }
    };

    proc.stderr.on('data', onData);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited prematurely (${code}). stderr:\n${stderrBuf}`));
    });
  });

  const targetsRes = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
  const targets = await targetsRes.json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error(`No inspectable page target found on DevTools port ${debugPort}`);
  }

  return { proc, debugPort, wsUrl: pageTarget.webSocketDebuggerUrl };
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;

      const onOpen = () => {
        ws.removeEventListener('error', onErr);
        resolve();
      };
      const onErr = (err) => {
        reject(new Error(`WebSocket connection failed: ${err?.message || err}`));
      };

      ws.addEventListener('open', onOpen, { once: true });
      ws.addEventListener('error', onErr, { once: true });

      ws.addEventListener('message', (event) => {
        const msg = JSON.parse(String(event.data));
        if (msg.id !== undefined) {
          const entry = this.pending.get(msg.id);
          if (entry) {
            clearTimeout(entry.timer);
            this.pending.delete(msg.id);
            if (msg.error) {
              entry.reject(new Error(`CDP ${entry.method} error: ${msg.error.message} (${msg.error.code})`));
            } else {
              entry.resolve(msg.result);
            }
          }
        } else if (msg.method) {
          const handlers = this.listeners.get(msg.method);
          if (handlers) {
            for (const h of handlers) h(msg.params);
          }
        }
      });
    });
  }

  on(method, handler) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(handler);
  }

  send(method, params = {}, timeoutMs = 15000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP command timed out after ${timeoutMs}ms: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, method, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async close() {
    for (const [, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error('CDP connection closed'));
    }
    this.pending.clear();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function formatConsoleArgs(args = []) {
  return args
    .map((a) => {
      if (a.value !== undefined) return String(a.value);
      if (a.description) return a.description;
      return a.type || 'unknown';
    })
    .join(' ');
}

class BrowserHarness {
  constructor(cdp, baseUrl) {
    this.cdp = cdp;
    this.baseUrl = baseUrl;
    this.errors = [];
  }

  async init() {
    this.cdp.on('Runtime.exceptionThrown', (params) => {
      const ex = params?.exceptionDetails || {};
      const msg = ex.exception?.description || ex.text || 'Uncaught exception';
      this.errors.push(`[Runtime.exceptionThrown] ${msg}`);
    });

    this.cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params?.type === 'error') {
        this.errors.push(`[console.error] ${formatConsoleArgs(params.args)}`);
      }
    });

    this.cdp.on('Log.entryAdded', (params) => {
      const entry = params?.entry;
      if (entry?.level === 'error') {
        this.errors.push(`[Log.error] ${entry.text} (${entry.url || ''})`);
      }
    });

    await this.cdp.send('Page.enable');
    await this.cdp.send('Runtime.enable');
    await this.cdp.send('Log.enable');
    await this.cdp.send('DOM.enable');
    await this.setViewport(1280, 800);
  }

  async setViewport(width, height) {
    await this.cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: width < 768 ? 2 : 1,
      mobile: width < 768,
    });
    await this.waitFrames(2);
  }

  async eval(fnOrExpr, ...args) {
    const expression =
      typeof fnOrExpr === 'function'
        ? `(${fnOrExpr.toString()})(${args.map((a) => JSON.stringify(a)).join(',')})`
        : fnOrExpr;

    const res = await this.cdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const desc = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Evaluation error';
      throw new Error(`Page eval failed: ${desc}`);
    }
    return res.result?.value;
  }

  async waitFrames(count = 2) {
    await this.eval(
      (n) =>
        new Promise((resolve) => {
          let i = 0;
          const step = () => {
            i++;
            if (i >= n) resolve(true);
            else requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }),
      count
    );
  }

  async navigateAndWait(url = this.baseUrl) {
    let resolved = false;
    let loadHandler = null;
    const loadDone = new Promise((resolve) => {
      loadHandler = () => {
        if (!resolved) {
          resolved = true;
          resolve();
        }
      };
      this.cdp.on('Page.loadEventFired', loadHandler);
    });
    await this.cdp.send('Page.navigate', { url });
    await Promise.race([loadDone, sleep(5000)]);
    if (loadHandler) {
      this.cdp.listeners.get('Page.loadEventFired')?.delete(loadHandler);
    }
    await this.waitForSelector('#habitChecklistGrid .habit-checkbox', 5000);
    await this.waitFrames(2);
  }

  async reloadAndWait() {
    await this.eval(() => {
      window.__preReloadSentinel = true;
    }).catch(() => {});

    let resolved = false;
    let loadHandler = null;
    const loadDone = new Promise((resolve) => {
      loadHandler = () => {
        if (!resolved) {
          resolved = true;
          resolve();
        }
      };
      this.cdp.on('Page.loadEventFired', loadHandler);
    });

    await this.cdp.send('Page.reload', { ignoreCache: true });
    await Promise.race([loadDone, sleep(6000)]);
    if (loadHandler) {
      this.cdp.listeners.get('Page.loadEventFired')?.delete(loadHandler);
    }

    const start = Date.now();
    while (Date.now() - start < 6000) {
      const ready = await this.eval(
        () =>
          !window.__preReloadSentinel &&
          document.readyState === 'complete' &&
          Boolean(document.querySelector('#habitChecklistGrid .habit-checkbox'))
      ).catch(() => false);
      if (ready) break;
      await sleep(50);
    }
    await this.waitFrames(2);
  }

  async waitForSelector(selector, timeoutMs = 5000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const found = await this.eval((sel) => Boolean(document.querySelector(sel)), selector);
      if (found) return;
      await sleep(50);
    }
    throw new Error(`Timed out waiting for selector: ${selector}`);
  }

  async dismissOnboardingIfOpen() {
    const isOpen = await this.eval(() => {
      const dlg = document.getElementById('onboarding-modal');
      return Boolean(dlg && dlg.open);
    });
    if (isOpen) {
      await this.click('#ob-skip-btn');
      await this.waitFrames(2);
      const stillOpen = await this.eval(() => Boolean(document.getElementById('onboarding-modal')?.open));
      assert.equal(stillOpen, false, 'Onboarding modal should close when Skip is clicked');
    }
  }

  async resetCleanState() {
    await this.eval(() => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('rebyld_user_profile', JSON.stringify({ skipped: true }));
    });
    await this.reloadAndWait();
    await this.dismissOnboardingIfOpen();
  }

  async _prepareAndGetBox(resolveExpr, resolveArgs = []) {
    const prep = await this.eval(
      (expr, args) => {
        const resolver = new Function(`return (${expr})`)();
        const el = resolver(...args);
        if (!el) return { error: 'Element not found' };
        const inScorebar = Boolean(el.closest('.scorebar'));
        if (inScorebar) {
          window.scrollTo({ top: 0, behavior: 'instant' });
          window.dispatchEvent(new Event('scroll'));
        } else {
          el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        }
        return { inScorebar };
      },
      resolveExpr,
      resolveArgs
    );
    if (prep.error) throw new Error(prep.error);

    await this.waitFrames(2);

    const deadline = Date.now() + 800;
    let prev = null;
    let stableBox = null;

    while (Date.now() < deadline) {
      const cur = await this.eval(
        (expr, args) => {
          const resolver = new Function(`return (${expr})`)();
          const el = resolver(...args);
          if (!el) return { error: 'Element disappeared during settle' };
          const r = el.getBoundingClientRect();
          const inScorebar = Boolean(el.closest('.scorebar'));
          return {
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            width: r.width,
            height: r.height,
            vh: window.innerHeight,
            inScorebar,
          };
        },
        resolveExpr,
        resolveArgs
      );
      if (cur.error) throw new Error(cur.error);

      const visibleEnough = cur.inScorebar
        ? cur.top >= -1 && cur.bottom <= cur.vh + 1
        : cur.top >= -1 && cur.bottom <= cur.vh + 1;

      if (
        visibleEnough &&
        prev &&
        Math.abs(cur.left - prev.left) < 0.5 &&
        Math.abs(cur.top - prev.top) < 0.5 &&
        Math.abs(cur.width - prev.width) < 0.5 &&
        Math.abs(cur.height - prev.height) < 0.5
      ) {
        stableBox = cur;
        break;
      }

      if (!cur.inScorebar && (cur.top < 0 || cur.bottom > cur.vh)) {
        await this.eval(
          (expr, args) => {
            const resolver = new Function(`return (${expr})`)();
            const el = resolver(...args);
            if (el) el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
          },
          resolveExpr,
          resolveArgs
        );
      }

      prev = cur;
      await this.waitFrames(1);
    }

    const finalBox =
      stableBox ||
      prev ||
      (await this.eval(
        (expr, args) => {
          const resolver = new Function(`return (${expr})`)();
          const el = resolver(...args);
          if (!el) return { error: 'Element not found' };
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, width: r.width, height: r.height };
        },
        resolveExpr,
        resolveArgs
      ));

    if (finalBox.error) throw new Error(finalBox.error);
    if (finalBox.width <= 0 || finalBox.height <= 0) {
      throw new Error(`Element has zero size (${finalBox.width}x${finalBox.height})`);
    }
    return {
      x: finalBox.left + finalBox.width / 2,
      y: finalBox.top + finalBox.height / 2,
      width: finalBox.width,
      height: finalBox.height,
    };
  }

  async click(selector) {
    let box;
    try {
      box = await this._prepareAndGetBox('(sel) => document.querySelector(sel)', [selector]);
    } catch (err) {
      throw new Error(`click("${selector}") failed: ${err.message}`);
    }

    await this.cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: box.x,
      y: box.y,
    });
    await this.cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: box.x,
      y: box.y,
      button: 'left',
      clickCount: 1,
    });
    await this.cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: box.x,
      y: box.y,
      button: 'left',
      clickCount: 1,
    });
    await this.waitFrames(1);
  }

  async clickElByEval(fn, ...args) {
    const box = await this._prepareAndGetBox(fn.toString(), args);

    await this.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
    await this.cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: box.x,
      y: box.y,
      button: 'left',
      clickCount: 1,
    });
    await this.cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: box.x,
      y: box.y,
      button: 'left',
      clickCount: 1,
    });
    await this.waitFrames(1);
  }

  async pressSpace() {
    await this.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: ' ',
      code: 'Space',
      text: ' ',
      windowsVirtualKeyCode: 32,
      nativeVirtualKeyCode: 32,
    });
    await this.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: ' ',
      code: 'Space',
      windowsVirtualKeyCode: 32,
      nativeVirtualKeyCode: 32,
    });
    await this.waitFrames(1);
  }

  async pressEnter() {
    await this.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      text: '\r',
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
    });
    await this.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
    });
    await this.waitFrames(1);
  }

  async setInputValue(selector, value) {
    const ok = await this.eval(
      (sel, val) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        el.focus();
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, String(val));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      },
      selector,
      value
    );
    assert.equal(ok, true, `setInputValue failed: ${selector} not found`);
    await this.waitFrames(1);
  }

  async setElementInputValue(fn, value, ...args) {
    const ok = await this.eval(
      (fnStr, val, fnArgs) => {
        const resolver = new Function(`return (${fnStr})`)();
        const el = resolver(...fnArgs);
        if (!el) return false;
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        el.focus();
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, String(val));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      },
      fn.toString(),
      value,
      args
    );
    assert.equal(ok, true, 'setElementInputValue failed: element not found');
    await this.waitFrames(1);
  }

  assertZeroErrors(context) {
    assert.equal(
      this.errors.length,
      0,
      `Uncaught runtime/console errors during ${context}:\n${this.errors.join('\n')}`
    );
  }
}

// ================================================================
// TEST CASES
// ================================================================

async function testT1_1_HabitToggleFocusFilterPersistence(h) {
  console.log('Running T1.1 — Habit Check/Uncheck, Focus Retention & Persistence...');
  await h.resetCleanState();

  // Use Monday for full 10-habit Mon-Sat coverage deterministically
  await h.click('#gtab-mon');

  const habitIds = await h.eval(() =>
    [...document.querySelectorAll('#habitChecklistGrid .habit-checkbox')].map((cb) => cb.dataset.habitId)
  );
  assert.ok(habitIds.length >= 8, `Expected >= 8 habit checkboxes, got ${habitIds.length}`);

  // Toggle every checkbox ON (alternating click and keyboard Space), asserting focus retention on exact node
  for (let i = 0; i < habitIds.length; i++) {
    const id = habitIds[i];
    const sel = `#habitChecklistGrid .habit-checkbox[data-habit-id="${id}"]`;

    if (i % 2 === 0) {
      await h.click(sel);
    } else {
      await h.eval((s) => {
        const el = document.querySelector(s);
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        el.focus();
      }, sel);
      await h.pressSpace();
    }

    const state = await h.eval((s) => {
      const cb = document.querySelector(s);
      const card = cb?.closest('.habit-card');
      return {
        checked: cb?.checked,
        hasCheckedClass: card?.classList.contains('is-checked'),
        activeMatchesExactNode: document.activeElement === cb,
        activeTag: document.activeElement?.tagName,
      };
    }, sel);

    assert.equal(state.checked, true, `Habit ${id} checkbox should be checked`);
    assert.equal(state.hasCheckedClass, true, `Habit ${id} card should have .is-checked`);
    assert.equal(
      state.activeMatchesExactNode,
      true,
      `Focus must remain on toggled checkbox ${id} (activeElement was ${state.activeTag})`
    );
  }

  // Verify summary counters, macro bars, and localStorage
  const fullSummary = await h.eval(() => {
    const raw = JSON.parse(localStorage.getItem('rebyld_habits_v1') || '{}');
    const dateBadge = document.getElementById('goalActiveDateBadge')?.textContent || '';
    const isoMatch = dateBadge.match(/\d{4}-\d{2}-\d{2}/);
    const iso = isoMatch ? isoMatch[0] : Object.keys(raw)[0];
    return {
      ringCount: document.getElementById('goalRingCount')?.textContent?.trim(),
      ringPct: document.getElementById('goalRingPct')?.textContent?.trim(),
      kcalText: document.getElementById('goalKcalText')?.textContent?.trim(),
      proteinText: document.getElementById('goalProteinText')?.textContent?.trim(),
      kcalVal: document.getElementById('goalKcalBar')?.value,
      proteinVal: document.getElementById('goalProteinBar')?.value,
      storedIds: raw[iso] || [],
    };
  });

  assert.equal(fullSummary.ringCount, `${habitIds.length}/${habitIds.length}`);
  assert.equal(fullSummary.ringPct, '100%');
  assert.ok(fullSummary.kcalVal > 1000, `Expected checked kcal > 1000 on Mon, got ${fullSummary.kcalVal}`);
  assert.ok(fullSummary.proteinVal > 50, `Expected checked protein > 50 on Mon, got ${fullSummary.proteinVal}`);
  assert.ok(!fullSummary.kcalText.startsWith('0 '), `Expected non-zero kcal text, got ${fullSummary.kcalText}`);
  assert.ok(!fullSummary.proteinText.startsWith('0 '), `Expected non-zero protein text, got ${fullSummary.proteinText}`);
  assert.equal(fullSummary.storedIds.length, habitIds.length, 'All habits should be persisted in localStorage');

  // Uncheck two habits via click and Space, checking focus retention on uncheck too
  for (let idx = 0; idx < 2; idx++) {
    const id = habitIds[idx];
    const sel = `#habitChecklistGrid .habit-checkbox[data-habit-id="${id}"]`;
    if (idx === 0) {
      await h.click(sel);
    } else {
      await h.eval((s) => {
        const el = document.querySelector(s);
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        el.focus();
      }, sel);
      await h.pressSpace();
    }
    const afterUncheck = await h.eval((s) => {
      const cb = document.querySelector(s);
      return {
        checked: cb?.checked,
        hasClass: cb?.closest('.habit-card')?.classList.contains('is-checked'),
        activeSame: document.activeElement === cb,
      };
    }, sel);
    assert.equal(afterUncheck.checked, false, `Habit ${id} should be unchecked`);
    assert.equal(afterUncheck.hasClass, false, `Habit ${id} card should lose .is-checked`);
    assert.equal(afterUncheck.activeSame, true, `Focus must stay on checkbox ${id} after uncheck`);
  }

  // Test #habitFilterBar ('all', 'todo', 'done')
  const expectedDone = habitIds.length - 2;
  const expectedTodo = 2;

  await h.click('#habitFilterBar [data-habit-filter="done"]');
  const doneFilterState = await h.eval(() => {
    const btn = document.querySelector('#habitFilterBar [data-habit-filter="done"]');
    const visibleCards = [...document.querySelectorAll('#habitChecklistGrid .habit-card')].filter(
      (c) => !c.hidden && c.offsetParent !== null && getComputedStyle(c).display !== 'none'
    );
    return {
      pressed: btn?.getAttribute('aria-pressed'),
      count: visibleCards.length,
      allChecked: visibleCards.every((c) => c.classList.contains('is-checked')),
    };
  });
  assert.equal(doneFilterState.pressed, 'true');
  assert.equal(doneFilterState.count, expectedDone, 'Done filter must show only checked habits');
  assert.equal(doneFilterState.allChecked, true);

  await h.click('#habitFilterBar [data-habit-filter="todo"]');
  const todoFilterState = await h.eval(() => {
    const btn = document.querySelector('#habitFilterBar [data-habit-filter="todo"]');
    const visibleCards = [...document.querySelectorAll('#habitChecklistGrid .habit-card')].filter(
      (c) => !c.hidden && c.offsetParent !== null && getComputedStyle(c).display !== 'none'
    );
    return {
      pressed: btn?.getAttribute('aria-pressed'),
      count: visibleCards.length,
      noneChecked: visibleCards.every((c) => !c.classList.contains('is-checked')),
    };
  });
  assert.equal(todoFilterState.pressed, 'true');
  assert.equal(todoFilterState.count, expectedTodo, 'To Do filter must show only unchecked habits');
  assert.equal(todoFilterState.noneChecked, true);

  await h.click('#habitFilterBar [data-habit-filter="all"]');
  const allFilterState = await h.eval(() => {
    const btn = document.querySelector('#habitFilterBar [data-habit-filter="all"]');
    const visibleCards = [...document.querySelectorAll('#habitChecklistGrid .habit-card')].filter(
      (c) => !c.hidden && c.offsetParent !== null && getComputedStyle(c).display !== 'none'
    );
    return {
      pressed: btn?.getAttribute('aria-pressed'),
      count: visibleCards.length,
    };
  });
  assert.equal(allFilterState.pressed, 'true');
  assert.equal(allFilterState.count, habitIds.length);

  // Reload and verify persistence
  await h.reloadAndWait();
  await h.click('#gtab-mon');

  const persisted = await h.eval((ids) => {
    const checkedIds = ids.filter((id) =>
      document.querySelector(`#habitChecklistGrid .habit-checkbox[data-habit-id="${id}"]`)?.checked
    );
    return {
      checkedIds,
      ringCount: document.getElementById('goalRingCount')?.textContent?.trim(),
      raw: localStorage.getItem('rebyld_habits_v1'),
    };
  }, habitIds);

  assert.equal(persisted.checkedIds.length, expectedDone, 'Checked habit count must persist across reload');
  assert.ok(!persisted.checkedIds.includes(habitIds[0]) && !persisted.checkedIds.includes(habitIds[1]));
  assert.equal(persisted.ringCount, `${expectedDone}/${habitIds.length}`);
  assert.ok(persisted.raw, 'rebyld_habits_v1 must exist in localStorage after reload');

  h.assertZeroErrors('T1.1');
  console.log('  PASS T1.1');
}

async function testT1_2_ExerciseToggleModalAndTableGeometry(h) {
  console.log('Running T1.2 — Exercise Inline & Modal Check/Uncheck & Table Geometry...');
  await h.resetCleanState();
  await h.setViewport(1280, 800);

  // Ensure Equipment Mode = All and Day = MON (#d1)
  await h.click('.btn-filter-equip[data-equip="all"]');
  await h.click('#tab-d1');

  // 1) .wu-item inline toggle on #d1
  await h.click('#d1 .wu-item[data-ex-id="wu_catcow"] .ex-complete-btn');
  let wuState = await h.eval(() => {
    const row = document.querySelector('#d1 .wu-item[data-ex-id="wu_catcow"]');
    return {
      completed: row?.classList.contains('completed'),
      pressed: row?.querySelector('.ex-complete-btn')?.getAttribute('aria-pressed'),
    };
  });
  assert.equal(wuState.completed, true, '.wu-item should become .completed on inline click');
  assert.equal(wuState.pressed, 'true');

  // Toggle .wu-item back off and on
  await h.click('#d1 .wu-item[data-ex-id="wu_catcow"] .ex-complete-btn');
  wuState = await h.eval(() => {
    const row = document.querySelector('#d1 .wu-item[data-ex-id="wu_catcow"]');
    return {
      completed: row?.classList.contains('completed'),
      pressed: row?.querySelector('.ex-complete-btn')?.getAttribute('aria-pressed'),
    };
  });
  assert.equal(wuState.completed, false, '.wu-item should uncheck on second inline click');
  assert.equal(wuState.pressed, 'false');

  // 2) Table .ex-row inline toggle + 1280x800 table geometry check
  await h.click('#d1 .ex-row[data-ex-id="ex_db_row"] .ex-complete-btn');
  const rowGeom = await h.eval(() => {
    const row = document.querySelector('#d1 tr.ex-row[data-ex-id="ex_db_row"]');
    const seqTd = row?.querySelector('td.ex-seq');
    const nameTd = row?.querySelector('td.ex-name');
    const btn = row?.querySelector('.ex-complete-btn');
    const seqRect = seqTd?.getBoundingClientRect();
    const nameRect = nameTd?.getBoundingClientRect();
    return {
      completed: row?.classList.contains('completed'),
      pressed: btn?.getAttribute('aria-pressed'),
      seqDisplay: seqTd ? getComputedStyle(seqTd).display : null,
      seqHeight: seqRect?.height || 0,
      nameHeight: nameRect?.height || 0,
    };
  });
  assert.equal(rowGeom.completed, true, 'Table .ex-row should mark complete via inline .ex-complete-btn');
  assert.equal(rowGeom.pressed, 'true');
  assert.equal(rowGeom.seqDisplay, 'table-cell', 'Checked td.ex-seq at 1280px must stay display: table-cell');
  assert.ok(rowGeom.seqHeight >= 40, `Checked td.ex-seq height must be >= 40px, got ${rowGeom.seqHeight}`);
  assert.ok(
    Math.abs(rowGeom.seqHeight - rowGeom.nameHeight) <= 2,
    `Checked td.ex-seq height (${rowGeom.seqHeight}) must match sibling td (${rowGeom.nameHeight})`
  );

  // 2b) #workoutFilterBar ('done', 'todo', 'all') visibility filtering & counts on #d1
  const wfCounts = await h.eval(() => {
    const parseBtn = (mode) => {
      const t = document.querySelector(`#workoutFilterBar [data-workout-filter="${mode}"]`)?.textContent || '';
      const m = t.match(/\((\d+)\)/);
      return m ? Number(m[1]) : -1;
    };
    return {
      all: parseBtn('all'),
      todo: parseBtn('todo'),
      done: parseBtn('done'),
    };
  });
  assert.ok(wfCounts.all >= 2, `Expected #workoutFilterBar All count >= 2, got ${wfCounts.all}`);
  assert.equal(wfCounts.done, 1, `Expected #workoutFilterBar Done count = 1, got ${wfCounts.done}`);
  assert.equal(wfCounts.todo, wfCounts.all - 1);

  await h.click('#workoutFilterBar [data-workout-filter="done"]');
  const wfDone = await h.eval(() => {
    const btn = document.querySelector('#workoutFilterBar [data-workout-filter="done"]');
    const visible = [...document.querySelectorAll('#d1 .wu-item[data-ex-id], #d1 .ex-row[data-ex-id]')].filter(
      (el) => !el.hidden && getComputedStyle(el).display !== 'none'
    );
    return {
      pressed: btn?.getAttribute('aria-pressed'),
      count: visible.length,
      allDone: visible.every((el) => el.classList.contains('completed')),
      ids: visible.map((el) => el.dataset.exId),
    };
  });
  assert.equal(wfDone.pressed, 'true');
  assert.equal(wfDone.count, 1, 'Workout Done filter must show only completed exercises');
  assert.equal(wfDone.allDone, true);
  assert.deepEqual(wfDone.ids, ['ex_db_row']);

  await h.click('#workoutFilterBar [data-workout-filter="todo"]');
  const wfTodo = await h.eval(() => {
    const btn = document.querySelector('#workoutFilterBar [data-workout-filter="todo"]');
    const visible = [...document.querySelectorAll('#d1 .wu-item[data-ex-id], #d1 .ex-row[data-ex-id]')].filter(
      (el) => !el.hidden && getComputedStyle(el).display !== 'none'
    );
    return {
      pressed: btn?.getAttribute('aria-pressed'),
      count: visible.length,
      noneDone: visible.every((el) => !el.classList.contains('completed')),
    };
  });
  assert.equal(wfTodo.pressed, 'true');
  assert.equal(wfTodo.count, wfCounts.todo, 'Workout To Do filter must show only incomplete exercises');
  assert.equal(wfTodo.noneDone, true);

  await h.click('#workoutFilterBar [data-workout-filter="all"]');
  const wfAll = await h.eval(() => {
    const btn = document.querySelector('#workoutFilterBar [data-workout-filter="all"]');
    const visible = [...document.querySelectorAll('#d1 .wu-item[data-ex-id], #d1 .ex-row[data-ex-id]')].filter(
      (el) => !el.hidden && getComputedStyle(el).display !== 'none'
    );
    return {
      pressed: btn?.getAttribute('aria-pressed'),
      count: visible.length,
    };
  });
  assert.equal(wfAll.pressed, 'true');
  assert.equal(wfAll.count, wfCounts.all, 'Workout All filter must restore all exercises');

  // 3) CrossFit .ex-row inline toggle (#d6 if present, fallback to #d5 / #d1 CrossFit panel)
  const cfTarget = await h.eval(() => {
    const d6Cf = document.querySelector('#d6 .ex-row[data-ex-id] .ex-complete-btn');
    if (d6Cf) {
      return { tab: '#tab-d6', exId: d6Cf.closest('[data-ex-id]').dataset.exId };
    }
    const anyCf = document.querySelector('.workout-panel .ex-group[data-equipment="cf"] .ex-row[data-ex-id]');
    const panelId = anyCf?.closest('.workout-panel')?.id;
    return { tab: `#tab-${panelId}`, exId: anyCf?.dataset.exId };
  });
  assert.ok(cfTarget.exId, 'Must locate a CrossFit .ex-row to test');
  await h.click(cfTarget.tab);
  await h.click(`.ex-row[data-ex-id="${cfTarget.exId}"] .ex-complete-btn`);
  const cfCompleted = await h.eval(
    (id) => document.querySelector(`.ex-row[data-ex-id="${id}"]`)?.classList.contains('completed'),
    cfTarget.exId
  );
  assert.equal(cfCompleted, true, 'CrossFit .ex-row should toggle complete');

  // Also toggle a .wu-item on #d6 explicitly
  await h.click('#tab-d6');
  await h.click('#d6 .wu-item[data-ex-id="wu_walk_sat"] .ex-complete-btn');
  const d6WuDone = await h.eval(
    () => document.querySelector('#d6 .wu-item[data-ex-id="wu_walk_sat"]')?.classList.contains('completed')
  );
  assert.equal(d6WuDone, true, '#d6 .wu-item should toggle complete');

  // 4) Modal #btnMarkComplete: Check -> Complete AND Complete -> Uncheck
  await h.click('#tab-d1');
  await h.click('#d1 tr.ex-row[data-ex-id="ex_db_pullover"]');
  const modalOpened = await h.eval(() => Boolean(document.getElementById('exerciseModal')?.open));
  assert.equal(modalOpened, true, 'Clicking table .ex-row should open #exerciseModal');

  await h.click('#btnMarkComplete');
  await sleep(750);

  let pullOverDone = await h.eval(
    () => document.querySelector('#d1 tr.ex-row[data-ex-id="ex_db_pullover"]')?.classList.contains('completed')
  );
  assert.equal(pullOverDone, true, '#btnMarkComplete should mark exercise complete');

  // Reopen modal if it auto-closed, verify #btnMarkComplete toggles Complete -> Uncheck
  const stillOpen = await h.eval(() => Boolean(document.getElementById('exerciseModal')?.open));
  if (!stillOpen) {
    await h.click('#d1 tr.ex-row[data-ex-id="ex_db_pullover"]');
  }
  const pointerEvents = await h.eval(() => getComputedStyle(document.getElementById('btnMarkComplete')).pointerEvents);
  assert.notEqual(pointerEvents, 'none', '#btnMarkComplete must remain clickable when exercise is completed');

  await h.click('#btnMarkComplete');
  await sleep(250);
  const modalOpenAfterUndo = await h.eval(() => Boolean(document.getElementById('exerciseModal')?.open));
  if (modalOpenAfterUndo) {
    // Now add a rep log set while inside modal to test explicit-uncheck persistence with rep logs!
    await h.click('#btnModalAddSet');
    await h.click('#modalCloseBtn');
  } else {
    // Reopen to add a set, then explicitly uncheck
    await h.click('#d1 tr.ex-row[data-ex-id="ex_db_pullover"]');
    await h.click('#btnModalAddSet');
    await h.click('#modalCloseBtn');
  }

  // Ensure ex_db_pullover is explicitly unchecked while its rep log exists
  const pulloverStateBeforeReload = await h.eval(() => {
    const row = document.querySelector('#d1 tr.ex-row[data-ex-id="ex_db_pullover"]');
    return row?.classList.contains('completed');
  });
  if (pulloverStateBeforeReload) {
    await h.click('#d1 tr.ex-row[data-ex-id="ex_db_pullover"] .ex-complete-btn');
  }

  const beforeReloadCheck = await h.eval(() => {
    const completed = JSON.parse(localStorage.getItem('rebyld_workout_completed_v1') || '{}');
    const logs = JSON.parse(localStorage.getItem('rebyld_workout_logs_v1') || '{}');
    const d1HasLog = Object.values(logs).some((day) => Boolean(day?.ex_db_pullover?.sets?.length));
    const d1HasRow = Object.values(completed).some((arr) => Array.isArray(arr) && arr.includes('ex_db_row'));
    const d1HasPullover = Object.values(completed).some(
      (arr) => Array.isArray(arr) && arr.includes('ex_db_pullover')
    );
    return { d1HasLog, d1HasRow, d1HasPullover };
  });
  assert.equal(beforeReloadCheck.d1HasLog, true, 'ex_db_pullover rep log must exist before reload');
  assert.equal(beforeReloadCheck.d1HasRow, true, 'ex_db_row must be persisted in rebyld_workout_completed_v1');
  assert.equal(
    beforeReloadCheck.d1HasPullover,
    false,
    'Explicitly unchecked ex_db_pullover must NOT be in rebyld_workout_completed_v1'
  );

  // 5) Reload and verify explicit unchecks STAY unchecked even with rep logs!
  await h.reloadAndWait();
  await h.click('#tab-d1');

  const afterReload = await h.eval(() => {
    const rowEl = document.querySelector('#d1 tr.ex-row[data-ex-id="ex_db_row"]');
    const pullEl = document.querySelector('#d1 tr.ex-row[data-ex-id="ex_db_pullover"]');
    const completed = JSON.parse(localStorage.getItem('rebyld_workout_completed_v1') || '{}');
    const logs = JSON.parse(localStorage.getItem('rebyld_workout_logs_v1') || '{}');
    return {
      exRowDone: rowEl?.classList.contains('completed'),
      exPulloverDone: pullEl?.classList.contains('completed'),
      storedHasRow: Object.values(completed).some((arr) => Array.isArray(arr) && arr.includes('ex_db_row')),
      storedHasPullover: Object.values(completed).some(
        (arr) => Array.isArray(arr) && arr.includes('ex_db_pullover')
      ),
      storedHasPulloverLog: Object.values(logs).some((day) => Boolean(day?.ex_db_pullover?.sets?.length)),
    };
  });

  assert.equal(afterReload.exRowDone, true, 'Checked ex_db_row must remain checked after reload');
  assert.equal(afterReload.storedHasRow, true);
  assert.equal(afterReload.storedHasPulloverLog, true, 'Rep logs must persist after reload');
  assert.equal(
    afterReload.exPulloverDone,
    false,
    'Explicitly unchecked ex_db_pullover MUST stay unchecked after reload even with rep logs'
  );
  assert.equal(afterReload.storedHasPullover, false);

  h.assertZeroErrors('T1.2');
  console.log('  PASS T1.2');
}

async function testT1_3_ResetsUndoAndWaterValidation(h) {
  console.log('Running T1.3 — Reset Flows, Undo & Water Validation...');
  await h.resetCleanState();

  // 1) Habit Reset + Undo + Reload persistence
  await h.click('#gtab-mon');
  const firstTwoIds = await h.eval(() =>
    [...document.querySelectorAll('#habitChecklistGrid .habit-checkbox')].slice(0, 2).map((c) => c.dataset.habitId)
  );
  for (const id of firstTwoIds) {
    await h.click(`#habitChecklistGrid .habit-checkbox[data-habit-id="${id}"]`);
  }

  await h.click('#btnGoalResetDay');
  const afterGoalReset = await h.eval((ids) => {
    const undoBar = document.getElementById('goalResetUndoBar');
    return {
      checkedCount: ids.filter(
        (id) => document.querySelector(`#habitChecklistGrid .habit-checkbox[data-habit-id="${id}"]`)?.checked
      ).length,
      ringCount: document.getElementById('goalRingCount')?.textContent?.trim(),
      undoVisible: Boolean(undoBar && !undoBar.hidden && getComputedStyle(undoBar).display !== 'none'),
    };
  }, firstTwoIds);
  assert.equal(afterGoalReset.checkedCount, 0, 'Goal reset must clear checked habits');
  assert.ok(afterGoalReset.ringCount.startsWith('0/'), `Expected 0/N ring count, got ${afterGoalReset.ringCount}`);
  assert.equal(afterGoalReset.undoVisible, true, '#goalResetUndoBar must be visible after reset');

  // Test Undo restores habits
  await h.click('#btnGoalUndoReset');
  const afterGoalUndo = await h.eval((ids) => ({
    checkedCount: ids.filter(
      (id) => document.querySelector(`#habitChecklistGrid .habit-checkbox[data-habit-id="${id}"]`)?.checked
    ).length,
    ringCount: document.getElementById('goalRingCount')?.textContent?.trim(),
  }), firstTwoIds);
  assert.equal(afterGoalUndo.checkedCount, 2, '#btnGoalUndoReset must restore cleared habits');
  assert.ok(afterGoalUndo.ringCount.startsWith('2/'));

  // Now Reset again and reload to confirm reset persists across reload
  await h.click('#btnGoalResetDay');
  await h.reloadAndWait();
  await h.click('#gtab-mon');
  const afterGoalResetReload = await h.eval(() => ({
    ringCount: document.getElementById('goalRingCount')?.textContent?.trim(),
    checkedLen: document.querySelectorAll('#habitChecklistGrid .habit-checkbox:checked').length,
  }));
  assert.equal(afterGoalResetReload.checkedLen, 0, 'Reset habits must remain cleared after reload');
  assert.ok(afterGoalResetReload.ringCount.startsWith('0/'));

  // 2) Workout Reset Day + Preserve rebyld_circuit_config_v1 + Undo
  await h.click('#tab-d1');
  // Customize pullups sets to 4 so we verify circuit config is preserved on day reset
  await h.click('#d1 .wu-foundation[data-log-key="foundation_pullups"] [data-circuit-action="inc-sets"]');
  // Check off set 0 and an exercise
  await h.click('#d1 .wu-foundation[data-log-key="foundation_pullups"] .cset-done-btn[data-set-idx="0"]');
  await h.click('#d1 tr.ex-row[data-ex-id="ex_db_row"] .ex-complete-btn');

  await h.click('#d1 #btnWorkoutResetDay, #d1 .btn-workout-reset');
  const afterWorkoutReset = await h.eval(() => {
    const undoBar = document.getElementById('workoutResetUndoBar');
    const cfg = JSON.parse(localStorage.getItem('rebyld_circuit_config_v1') || '{}');
    return {
      exRowDone: document.querySelector('#d1 tr.ex-row[data-ex-id="ex_db_row"]')?.classList.contains('completed'),
      doneSetsInD1: document.querySelectorAll('#d1 .cset-done-btn[aria-pressed="true"]').length,
      pullupsConfigSets: cfg?.foundation_pullups?.targetSets,
      undoVisible: Boolean(undoBar && !undoBar.hidden && getComputedStyle(undoBar).display !== 'none'),
    };
  });
  assert.equal(afterWorkoutReset.exRowDone, false, 'Day workout reset must clear completed exercises');
  assert.equal(afterWorkoutReset.doneSetsInD1, 0, 'Day workout reset must clear completed set checks');
  assert.equal(afterWorkoutReset.pullupsConfigSets, 4, 'rebyld_circuit_config_v1 must be preserved on workout reset');
  assert.equal(afterWorkoutReset.undoVisible, true, '#workoutResetUndoBar must appear');

  await h.click('#btnWorkoutUndoReset');
  const afterWorkoutUndo = await h.eval(() => ({
    exRowDone: document.querySelector('#d1 tr.ex-row[data-ex-id="ex_db_row"]')?.classList.contains('completed'),
    doneSetsInD1: document.querySelectorAll('#d1 .cset-done-btn[aria-pressed="true"]').length,
  }));
  assert.equal(afterWorkoutUndo.exRowDone, true, '#btnWorkoutUndoReset must restore completed exercises');
  assert.equal(afterWorkoutUndo.doneSetsInD1, 1, '#btnWorkoutUndoReset must restore logged sets');

  // 3) Water .ws-item <button> keyboard activation, validation, default 3500ml goal, and reset persistence
  const waterInit = await h.eval(() => {
    const items = [...document.querySelectorAll('.water-slots .ws-item')];
    return {
      goalMl: window.__waterGoalMl,
      allButtons: items.every((el) => el.tagName === 'BUTTON'),
      count: items.length,
    };
  });
  assert.equal(waterInit.goalMl, 3500, 'Default window.__waterGoalMl must be 3500');
  assert.equal(waterInit.allButtons, true, 'All .ws-item slots must be <button> elements');
  assert.ok(waterInit.count >= 5);

  // Activate first .ws-item via keyboard (Space/Enter)
  await h.eval(() => {
    const first = document.querySelector('.water-slots .ws-item');
    first.scrollIntoView({ block: 'center', behavior: 'instant' });
    first.focus();
  });
  await h.pressSpace();

  const afterKeySlot = await h.eval(() => {
    const first = document.querySelector('.water-slots .ws-item');
    return {
      checked: first.classList.contains('checked'),
      pressed: first.getAttribute('aria-pressed'),
      val: document.getElementById('waterLoggedVal')?.textContent?.trim(),
      stored: JSON.parse(localStorage.getItem('rebyld_water_v1') || '{}'),
    };
  });
  assert.equal(afterKeySlot.checked, true, 'Keyboard Space must toggle .ws-item');
  assert.equal(afterKeySlot.pressed, 'true');
  assert.equal(afterKeySlot.val, '0.50L');
  assert.ok(Object.keys(afterKeySlot.stored).length >= 1, 'rebyld_water_v1 must persist slot selection');

  // Invalid custom water inputs (-10, 5000)
  for (const invalidVal of ['-10', '5000']) {
    await h.setInputValue('#inputWaterCustom', invalidVal);
    await h.click('#btnWaterCustomLog');
    const errState = await h.eval(() => {
      const errEl = document.getElementById('waterCustomError');
      return {
        exists: Boolean(errEl),
        hidden: errEl ? errEl.hidden : true,
        text: errEl?.textContent?.trim() || '',
        val: document.getElementById('waterLoggedVal')?.textContent?.trim(),
      };
    });
    assert.equal(errState.exists, true, '#waterCustomError must exist');
    assert.equal(errState.hidden, false, `#waterCustomError must be visible for invalid value ${invalidVal}`);
    assert.ok(errState.text.length > 0, '#waterCustomError must have descriptive message');
    assert.equal(errState.val, '0.50L', 'Invalid custom input must not alter water total');
  }

  // Valid custom water input (250) clears error and adds
  await h.setInputValue('#inputWaterCustom', '250');
  await h.click('#btnWaterCustomLog');
  const afterValidWater = await h.eval(() => ({
    errHidden: document.getElementById('waterCustomError')?.hidden,
    val: document.getElementById('waterLoggedVal')?.textContent?.trim(),
  }));
  assert.equal(afterValidWater.errHidden, true, '#waterCustomError should hide on valid input');
  assert.equal(afterValidWater.val, '0.75L');

  // Reset water and verify persistence across reload
  await h.click('#btnWaterReset');
  const afterWaterReset = await h.eval(() => ({
    val: document.getElementById('waterLoggedVal')?.textContent?.trim(),
    checkedSlots: document.querySelectorAll('.water-slots .ws-item.checked').length,
  }));
  assert.equal(afterWaterReset.val, '0.00L');
  assert.equal(afterWaterReset.checkedSlots, 0);

  await h.reloadAndWait();
  const afterWaterReload = await h.eval(() => ({
    val: document.getElementById('waterLoggedVal')?.textContent?.trim(),
    checkedSlots: document.querySelectorAll('.water-slots .ws-item.checked').length,
  }));
  assert.equal(afterWaterReload.val, '0.00L', 'Water reset must persist across reload');
  assert.equal(afterWaterReload.checkedSlots, 0);

  h.assertZeroErrors('T1.3');
  console.log('  PASS T1.3');
}

async function testT2_1_ConfigurableCircuitAndJsonRoundTrip(h) {
  console.log('Running T2.1 — R2 Configurable Sets, Per-Set Rep Logging & JSON Round-Trip...');
  await h.resetCleanState();

  // Align both Section 00 and Section 02 on Monday (#gtab-mon & #tab-d1) for deterministic two-way sync
  await h.click('#gtab-mon');
  await h.click('#tab-d1');

  // Helper expression inside browser to locate an exercise's circuit card inside a root container
  const findCardCode = `(rootSel, logKey) => {
    const root = document.querySelector(rootSel);
    if (!root) return null;
    return (
      root.querySelector('.wu-foundation[data-log-key="' + logKey + '"]') ||
      root.querySelector('.circuit-ex-card[data-log-key="' + logKey + '"]') ||
      root.querySelector('[data-log-key="' + logKey + '"]')?.closest('.circuit-ex-card, .circuit-tracker-card, .wu-foundation') ||
      root.querySelector('[data-log-key="' + logKey + '"]')
    );
  }`;

  // 1) Configure Pull-ups = 5 sets, 5 reps (via steppers in #goalCircuitCard)
  await h.clickElByEval(
    (code, key) => new Function(`return (${code})`)()('#goalCircuitCard', key)?.querySelector('[data-circuit-action="inc-sets"]'),
    findCardCode,
    'foundation_pullups'
  );
  await h.clickElByEval(
    (code, key) => new Function(`return (${code})`)()('#goalCircuitCard', key)?.querySelector('[data-circuit-action="inc-sets"]'),
    findCardCode,
    'foundation_pullups'
  );
  // Test targetReps stepper + input on pullups
  await h.setElementInputValue(
    (code, key) => new Function(`return (${code})`)()('#goalCircuitCard', key)?.querySelector('[data-circuit-field="targetReps"]'),
    '6',
    findCardCode,
    'foundation_pullups'
  );
  await h.clickElByEval(
    (code, key) => new Function(`return (${code})`)()('#goalCircuitCard', key)?.querySelector('[data-circuit-action="dec-reps"]'),
    findCardCode,
    'foundation_pullups'
  );

  // 2) Configure Push-ups = 4 sets, 12 reps (via numeric input + stepper in #d1)
  await h.setElementInputValue(
    (code, key) => new Function(`return (${code})`)()('#d1', key)?.querySelector('[data-circuit-field="targetSets"]'),
    '4',
    findCardCode,
    'foundation_pushups'
  );
  await h.clickElByEval(
    (code, key) => new Function(`return (${code})`)()('#d1', key)?.querySelector('[data-circuit-action="inc-reps"]'),
    findCardCode,
    'foundation_pushups'
  );
  await h.clickElByEval(
    (code, key) => new Function(`return (${code})`)()('#d1', key)?.querySelector('[data-circuit-action="inc-reps"]'),
    findCardCode,
    'foundation_pushups'
  );

  // 3) Configure Squats = 3 sets, 20 reps (verify inc + dec independence)
  await h.clickElByEval(
    (code, key) => new Function(`return (${code})`)()('#goalCircuitCard', key)?.querySelector('[data-circuit-action="inc-sets"]'),
    findCardCode,
    'foundation_squats'
  );
  await h.clickElByEval(
    (code, key) => new Function(`return (${code})`)()('#goalCircuitCard', key)?.querySelector('[data-circuit-action="dec-sets"]'),
    findCardCode,
    'foundation_squats'
  );
  await h.setElementInputValue(
    (code, key) => new Function(`return (${code})`)()('#goalCircuitCard', key)?.querySelector('[data-circuit-field="targetReps"]'),
    '20',
    findCardCode,
    'foundation_squats'
  );

  // Verify dynamic per-set row counts (S1..SN) in BOTH #goalCircuitCard and #d1
  const setCounts = await h.eval((code) => {
    const find = new Function(`return (${code})`)();
    const read = (root, key) => {
      const card = find(root, key);
      return {
        setsVal: Number(card?.querySelector('[data-circuit-field="targetSets"]')?.value),
        repsVal: Number(card?.querySelector('[data-circuit-field="targetReps"]')?.value),
        rowCount: card?.querySelectorAll('.cset-rep-input').length || 0,
        labels: [...(card?.querySelectorAll('.cset-label') || [])].map((el) => el.textContent.trim()),
      };
    };
    return {
      goalPull: read('#goalCircuitCard', 'foundation_pullups'),
      goalPush: read('#goalCircuitCard', 'foundation_pushups'),
      goalSquat: read('#goalCircuitCard', 'foundation_squats'),
      d1Pull: read('#d1', 'foundation_pullups'),
      d1Push: read('#d1', 'foundation_pushups'),
      d1Squat: read('#d1', 'foundation_squats'),
      cfg: JSON.parse(localStorage.getItem('rebyld_circuit_config_v1') || '{}'),
    };
  }, findCardCode);

  assert.equal(setCounts.goalPull.rowCount, 5);
  assert.equal(setCounts.d1Pull.rowCount, 5);
  assert.deepEqual(setCounts.goalPull.labels, ['S1', 'S2', 'S3', 'S4', 'S5']);
  assert.equal(setCounts.goalPull.repsVal, 5);

  assert.equal(setCounts.goalPush.rowCount, 4);
  assert.equal(setCounts.d1Push.rowCount, 4);
  assert.equal(setCounts.goalPush.repsVal, 12);

  assert.equal(setCounts.goalSquat.rowCount, 3);
  assert.equal(setCounts.d1Squat.rowCount, 3);
  assert.equal(setCounts.goalSquat.repsVal, 20);

  assert.equal(setCounts.cfg.foundation_pullups?.targetSets, 5);
  assert.equal(setCounts.cfg.foundation_pullups?.targetReps, 5);
  assert.equal(setCounts.cfg.foundation_pushups?.targetSets, 4);
  assert.equal(setCounts.cfg.foundation_pushups?.targetReps, 12);
  assert.equal(setCounts.cfg.foundation_squats?.targetSets, 3);
  assert.equal(setCounts.cfg.foundation_squats?.targetReps, 20);

  // 4) Log distinct per-set completed reps and toggle .cset-done-btn checks
  const pullReps = [5, 4, 4, 3, 2]; // sum = 18 (> 10-15 cap -> triggers advisory!)
  for (let i = 0; i < pullReps.length; i++) {
    await h.setElementInputValue(
      (code, idx) =>
        new Function(`return (${code})`)()('#goalCircuitCard', 'foundation_pullups')?.querySelector(
          `.cset-rep-input[data-set-idx="${idx}"]`
        ),
      String(pullReps[i]),
      findCardCode,
      i
    );
    await h.clickElByEval(
      (code, idx) =>
        new Function(`return (${code})`)()('#goalCircuitCard', 'foundation_pullups')?.querySelector(
          `.cset-done-btn[data-set-idx="${idx}"]`
        ),
      findCardCode,
      i
    );
  }

  // Push-ups in #d1: [12, 12, 10, 8], test partial completion (sets 0..2 = 3/4 sets, 34 reps), then complete set 3 (42 reps)
  const pushReps = [12, 12, 10, 8];
  for (let i = 0; i < pushReps.length; i++) {
    await h.setElementInputValue(
      (code, idx) =>
        new Function(`return (${code})`)()('#d1', 'foundation_pushups')?.querySelector(
          `.cset-rep-input[data-set-idx="${idx}"]`
        ),
      String(pushReps[i]),
      findCardCode,
      i
    );
    if (i < 3) {
      await h.clickElByEval(
        (code, idx) =>
          new Function(`return (${code})`)()('#d1', 'foundation_pushups')?.querySelector(
            `.cset-done-btn[data-set-idx="${idx}"]`
          ),
        findCardCode,
        i
      );
    }
  }

  const partialPushSync = await h.eval((code) => {
    const find = new Function(`return (${code})`)();
    const goalPushText = find('#goalCircuitCard', 'foundation_pushups')?.textContent || '';
    const d1BarText = document.querySelector('#d1 .daily-volume-bar')?.textContent || '';
    return { goalPushText, d1BarText };
  }, findCardCode);
  assert.ok(
    partialPushSync.goalPushText.includes('3 / 4') || partialPushSync.goalPushText.includes('3/4'),
    `Expected partial push-up 3/4 sets in #goalCircuitCard, got: ${partialPushSync.goalPushText}`
  );
  assert.ok(
    partialPushSync.goalPushText.includes('34'),
    `Expected only completed set reps (34) counted in #goalCircuitCard, got: ${partialPushSync.goalPushText}`
  );
  assert.ok(
    partialPushSync.d1BarText.includes('34'),
    `Expected .daily-volume-bar to show 34 completed push-up reps, got: ${partialPushSync.d1BarText}`
  );

  // Check set 3 of push-ups + all 3 sets of squats ([20, 18, 16] = 54)
  await h.clickElByEval(
    (code) =>
      new Function(`return (${code})`)()('#d1', 'foundation_pushups')?.querySelector(
        '.cset-done-btn[data-set-idx="3"]'
      ),
    findCardCode
  );
  const squatReps = [20, 18, 16];
  for (let i = 0; i < squatReps.length; i++) {
    await h.setElementInputValue(
      (code, idx) =>
        new Function(`return (${code})`)()('#goalCircuitCard', 'foundation_squats')?.querySelector(
          `.cset-rep-input[data-set-idx="${idx}"]`
        ),
      String(squatReps[i]),
      findCardCode,
      i
    );
    await h.clickElByEval(
      (code, idx) =>
        new Function(`return (${code})`)()('#d1', 'foundation_squats')?.querySelector(
          `.cset-done-btn[data-set-idx="${idx}"]`
        ),
      findCardCode,
      i
    );
  }

  // Verify two-way sync across #goalCircuitCard, #d1, .daily-volume-bar, Section 00 .habit-live-log, volume cap indicator, and #exerciseModal
  const fullSync = await h.eval((code) => {
    const find = new Function(`return (${code})`)();
    const d1Pull = find('#d1', 'foundation_pullups');
    const goalPull = find('#goalCircuitCard', 'foundation_pullups');
    const d1PullInputs = [...(d1Pull?.querySelectorAll('.cset-rep-input') || [])].map((i) => Number(i.value));
    const d1PullDone = [...(d1Pull?.querySelectorAll('.cset-done-btn') || [])].map(
      (b) => b.getAttribute('aria-pressed') === 'true'
    );
    const barText = document.querySelector('#d1 .daily-volume-bar')?.textContent || '';
    const goalPullText = goalPull?.textContent || '';
    const d1PullCompleted = d1Pull?.classList.contains('completed');
    const habitLiveLog =
      document
        .querySelector('#habitChecklistGrid .habit-checkbox[data-habit-id="ms_am_train"]')
        ?.closest('.habit-card')
        ?.querySelector('.habit-live-log')?.textContent?.trim() || '';
    return { d1PullInputs, d1PullDone, barText, goalPullText, d1PullCompleted, habitLiveLog };
  }, findCardCode);

  assert.deepEqual(fullSync.d1PullInputs, [5, 4, 4, 3, 2], 'Two-way sync to #d1 pull-ups inputs failed');
  assert.deepEqual(fullSync.d1PullDone, [true, true, true, true, true]);
  assert.equal(fullSync.d1PullCompleted, true, 'Completing all pull-ups sets must auto-complete wu_d1_pullups');
  assert.ok(fullSync.barText.includes('18'), `.daily-volume-bar should reflect 18 pull-ups: ${fullSync.barText}`);
  assert.ok(fullSync.barText.includes('42'), `.daily-volume-bar should reflect 42 push-ups: ${fullSync.barText}`);
  assert.ok(fullSync.barText.includes('54'), `.daily-volume-bar should reflect 54 squats: ${fullSync.barText}`);
  assert.ok(
    /12 sets/i.test(fullSync.habitLiveLog) &&
      /18 pull-ups/i.test(fullSync.habitLiveLog) &&
      /42 push-ups/i.test(fullSync.habitLiveLog) &&
      /54 squats/i.test(fullSync.habitLiveLog),
    `Section 00 .habit-live-log must reflect 12 sets · 18 pull-ups, 42 push-ups, 54 squats, got: ${fullSync.habitLiveLog}`
  );
  assert.ok(
    /above daily fatigue cap|10[–-]15/i.test(fullSync.goalPullText),
    `Expected volume cap advisory on pull-ups (18 > 15), got: ${fullSync.goalPullText}`
  );

  // Verify #exerciseModal (#modalRepLogger) sync with foundation_pullups
  await h.click('#d1 .wu-foundation[data-ex-id="wu_d1_pullups"] .btn-ex-demo');
  const modalSync = await h.eval(() => {
    const dlg = document.getElementById('exerciseModal');
    const inputs = [...document.querySelectorAll('#modalSetList .mrl-set-input')].map((i) => Number(i.value));
    const toggles = [...document.querySelectorAll('#modalSetList .btn-mrl-toggle')].map(
      (b) => b.getAttribute('aria-pressed') === 'true'
    );
    const summary = document.getElementById('modalLogSummary')?.textContent || '';
    return { open: dlg?.open, inputs, toggles, summary };
  });
  assert.equal(modalSync.open, true);
  assert.deepEqual(modalSync.inputs, [5, 4, 4, 3, 2], '#modalRepLogger must show all 5 logged sets');
  assert.deepEqual(modalSync.toggles, [true, true, true, true, true]);
  assert.ok(modalSync.summary.includes('5 sets') && modalSync.summary.includes('18 reps'), modalSync.summary);
  await h.click('#modalCloseBtn');

  // 5) Day switching isolation (MON -> TUE -> MON)
  await h.click('#gtab-tue');
  await h.click('#tab-d2');
  const tueState = await h.eval((code) => {
    const find = new Function(`return (${code})`)();
    const tuePull = find('#goalCircuitCard', 'foundation_pullups');
    const d2Pull = find('#d2', 'foundation_pullups');
    return {
      tueRowCount: tuePull?.querySelectorAll('.cset-rep-input').length || 0,
      tueDoneCount: tuePull?.querySelectorAll('.cset-done-btn[aria-pressed="true"]').length || 0,
      d2DoneCount: d2Pull?.querySelectorAll('.cset-done-btn[aria-pressed="true"]').length || 0,
    };
  }, findCardCode);
  assert.equal(tueState.tueRowCount, 5, 'Unlogged Tuesday must inherit configured 5 sets from circuitConfig');
  assert.equal(tueState.tueDoneCount, 0, 'Tuesday must have 0 completed sets initially');
  assert.equal(tueState.d2DoneCount, 0);

  await h.click('#gtab-mon');
  await h.click('#tab-d1');

  // 6) Reload persistence
  await h.reloadAndWait();
  await h.click('#gtab-mon');
  await h.click('#tab-d1');

  const afterReload = await h.eval((code) => {
    const find = new Function(`return (${code})`)();
    const pullCard = find('#goalCircuitCard', 'foundation_pullups');
    const pushCard = find('#d1', 'foundation_pushups');
    const squatCard = find('#goalCircuitCard', 'foundation_squats');
    return {
      pullVals: [...(pullCard?.querySelectorAll('.cset-rep-input') || [])].map((i) => Number(i.value)),
      pushVals: [...(pushCard?.querySelectorAll('.cset-rep-input') || [])].map((i) => Number(i.value)),
      squatVals: [...(squatCard?.querySelectorAll('.cset-rep-input') || [])].map((i) => Number(i.value)),
      pullDoneCount: pullCard?.querySelectorAll('.cset-done-btn[aria-pressed="true"]').length,
      pushDoneCount: pushCard?.querySelectorAll('.cset-done-btn[aria-pressed="true"]').length,
      squatDoneCount: squatCard?.querySelectorAll('.cset-done-btn[aria-pressed="true"]').length,
    };
  }, findCardCode);
  assert.deepEqual(afterReload.pullVals, [5, 4, 4, 3, 2]);
  assert.deepEqual(afterReload.pushVals, [12, 12, 10, 8]);
  assert.deepEqual(afterReload.squatVals, [20, 18, 16]);
  assert.equal(afterReload.pullDoneCount, 5);
  assert.equal(afterReload.pushDoneCount, 4);
  assert.equal(afterReload.squatDoneCount, 3);

  // 7) JSON Export -> Reset -> JSON Import round-trip
  await h.click('#settingsTrigger');
  await h.waitForSelector('#settingsModal[open]');

  // Capture Blob created by #btnExportJson
  await h.eval(() => {
    window.__capturedExportJsonPromise = null;
    if (!window.__origCreateObjectURL) {
      window.__origCreateObjectURL = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => {
        if (blob && typeof blob.text === 'function') {
          window.__capturedExportJsonPromise = blob.text();
        }
        return window.__origCreateObjectURL(blob);
      };
    }
  });
  await h.click('#btnExportJson');
  const exportedJsonText = await h.eval(async () => await window.__capturedExportJsonPromise);
  assert.ok(exportedJsonText && exportedJsonText.length > 50, 'Exported JSON must not be empty');

  const exportedParsed = JSON.parse(exportedJsonText);
  assert.equal(exportedParsed.app, 'rebyld');
  assert.ok(exportedParsed.data?.rebyld_circuit_config_v1, 'Backup must include rebyld_circuit_config_v1');
  assert.ok(exportedParsed.data?.rebyld_workout_logs_v1, 'Backup must include rebyld_workout_logs_v1');
  assert.ok(exportedParsed.data?.rebyld_workout_completed_v1, 'Backup must include rebyld_workout_completed_v1');

  // Wipe localStorage and reload (clean slate)
  await h.resetCleanState();
  await h.click('#gtab-mon');
  const clearedPullSets = await h.eval((code) => {
    const card = new Function(`return (${code})`)()('#goalCircuitCard', 'foundation_pullups');
    return card?.querySelectorAll('.cset-rep-input').length;
  }, findCardCode);
  assert.equal(clearedPullSets, 3, 'After wipe, default pull-ups sets should return to 3');

  // Import the exported JSON via real file input using CDP DOM.setFileInputFiles
  const tmpBackupFile = path.join(os.tmpdir(), `rebyld-test-backup-${Date.now()}.json`);
  fs.writeFileSync(tmpBackupFile, exportedJsonText, 'utf8');
  try {
    await h.click('#settingsTrigger');
    await h.waitForSelector('#settingsModal[open]');
    const doc = await h.cdp.send('DOM.getDocument', { depth: -1 });
    const inputNode = await h.cdp.send('DOM.querySelector', {
      nodeId: doc.root.nodeId,
      selector: '#inputImportJson',
    });
    assert.ok(inputNode.nodeId, '#inputImportJson nodeId must exist');
    await h.cdp.send('DOM.setFileInputFiles', {
      nodeId: inputNode.nodeId,
      files: [tmpBackupFile],
    });
    await sleep(300);

    const importStatus = await h.eval(() => ({
      status: document.getElementById('backupStatus')?.dataset.status,
      text: document.getElementById('backupStatus')?.textContent?.trim(),
    }));
    assert.equal(importStatus.status, 'success', `JSON import failed: ${importStatus.text}`);
    await h.click('#settingsClose');
    await h.click('#gtab-mon');
    await h.click('#tab-d1');

    const restored = await h.eval((code) => {
      const find = new Function(`return (${code})`)();
      const pullCard = find('#goalCircuitCard', 'foundation_pullups');
      const d1Push = find('#d1', 'foundation_pushups');
      return {
        pullVals: [...(pullCard?.querySelectorAll('.cset-rep-input') || [])].map((i) => Number(i.value)),
        pullDone: pullCard?.querySelectorAll('.cset-done-btn[aria-pressed="true"]').length,
        pushVals: [...(d1Push?.querySelectorAll('.cset-rep-input') || [])].map((i) => Number(i.value)),
        cfg: JSON.parse(localStorage.getItem('rebyld_circuit_config_v1') || '{}'),
      };
    }, findCardCode);

    assert.deepEqual(restored.pullVals, [5, 4, 4, 3, 2], 'Imported JSON must restore pull-up per-set reps');
    assert.equal(restored.pullDone, 5, 'Imported JSON must restore pull-up per-set checks');
    assert.deepEqual(restored.pushVals, [12, 12, 10, 8], 'Imported JSON must restore push-up per-set reps');
    assert.equal(restored.cfg.foundation_pullups?.targetSets, 5);
  } finally {
    fs.rmSync(tmpBackupFile, { force: true });
  }

  h.assertZeroErrors('T2.1');
  console.log('  PASS T2.1');
}

async function testT3_1_HiddenTabRevealsAndScientificAdvisory(h) {
  console.log('Running T3.1 — Hidden Tab .reveal & Scientific Advisory Checks...');
  await h.resetCleanState();

  const checkActiveReveals = async (scopeSel, label) => {
    await h.waitFrames(3);
    const stuck = await h.eval((sel) => {
      const root = document.querySelector(sel);
      if (!root) return [`Missing root ${sel}`];
      const reveals = [...root.querySelectorAll('.reveal')];
      return reveals
        .filter((el) => {
          const st = getComputedStyle(el);
          return st.display !== 'none' && el.offsetParent !== null && parseFloat(st.opacity) === 0;
        })
        .map((el) => `${el.className} (${el.textContent.trim().slice(0, 40)})`);
    }, scopeSel);
    assert.deepEqual(stuck, [], `Found .reveal elements stuck at opacity: 0 in ${label}: ${stuck.join('; ')}`);
  };

  // Plan C -> Sunfast
  await h.click('#planToggle .pt-btn[data-plan="c"]');
  await h.click('#planCDayToggle .pc-btn[data-day="sunfast"]');
  await checkActiveReveals('#panel-c-sunfast', 'Plan C Sunday');

  // Plan A -> weekday & weekend
  await h.click('#planToggle .pt-btn[data-plan="a"]');
  await h.click('#dietToggle .dt-btn[data-day="weekday"]');
  await checkActiveReveals('#panel-weekday', 'Plan A Weekday');
  await h.click('#dietToggle .dt-btn[data-day="weekend"]');
  await checkActiveReveals('#panel-weekend', 'Plan A Weekend');

  // Plan B -> monfri, sat, sun
  await h.click('#planToggle .pt-btn[data-plan="b"]');
  for (const day of ['monfri', 'sat', 'sun']) {
    await h.click(`#planBDayToggle .pb-btn[data-day="${day}"]`);
    await checkActiveReveals(`#panel-b-${day}`, `Plan B ${day}`);
  }

  // Workout panels #d1 - #d7
  for (let d = 1; d <= 7; d++) {
    await h.click(`#tab-d${d}`);
    await checkActiveReveals(`#d${d}`, `Workout #d${d}`);
  }

  // Marathon Burn scientific guardrail advisory
  await h.click('.btn-filter-intensity[data-intensity="burn"]');
  const advisory = await h.eval(() => {
    const workout = document.getElementById('workout');
    if (!workout) return { found: false };
    const candidates = [...workout.querySelectorAll('[id*="guardrail"], [id*="advisory"], [class*="guardrail"], [class*="advisory"], [role="note"], [role="status"], [role="alert"], .callout')];
    const visible = candidates.filter((el) => {
      const st = getComputedStyle(el);
      return !el.hidden && st.display !== 'none' && el.offsetParent !== null && parseFloat(st.opacity) > 0;
    });
    const matched = visible.find((el) => /1,450|3×6|fatigue|guardrail|advisory|deficit|standard/i.test(el.textContent));
    return {
      found: Boolean(matched),
      text: matched?.textContent?.trim() || '',
    };
  });
  assert.equal(advisory.found, true, 'Selecting Marathon Burn must reveal scientific deficit guardrail advisory');
  assert.ok(advisory.text.length > 20);

  await h.click('.btn-filter-intensity[data-intensity="standard"]');
  h.assertZeroErrors('T3.1');
  console.log('  PASS T3.1');
}

async function testT4_1_StressTest(h) {
  console.log('Running T4.1 — Stress Test (70+ rapid consecutive operations)...');
  await h.resetCleanState();

  let ops = 0;
  // 20 rapid habit checkbox toggles
  const habitIds = await h.eval(() =>
    [...document.querySelectorAll('#habitChecklistGrid .habit-checkbox')].map((c) => c.dataset.habitId)
  );
  for (let r = 0; r < 2; r++) {
    for (const id of habitIds) {
      await h.click(`#habitChecklistGrid .habit-checkbox[data-habit-id="${id}"]`);
      ops++;
    }
  }

  // 16 rapid set stepper +/- clicks across circuit exercises
  for (let i = 0; i < 4; i++) {
    await h.click('#goalCircuitCard [data-log-key="foundation_pullups"] [data-circuit-action="inc-sets"]');
    ops++;
    await h.click('#goalCircuitCard [data-log-key="foundation_pushups"] [data-circuit-action="inc-sets"]');
    ops++;
    await h.click('#goalCircuitCard [data-log-key="foundation_pullups"] [data-circuit-action="dec-sets"]');
    ops++;
    await h.click('#goalCircuitCard [data-log-key="foundation_pushups"] [data-circuit-action="dec-sets"]');
    ops++;
  }

  // 12 rapid per-set rep edits & done toggles
  for (let i = 0; i < 3; i++) {
    await h.setElementInputValue(
      (idx) =>
        document
          .querySelector('#goalCircuitCard .circuit-ex-card[data-log-key="foundation_pullups"], #goalCircuitCard [data-log-key="foundation_pullups"]')
          ?.closest('.circuit-ex-card, .circuit-tracker-card')
          ?.querySelector(`.cset-rep-input[data-set-idx="${idx}"]`) ||
        document.querySelectorAll('#goalCircuitCard .cset-rep-input')[idx],
      String(4 + i),
      i
    );
    ops++;
    await h.clickElByEval(
      (idx) => document.querySelectorAll('#goalCircuitCard .cset-done-btn')[idx],
      i
    );
    ops++;
    await h.clickElByEval(
      (idx) => document.querySelectorAll('#goalCircuitCard .cset-done-btn')[idx],
      i
    );
    ops++;
    await h.clickElByEval(
      (idx) => document.querySelectorAll('#goalCircuitCard .cset-done-btn')[idx],
      i
    );
    ops++;
  }

  // 14 rapid day tab switches (#gtab-* and #tab-d*)
  for (const day of ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']) {
    await h.click(`#gtab-${day}`);
    ops++;
  }
  for (let d = 1; d <= 7; d++) {
    await h.click(`#tab-d${d}`);
    ops++;
  }

  // 6 rapid filter switches
  for (const f of ['todo', 'done', 'all']) {
    await h.click(`#habitFilterBar [data-habit-filter="${f}"]`);
    ops++;
  }
  for (const f of ['todo', 'done', 'all']) {
    await h.click(`#workoutFilterBar [data-workout-filter="${f}"]`);
    ops++;
  }

  // 4 resets & undos
  await h.click('#gtab-mon');
  await h.click('#btnGoalResetDay');
  ops++;
  await h.click('#btnGoalUndoReset');
  ops++;
  await h.click('#tab-d1');
  await h.click('#d1 #btnWorkoutResetDay, #d1 .btn-workout-reset');
  ops++;
  await h.click('#btnWorkoutUndoReset');
  ops++;

  assert.ok(ops >= 60, `Expected >= 60 stress operations, executed ${ops}`);

  const consistency = await h.eval(() => {
    const keys = [
      'rebyld_habits_v1',
      'rebyld_circuit_config_v1',
      'rebyld_workout_logs_v1',
      'rebyld_workout_completed_v1',
    ];
    const parsedAll = keys.every((k) => {
      const raw = localStorage.getItem(k);
      if (!raw) return true;
      JSON.parse(raw);
      return true;
    });
    const checkedBoxes = document.querySelectorAll('#habitChecklistGrid .habit-checkbox:checked').length;
    const totalBoxes = document.querySelectorAll('#habitChecklistGrid .habit-checkbox').length;
    const ringCount = document.getElementById('goalRingCount')?.textContent?.trim();
    const ringPct = document.getElementById('goalRingPct')?.textContent?.trim();
    const kcalText = document.getElementById('goalKcalText')?.textContent?.trim();
    const proteinText = document.getElementById('goalProteinText')?.textContent?.trim();
    const hasBadText = [ringCount, ringPct, kcalText, proteinText].some((t) => /NaN|undefined/.test(t || ''));
    return { parsedAll, checkedBoxes, totalBoxes, ringCount, hasBadText };
  });

  assert.equal(consistency.parsedAll, true, 'All storage keys must remain valid JSON after stress test');
  assert.equal(consistency.hasBadText, false, 'UI readouts must contain zero NaN/undefined');
  assert.equal(
    consistency.ringCount,
    `${consistency.checkedBoxes}/${consistency.totalBoxes}`,
    'Ring count must match DOM checkboxes after stress test'
  );

  h.assertZeroErrors('T4.1');
  console.log(`  PASS T4.1 (${ops} rapid ops)`);
}

async function testT5_1_SevenViewportLayoutAudit(h) {
  console.log('Running T5.1 — 7-Viewport Responsive & Layout Audit...');
  await h.resetCleanState();

  // Check one water slot so we also verify .ws-item.checked contrast & readability
  await h.click('.water-slots .ws-item');

  const viewports = [
    { name: 'Galaxy Fold Cover', width: 280, height: 653 },
    { name: 'Narrow Foldable', width: 344, height: 882 },
    { name: 'Mobile', width: 375, height: 812 },
    { name: 'Foldable Unfolded', width: 540, height: 720 },
    { name: 'Inner Foldable', width: 717, height: 820 },
    { name: 'Tablet', width: 768, height: 1024 },
    { name: 'Desktop', width: 1280, height: 800 },
  ];

  for (const vp of viewports) {
    await h.setViewport(vp.width, vp.height);

    const audit = await h.eval(() => {
      const vw = window.innerWidth;
      const docOverflow = document.documentElement.scrollWidth > vw;

      const checkBoxWithinViewport = (selector) => {
        const problems = [];
        document.querySelectorAll(selector).forEach((el) => {
          const st = getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden' || el.offsetParent === null) return;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (r.left < -2 || r.right > vw + 2) {
            problems.push(`${selector} bounds [${Math.round(r.left)}, ${Math.round(r.right)}] outside 0..${vw}`);
          }
        });
        return problems;
      };

      const issues = [
        ...checkBoxWithinViewport('.hero-name'),
        ...checkBoxWithinViewport('.week-bars'),
        ...checkBoxWithinViewport('.circuit-tracker-card'),
        ...checkBoxWithinViewport('#waterTotalText'),
        ...checkBoxWithinViewport('.btn-goal-reset'),
        ...checkBoxWithinViewport('#btnWaterAdd250'),
        ...checkBoxWithinViewport('#btnWaterReset'),
        ...checkBoxWithinViewport('.ws-item'),
      ];

      // Check hero-name text clipping
      const heroName = document.querySelector('.hero-name');
      if (heroName && heroName.scrollWidth > heroName.clientWidth + 2) {
        issues.push(`.hero-name scrollWidth (${heroName.scrollWidth}) > clientWidth (${heroName.clientWidth})`);
      }

      // Check #waterTotalText visibility
      const waterTotal = document.getElementById('waterTotalText');
      if (waterTotal) {
        const wr = waterTotal.getBoundingClientRect();
        const wst = getComputedStyle(waterTotal);
        if (wr.height < 14 || parseFloat(wst.opacity) === 0 || wst.visibility === 'hidden') {
          issues.push(`#waterTotalText unreadable (${wr.width}x${wr.height}, opacity=${wst.opacity})`);
        }
      }

      // Check .ws-item.checked .ws-desc WCAG contrast & opacity
      const checkedWs = document.querySelector('.ws-item.checked');
      let wsContrastOk = true;
      let wsContrastInfo = '';
      if (checkedWs) {
        const desc = checkedWs.querySelector('.ws-desc') || checkedWs;
        const dst = getComputedStyle(desc);
        const bst = getComputedStyle(checkedWs);
        const parseRgba = (str) => {
          const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
          if (!m) return null;
          return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
        };
        const getEffectiveBg = (el) => {
          let cur = el;
          while (cur) {
            const bg = parseRgba(getComputedStyle(cur).backgroundColor);
            if (bg && bg[3] > 0.2) return [bg[0], bg[1], bg[2]];
            cur = cur.parentElement;
          }
          return [9, 10, 15];
        };
        const lum = ([r, g, b]) => {
          const f = (c) => {
            const s = c / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const fg = parseRgba(dst.color);
        const bg = getEffectiveBg(checkedWs);
        if (parseFloat(dst.opacity) < 0.9) {
          wsContrastOk = false;
          wsContrastInfo = `.ws-item.checked .ws-desc opacity too low: ${dst.opacity}`;
        } else if (fg && bg) {
          const l1 = lum([fg[0], fg[1], fg[2]]);
          const l2 = lum(bg);
          const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          if (ratio < 4.5) {
            wsContrastOk = false;
            wsContrastInfo = `.ws-item.checked contrast ${ratio.toFixed(2)} < 4.5`;
          }
        }
      }

      return { vw, scrollWidth: document.documentElement.scrollWidth, docOverflow, issues, wsContrastOk, wsContrastInfo };
    });

    assert.equal(
      audit.docOverflow,
      false,
      `[${vp.name} ${vp.width}x${vp.height}] Horizontal overflow: scrollWidth=${audit.scrollWidth} > innerWidth=${audit.vw}`
    );
    assert.deepEqual(
      audit.issues,
      [],
      `[${vp.name} ${vp.width}x${vp.height}] Layout/clipping issues:\n${audit.issues.join('\n')}`
    );
    assert.equal(audit.wsContrastOk, true, `[${vp.name}] ${audit.wsContrastInfo}`);
  }

  h.assertZeroErrors('T5.1');
  console.log('  PASS T5.1 (all 7 viewports)');
}

async function testT6_1_MalformedStorageAndBackupRegression(h) {
  console.log('Running T6.1 — Malformed localStorage & Backup Import Water Regression...');
  await h.resetCleanState();

  // 1) Seed malformed localStorage shapes and reload
  await h.eval(() => {
    localStorage.setItem('rebyld_habits_v1', '[1,2,3]');
    localStorage.setItem('rebyld_goal_prefs_v1', '"bad"');
    localStorage.setItem(
      'rebyld_weighins_v1',
      JSON.stringify([{ date: 123, kg: 'bad' }, { date: '2026-12-01' }])
    );
  });
  await h.reloadAndWait();
  await h.dismissOnboardingIfOpen();
  h.assertZeroErrors('T6.1 malformed load');

  // Toggle a habit & lunch preference and verify persistence across reload
  await h.click('#gtab-mon');
  await h.click('#habitChecklistGrid .habit-checkbox[data-habit-id="ms_wake_water"]');
  await h.click('#msLunchGroup .ms-btn[data-lunch="soy"]');

  await h.reloadAndWait();
  await h.click('#gtab-mon');
  const recovered = await h.eval(() => ({
    wakeChecked: Boolean(
      document.querySelector('#habitChecklistGrid .habit-checkbox[data-habit-id="ms_wake_water"]')?.checked
    ),
    soyActive: Boolean(document.querySelector('#msLunchGroup .ms-btn[data-lunch="soy"]')?.classList.contains('active')),
  }));
  assert.equal(recovered.wakeChecked, true, 'Habit toggle must persist after recovering from malformed rebyld_habits_v1');
  assert.equal(recovered.soyActive, true, 'Lunch pref must persist after recovering from malformed rebyld_goal_prefs_v1');

  // 2) Primitive numeric JSON in rebyld_habits_v1 must not crash on habit click
  await h.eval(() => {
    localStorage.setItem('rebyld_habits_v1', '123');
  });
  await h.reloadAndWait();
  await h.click('#gtab-mon');
  await h.click('#habitChecklistGrid .habit-checkbox[data-habit-id="ms_wake_water"]');
  const afterNumericHabits = await h.eval(() => ({
    checked: Boolean(
      document.querySelector('#habitChecklistGrid .habit-checkbox[data-habit-id="ms_wake_water"]')?.checked
    ),
    stored: JSON.parse(localStorage.getItem('rebyld_habits_v1') || 'null'),
  }));
  assert.equal(afterNumericHabits.checked, true, 'Habit click must work cleanly after rebyld_habits_v1="123"');
  assert.equal(typeof afterNumericHabits.stored, 'object');
  assert.ok(!Array.isArray(afterNumericHabits.stored) && afterNumericHabits.stored !== null);
  h.assertZeroErrors('T6.1 numeric habits');

  // 3) sanitizeWorkoutLogsObj keeps completed[] aligned when invalid sets[] entries are stripped,
  //    AND 4) Importing backup without rebyld_water_v1 does NOT resurrect stale sessionStorage water
  await h.resetCleanState();
  const monISO = await h.eval(() => {
    const match = (document.getElementById('goalActiveDateBadge')?.textContent || '').match(/\d{4}-\d{2}-\d{2}/);
    // Compute Monday ISO of current week in browser
    const btnMon = document.getElementById('gtab-mon');
    btnMon?.click();
    const m2 = (document.getElementById('goalActiveDateBadge')?.textContent || '').match(/\d{4}-\d{2}-\d{2}/);
    return m2 ? m2[0] : (match ? match[0] : '2026-12-07');
  });

  // Pre-seed stale sessionStorage water that must NOT be resurrected on backup import
  await h.eval(() => {
    sessionStorage.setItem('rebyld_custom_water_v2', '1000');
    sessionStorage.setItem('rebyld_checked_slots_v2', JSON.stringify([0, 1]));
  });

  const backupPayload = {
    app: 'rebyld',
    version: 1,
    data: {
      rebyld_habits_v1: JSON.stringify({ [monISO]: ['ms_wake_water'] }),
      rebyld_workout_logs_v1: JSON.stringify({
        [monISO]: {
          foundation_pullups: {
            sets: [5, 999, -1, null, 4],
            completed: [true, false, false, false, true],
          },
        },
      }),
    },
  };

  const tmpBackupFile = path.join(os.tmpdir(), `rebyld-reg-backup-${Date.now()}.json`);
  fs.writeFileSync(tmpBackupFile, JSON.stringify(backupPayload), 'utf8');
  try {
    await h.click('#settingsTrigger');
    await h.waitForSelector('#settingsModal[open]');
    const doc = await h.cdp.send('DOM.getDocument', { depth: -1 });
    const inputNode = await h.cdp.send('DOM.querySelector', {
      nodeId: doc.root.nodeId,
      selector: '#inputImportJson',
    });
    assert.ok(inputNode.nodeId, '#inputImportJson nodeId must exist');
    await h.cdp.send('DOM.setFileInputFiles', {
      nodeId: inputNode.nodeId,
      files: [tmpBackupFile],
    });
    await sleep(300);

    const importResult = await h.eval((iso) => {
      const status = document.getElementById('backupStatus')?.dataset.status;
      const logs = JSON.parse(localStorage.getItem('rebyld_workout_logs_v1') || '{}');
      const pull = logs?.[iso]?.foundation_pullups || null;
      const waterVal = document.getElementById('waterLoggedVal')?.textContent?.trim();
      const waterLs = localStorage.getItem('rebyld_water_v1');
      return { status, pull, waterVal, waterLs };
    }, monISO);

    assert.equal(importResult.status, 'success', 'Regression backup import must succeed');
    assert.deepEqual(
      importResult.pull?.sets,
      [5, 4],
      `Expected invalid set entries stripped to [5, 4], got ${JSON.stringify(importResult.pull)}`
    );
    assert.deepEqual(
      importResult.pull?.completed,
      [true, true],
      `Expected completed[] aligned to stripped sets [true, true], got ${JSON.stringify(importResult.pull)}`
    );
    assert.equal(
      importResult.waterVal,
      '0.00L',
      `Backup without rebyld_water_v1 must not resurrect stale sessionStorage water (got ${importResult.waterVal})`
    );

    await h.click('#settingsClose');
    await h.reloadAndWait();
    const afterImportReload = await h.eval(() => ({
      waterVal: document.getElementById('waterLoggedVal')?.textContent?.trim(),
    }));
    assert.equal(
      afterImportReload.waterVal,
      '0.00L',
      'Water must remain 0.00L across reload after backup import without rebyld_water_v1'
    );
  } finally {
    fs.rmSync(tmpBackupFile, { force: true });
  }

  h.assertZeroErrors('T6.1');
  console.log('  PASS T6.1');
}

async function testT6_2_MidnightRolloverCheck(h) {
  console.log('Running T6.2 — Midnight Rollover 30s Refresh Check...');

  // Install temporary clock-override & 30s interval capture for rollover testing, then clean up on exit
  const { identifier } = await h.cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      (() => {
        const OrigDate = Date;
        const origSetInterval = window.setInterval.bind(window);
        window.__rebyldIntervals = [];
        window.__mockTodayISO = sessionStorage.getItem('__rebyld_test_mock_iso') || null;

        function mockMillis() {
          if (!window.__mockTodayISO) return null;
          const [y, m, d] = window.__mockTodayISO.split('-').map(Number);
          return new OrigDate(y, m - 1, d, 12, 0, 0, 0).getTime();
        }

        class MockDate extends OrigDate {
          constructor(...args) {
            if (args.length === 0) {
              const ms = mockMillis();
              super(ms !== null ? ms : OrigDate.now());
            } else {
              super(...args);
            }
          }
          static now() {
            const ms = mockMillis();
            return ms !== null ? ms : OrigDate.now();
          }
        }
        window.Date = MockDate;

        if (typeof globalThis.Temporal !== 'undefined' && Temporal.Now && typeof Temporal.Now.plainDateISO === 'function') {
          const origPlainDateISO = Temporal.Now.plainDateISO.bind(Temporal.Now);
          Temporal.Now.plainDateISO = (...args) => {
            if (window.__mockTodayISO && Temporal.PlainDate?.from) {
              return Temporal.PlainDate.from(window.__mockTodayISO);
            }
            return origPlainDateISO(...args);
          };
        }

        window.setInterval = (fn, delay, ...rest) => {
          if (delay === 30000 && typeof fn === 'function') {
            window.__rebyldIntervals.push(fn);
          }
          return origSetInterval(fn, delay, ...rest);
        };
      })();
    `,
  });

  try {
    await h.eval(() => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('rebyld_user_profile', JSON.stringify({ skipped: true }));
      sessionStorage.setItem('__rebyld_test_mock_iso', '2026-12-12');
    });
    await h.reloadAndWait();
    await h.dismissOnboardingIfOpen();

    // Verify starting on mocked Saturday 2026-12-12, log a habit + water slot
    const initBadge = await h.eval(() => document.getElementById('goalActiveDateBadge')?.textContent?.trim() || '');
    assert.ok(initBadge.includes('2026-12-12'), `Expected mocked Saturday 2026-12-12, got: ${initBadge}`);

    await h.click('#habitChecklistGrid .habit-checkbox[data-habit-id="ms_wake_water"]');
    await h.click('.water-slots .ws-item');
    const preRolloverWater = await h.eval(() => document.getElementById('waterLoggedVal')?.textContent?.trim());
    assert.equal(preRolloverWater, '0.50L');

    // Simulate midnight rollover from 2026-12-12 (Sat) -> 2026-12-13 (Sun) and trigger 30s interval
    await h.eval(() => {
      window.__mockTodayISO = '2026-12-13';
      sessionStorage.setItem('__rebyld_test_mock_iso', '2026-12-13');
      if (Array.isArray(window.__rebyldIntervals)) {
        window.__rebyldIntervals.forEach((fn) => fn());
      }
    });
    await h.waitFrames(2);

    const afterRollover = await h.eval(() => ({
      badge: document.getElementById('goalActiveDateBadge')?.textContent?.trim() || '',
      sunActive: Boolean(document.getElementById('gtab-sun')?.classList.contains('active')),
      sunToday: Boolean(document.getElementById('gtab-sun')?.classList.contains('is-today')),
      checkedNow: document.querySelectorAll('#habitChecklistGrid .habit-checkbox:checked').length,
      waterNow: document.getElementById('waterLoggedVal')?.textContent?.trim(),
      habitsStore: JSON.parse(localStorage.getItem('rebyld_habits_v1') || '{}'),
      waterStore: JSON.parse(localStorage.getItem('rebyld_water_v1') || '{}'),
    }));

    assert.ok(
      afterRollover.badge.includes('2026-12-13') && /Sunday/i.test(afterRollover.badge),
      `Expected Today · Sunday (2026-12-13) after midnight rollover, got: ${afterRollover.badge}`
    );
    assert.equal(afterRollover.sunActive, true, '#gtab-sun should become active on midnight rollover');
    assert.equal(afterRollover.sunToday, true, '#gtab-sun should get .is-today on midnight rollover');
    assert.equal(afterRollover.checkedNow, 0, 'New day Sunday must start with 0 checked habits');
    assert.equal(afterRollover.waterNow, '0.00L', 'New day Sunday must reset displayed water to 0.00L');
    assert.ok(
      Array.isArray(afterRollover.habitsStore['2026-12-12']) &&
        afterRollover.habitsStore['2026-12-12'].includes('ms_wake_water'),
      'Previous day 2026-12-12 habits must remain preserved in localStorage'
    );
    assert.ok(
      afterRollover.waterStore['2026-12-12']?.slots?.length === 1,
      'Previous day 2026-12-12 water must remain preserved in localStorage'
    );

    h.assertZeroErrors('T6.2');
    console.log('  PASS T6.2');
  } finally {
    await h.cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier }).catch(() => {});
    await h.resetCleanState();
  }
}

// ================================================================
// RUNNER
// ================================================================

async function main() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rebyld-chrome-'));
  let server = null;
  let chromeProc = null;
  let cdp = null;

  try {
    const srv = await startStaticServer(REPO_ROOT);
    server = srv.server;
    console.log(`Static server listening at ${srv.baseUrl}`);

    const chrome = await launchChrome(userDataDir);
    chromeProc = chrome.proc;

    cdp = new CDPClient(chrome.wsUrl);
    await cdp.connect();

    const harness = new BrowserHarness(cdp, srv.baseUrl);
    await harness.init();
    await harness.navigateAndWait();
    await harness.dismissOnboardingIfOpen();

    await testT1_1_HabitToggleFocusFilterPersistence(harness);
    await testT1_2_ExerciseToggleModalAndTableGeometry(harness);
    await testT1_3_ResetsUndoAndWaterValidation(harness);
    await testT2_1_ConfigurableCircuitAndJsonRoundTrip(harness);
    await testT3_1_HiddenTabRevealsAndScientificAdvisory(harness);
    await testT4_1_StressTest(harness);
    await testT5_1_SevenViewportLayoutAudit(harness);
    await testT6_1_MalformedStorageAndBackupRegression(harness);
    await testT6_2_MidnightRolloverCheck(harness);

    console.log('\nALL BROWSER SUITE CHECKS PASSED WITH ZERO ERRORS.');
  } finally {
    if (cdp) {
      await cdp.close().catch(() => {});
    }
    if (chromeProc && !chromeProc.killed) {
      chromeProc.kill('SIGTERM');
      await sleep(300);
      if (!chromeProc.killed) chromeProc.kill('SIGKILL');
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('\nBROWSER SUITE FAILED:', err);
  process.exitCode = 1;
});
