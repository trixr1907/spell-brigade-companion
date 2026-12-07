// Visuelle Verifikation: Overflow, kaputte Bilder, Kontrast, Frame-Zeiten.
// Aufruf: node scripts/verify-visual.mjs   (vorher: npm run build)
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;
const OUT_DIR = path.resolve('node_modules', '.cache', 'visual');

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'tablet', width: 820, height: 1180, isMobile: false, hasTouch: false },
  { name: 'desktop', width: 1440, height: 900, isMobile: false, hasTouch: false },
  { name: 'ultrawide', width: 3840, height: 1080, isMobile: false, hasTouch: false },
];

function loadPlaywright() {
  const local = createRequire(path.resolve('package.json'));
  try {
    return local('playwright');
  } catch {
    const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
    return createRequire(path.join(globalRoot, 'noop.js'))('playwright');
  }
}

async function waitForServer(timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(URL);
      if (res.ok) return;
    } catch {
      /* Server startet noch */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Preview-Server nicht erreichbar');
}

function stopServer(child) {
  if (!child || child.killed) return;
  if (process.platform === 'win32') {
    try {
      execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' });
    } catch {
      /* bereits beendet */
    }
  } else {
    child.kill('SIGTERM');
  }
}

/** Läuft im Browser: sammelt Layout-, Bild- und Kontrastprobleme. */
function inspectPage() {
  const parse = (value) => {
    const m = value.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  const lum = (c) => {
    const f = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a);
    const l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const root = document.documentElement;
  const overflowX = root.scrollWidth - root.clientWidth;

  const brokenImages = [...document.images]
    .filter((img) => !img.complete || img.naturalWidth === 0)
    .map((img) => img.currentSrc || img.src)
    .slice(0, 20);

  const zeroSizeImages = [...document.images]
    .filter((img) => {
      const r = img.getBoundingClientRect();
      return img.complete && img.naturalWidth > 0 && (r.width < 1 || r.height < 1);
    })
    .map((img) => img.currentSrc || img.src)
    .slice(0, 20);

  const clipped = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > root.clientWidth + 1 && getComputedStyle(el).position !== 'fixed') {
      const owner = el.closest('[class*="overflow-x-auto"], [class*="overflow-auto"], [class*="overflow-hidden"]');
      if (!owner) clipped.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`);
    }
    if (clipped.length >= 15) break;
  }

  const lowContrast = [];
  let skipped = 0;
  let checked = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.textContent.trim();
    const el = node.parentElement;
    if (!text || !el || seen.has(el)) continue;
    seen.add(el);
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
    // Visuell verborgener Text (sr-only) ist für Sehende nicht sichtbar und fällt nicht unter die Kontrastregel.
    if (el.closest('.sr-only')) continue;

    let fg = parse(style.color);
    if (!fg) {
      skipped += 1;
      continue;
    }
    let bg = null;
    let hasImage = false;
    let cur = el;
    while (cur) {
      const cs = getComputedStyle(cur);
      if (cs.backgroundImage !== 'none') hasImage = true;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) {
        bg = bg ? over(bg, c) : c;
        if (c.a >= 1) break;
      }
      cur = cur.parentElement;
    }
    if (!bg || bg.a < 1) bg = over(bg ?? { r: 0, g: 0, b: 0, a: 0 }, { r: 0, g: 0, b: 0, a: 1 });
    if (fg.a < 1) fg = over(fg, bg);
    const size = parseFloat(style.fontSize);
    const bold = Number(style.fontWeight) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const min = large ? 3 : 4.5;
    const r = ratio(fg, bg);
    checked += 1;
    if (r < min) {
      lowContrast.push({
        text: text.slice(0, 40),
        ratio: Math.round(r * 100) / 100,
        min,
        overImage: hasImage,
        el: `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 50)}`,
      });
    }
  }
  lowContrast.sort((a, b) => a.ratio - b.ratio);

  return {
    overflowX,
    brokenImages,
    zeroSizeImages,
    clipped,
    contrast: { checked, skipped, failing: lowContrast.length, worst: lowContrast.slice(0, 12) },
    runningAnimations: document.getAnimations().length,
  };
}

/** Misst Frame-Zeiten im Browser über requestAnimationFrame. */
function startFrameProbe(page, ms) {
  return page.evaluate(
    (duration) =>
      new Promise((resolve) => {
        const deltas = [];
        const start = performance.now();
        let last = start;
        const tick = (now) => {
          deltas.push(now - last);
          last = now;
          if (now - start < duration) requestAnimationFrame(tick);
          else {
            const sorted = [...deltas].sort((a, b) => a - b);
            const avg = deltas.reduce((s, v) => s + v, 0) / deltas.length;
            resolve({
              frames: deltas.length,
              avgMs: Math.round(avg * 10) / 10,
              fps: Math.round(1000 / avg),
              p95Ms: Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10,
              worstMs: Math.round(sorted[sorted.length - 1] * 10) / 10,
              slowFramesPct: Math.round((deltas.filter((d) => d > 20).length / deltas.length) * 1000) / 10,
            });
          }
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
}

async function exercisePage(page, viewport) {
  const probe = startFrameProbe(page, 2500);
  const { width, height } = viewport;
  for (let i = 0; i < 40; i += 1) {
    await page.mouse.move((width * (i + 1)) / 41, (height * ((i * 7) % 10 + 1)) / 11);
    await page.waitForTimeout(25);
  }
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(200);
  await page.mouse.wheel(0, -600);
  return probe;
}

async function main() {
  if (!existsSync('dist/index.html')) throw new Error('dist/ fehlt: zuerst npm run build ausführen');
  mkdirSync(OUT_DIR, { recursive: true });

  const { chromium } = loadPlaywright();
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    shell: true,
    stdio: 'ignore',
  });

  const report = [];
  let browser = null;
  try {
    await waitForServer(30000);
    browser = await chromium.launch();

    for (const reducedMotion of ['no-preference', 'reduce']) {
      for (const vp of VIEWPORTS) {
        if (reducedMotion === 'reduce' && !['mobile', 'tablet', 'desktop', 'ultrawide'].includes(vp.name)) continue;
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          isMobile: vp.isMobile,
          hasTouch: vp.hasTouch,
          reducedMotion,
          colorScheme: 'dark',
        });
        const page = await context.newPage();
        const consoleErrors = [];
        const failedRequests = [];
        page.on('console', (m) => {
          if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200));
        });
        page.on('pageerror', (e) => consoleErrors.push(String(e.message).slice(0, 200)));
        page.on('response', (r) => {
          if (r.status() >= 400) failedRequests.push(`${r.status()} ${r.url()}`);
        });

        await page.goto(URL, { waitUntil: 'networkidle' });
        await page.waitForTimeout(900);

        const result = inspectPage
          ? await page.evaluate(inspectPage)
          : null;
        const frames = reducedMotion === 'no-preference' ? await exercisePage(page, vp) : null;
        const shot = path.join(OUT_DIR, `${vp.name}-${reducedMotion}.png`);
        await page.screenshot({ path: shot, fullPage: false });
        const shotFull = path.join(OUT_DIR, `${vp.name}-${reducedMotion}-full.png`);
        await page.screenshot({ path: shotFull, fullPage: true });

        report.push({
          viewport: `${vp.name} ${vp.width}x${vp.height}`,
          reducedMotion,
          ...result,
          frames,
          consoleErrors: consoleErrors.slice(0, 10),
          failedRequests: [...new Set(failedRequests)].slice(0, 10),
          screenshot: shot,
        });
        await context.close();
      }
    }
  } finally {
    if (browser) await browser.close();
    stopServer(server);
  }

  const reportPath = path.join(OUT_DIR, 'report.json');
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  console.log(`REPORT=${reportPath}`);
}

main().catch((err) => {
  console.error('VERIFY_FAILED', err);
  process.exitCode = 1;
});