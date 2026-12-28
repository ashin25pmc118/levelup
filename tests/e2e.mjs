import { execSync, spawn } from 'child_process';
import fs from 'fs';
import { chromium } from 'playwright';

const PREVIEW_PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;

function getBrowserExecutable() {
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH) {
    return process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  }
  try {
    const bundled = chromium.executablePath();
    if (bundled && fs.existsSync(bundled)) return undefined;
  } catch {
    // Fall back below
  }

  const localPlaywrightDir = process.env.LOCALAPPDATA
    ? `${process.env.LOCALAPPDATA}\\ms-playwright`
    : null;
  if (localPlaywrightDir && fs.existsSync(localPlaywrightDir)) {
    for (const entry of fs.readdirSync(localPlaywrightDir)) {
      if (entry.startsWith('chromium_headless_shell-')) {
        const candidate = `${localPlaywrightDir}\\${entry}\\chrome-headless-shell-win64\\chrome-headless-shell.exe`;
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }

  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome'
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait and retry
    }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

async function main() {
  const server = spawn(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { stdio: 'pipe' }
  );

  let browser;
  try {
    await waitForServer(BASE_URL);
    const executablePath = getBrowserExecutable();
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {})
    });

    // 1. Phone viewport: mount, onboarding dismissal, scroll, back nav, and zero overflow
    const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await phoneCtx.newPage();
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('levelup_onboarding_completed', 'true');
    });

    await page.goto(`${BASE_URL}/#/today`, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1', { timeout: 10000 });

    const scrollMetrics = await page.evaluate(() => {
      window.scrollTo(0, 320);
      const docEl = document.scrollingElement;
      return {
        tagName: docEl ? docEl.tagName : null,
        scrollY: window.scrollY,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        fontFamily: getComputedStyle(document.body).fontFamily
      };
    });

    if (scrollMetrics.tagName !== 'HTML') {
      throw new Error(`Expected HTML scrollingElement, got ${scrollMetrics.tagName}`);
    }
    if (scrollMetrics.scrollY <= 0) {
      throw new Error(`Vertical scroll failed on #/today (scrollY=${scrollMetrics.scrollY})`);
    }
    if (scrollMetrics.scrollWidth > scrollMetrics.innerWidth + 1) {
      throw new Error(`Horizontal overflow detected: ${scrollMetrics.scrollWidth} > ${scrollMetrics.innerWidth}`);
    }

    // Test +250 ml water quick-add persists to localStorage
    await page.getByRole('button', { name: '+250 ml', exact: true }).click();
    await page.waitForTimeout(200);
    const hydrationMl = await page.evaluate(() => {
      const raw = localStorage.getItem('levelup_hydration_state');
      return raw ? JSON.parse(raw).currentMl : 0;
    });
    if (hydrationMl < 250) {
      throw new Error(`Expected hydration currentMl >= 250 after quick-add, got ${hydrationMl}`);
    }

    // Verify Bedside Mode is removed on Schedule hub & test Reminders finished/expired view
    await page.goto(`${BASE_URL}/#/schedule`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Timetable & Day Modes', { timeout: 5000 });
    const hasBedside = await page.locator('text=Bedside Mode').count();
    if (hasBedside > 0) {
      throw new Error('Bedside Mode should be removed from Schedule hub');
    }

    await page.evaluate(() => {
      const expiredReminders = [
        {
          id: 'exp_missed',
          title: 'Yesterday expired reminder',
          dueDate: '2026-12-20',
          dueTime: '09:00',
          recurringType: 'none',
          isCompleted: false,
          createdAt: '2026-12-20T08:00:00Z'
        },
        {
          id: 'exp_done',
          title: 'Yesterday done reminder',
          dueDate: '2026-12-20',
          dueTime: '11:00',
          recurringType: 'none',
          isCompleted: true,
          lastCompletedDate: '2026-12-20',
          createdAt: '2026-12-20T08:00:00Z'
        }
      ];
      localStorage.setItem('levelup_reminders', JSON.stringify(expiredReminders));
    });
    await page.goto(`${BASE_URL}/#/schedule/reminders`, { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('text=Finished & Past (2)', { timeout: 5000 });
    await page.waitForSelector('text=Not done (Expired)', { timeout: 5000 });
    await page.waitForSelector('text=Done', { timeout: 5000 });

    await page.goto(`${BASE_URL}/#/schedule/alarms`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Alarms', { timeout: 5000 });

    await phoneCtx.close();

    // 2. Desktop viewport: Command Palette (Ctrl+K)
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dPage = await desktopCtx.newPage();
    dPage.on('pageerror', err => errors.push(err.message));
    await dPage.addInitScript(() => {
      localStorage.setItem('levelup_onboarding_completed', 'true');
    });
    await dPage.goto(`${BASE_URL}/#/today`, { waitUntil: 'networkidle' });
    await dPage.waitForSelector('h1', { timeout: 10000 });

    await dPage.keyboard.press('Control+k');
    await dPage.waitForSelector('input[aria-label="Search commands and pages"]', { timeout: 5000 });
    await dPage.fill('input[aria-label="Search commands and pages"]', 'Reminders');
    await dPage.keyboard.press('Enter');
    await dPage.waitForTimeout(250);
    if (!dPage.url().endsWith('#/schedule/reminders')) {
      throw new Error(`Expected Command Palette to jump to #/schedule/reminders, got ${dPage.url()}`);
    }

    await desktopCtx.close();

    if (errors.length > 0) {
      throw new Error(`Uncaught runtime page errors:\n${errors.join('\n')}`);
    }

    console.log('Playwright E2E passed:', {
      scrollY: scrollMetrics.scrollY,
      hydrationMlAfterQuickAdd: hydrationMl,
      fontFamily: scrollMetrics.fontFamily
    });
  } finally {
    if (browser) await browser.close();
    if (process.platform === 'win32' && server.pid) {
      try {
        execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' });
      } catch {
        server.kill();
      }
    } else {
      server.kill('SIGTERM');
    }
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
