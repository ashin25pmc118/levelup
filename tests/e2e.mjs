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

    const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await phoneCtx.newPage();
    const errors = [];
    const failedReqs = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('requestfailed', req => failedReqs.push(`${req.url()} (${req.failure()?.errorText})`));

    // 1. Opens directly on Today tab (two tabs: Today, Settings)
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1:has-text("Your day is clear")', { timeout: 10000 });

    const navCount = await page.locator('nav[aria-label="Mobile navigation"] button').count();
    if (navCount !== 2) {
      throw new Error(`Expected 2 mobile nav tabs, got ${navCount}`);
    }

    const todayOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    if (todayOverflow) throw new Error('Horizontal overflow on Today page');

    // 2. Add tasks — verify time starts empty
    await page.getByRole('button', { name: 'Add' }).click();
    const initialTime = await page.inputValue('input[id="new-task-time"]');
    if (initialTime !== '') {
      throw new Error(`Expected empty default task time, got "${initialTime}"`);
    }

    await page.fill('input[aria-label="Task name"]', 'Morning walk');
    await page.fill('input[id="new-task-time"]', '07:30');
    await page.getByRole('button', { name: 'Save task' }).click();

    await page.waitForSelector('section[aria-label="Next task"] h1:has-text("Morning walk")', {
      timeout: 5000
    });

    // Add a second task with no time
    await page.getByRole('button', { name: 'Add' }).click();
    await page.fill('input[aria-label="Task name"]', 'Pack bag');
    await page.getByRole('button', { name: 'Save task' }).click();
    await page.waitForSelector('text=Remaining (1)', { timeout: 5000 });

    // 3. Edit screen: Escape closes, Skip today works, Delete + Undo works
    await page.getByRole('button', { name: 'Edit Pack bag' }).click();
    await page.waitForSelector('div[role="dialog"][aria-label="Edit task"]', { timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('div[role="dialog"][aria-label="Edit task"]', {
      state: 'detached',
      timeout: 5000
    });

    await page.getByRole('button', { name: 'Edit Pack bag' }).click();
    await page.getByRole('button', { name: 'Skip today' }).click();
    await page.waitForSelector('text=Skipped (1)', { timeout: 5000 });

    await page.getByRole('button', { name: 'Edit Pack bag' }).click();
    await page.getByRole('button', { name: 'Unskip today' }).click();
    await page.waitForSelector('text=Remaining (1)', { timeout: 5000 });

    await page.getByRole('button', { name: 'Edit Pack bag' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.waitForSelector('button:has-text("Undo")', { timeout: 5000 });
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.waitForSelector('text=Remaining (1)', { timeout: 5000 });

    // 4. Tomorrow preview tab + Today tab + Morning check
    await page.getByRole('tab', { name: 'Tomorrow' }).click();
    await page.waitForSelector('section[aria-label="Tomorrow preview"]', { timeout: 5000 });
    await page.getByRole('tab', { name: 'Today' }).click();

    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await page.waitForSelector('section[aria-label="Next task"] h1:has-text("Pack bag")', {
      timeout: 5000
    });

    await page.getByRole('button', { name: 'Yes', exact: true }).click();
    await page.waitForSelector('text=1 of 7 days on time', { timeout: 5000 });

    // 5. Settings tab: wake time, alarm note, last backup badge, import confirmation warning
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page.waitForSelector('h1:has-text("Settings")', { timeout: 5000 });
    await page.waitForSelector('text=Never backed up', { timeout: 5000 });
    await page.waitForSelector('text=cannot ring when your phone is locked', { timeout: 5000 });
    await page.fill('input[aria-label="Wake time"]', '06:45');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export' }).click()
    ]);
    if (!download.suggestedFilename().startsWith('wakesharp-backup-')) {
      throw new Error(`Unexpected backup filename: ${download.suggestedFilename()}`);
    }
    await page.waitForSelector('text=Last backup: Today', { timeout: 5000 });

    const sampleBackup = JSON.stringify({
      app: 'WakeSharp',
      version: 3,
      wakeTime: '07:15',
      tasks: [{ id: 'imp1', title: 'Imported task', time: '08:00', repeat: 'daily', lastDoneDate: null, skippedDate: null, createdAt: new Date().toISOString() }]
    });
    await page.setInputFiles('input[type="file"]', {
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(sampleBackup, 'utf-8')
    });
    await page.waitForSelector('div[role="alertdialog"][aria-label="Confirm backup import"]', {
      timeout: 5000
    });
    await page.getByRole('button', { name: 'Cancel' }).click();

    const settingsOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    if (settingsOverflow) throw new Error('Horizontal overflow on Settings page');

    // 6. Wait for SW activation, then test offline reload + persistence
    await page.getByRole('button', { name: 'Today' }).first().click();
    await page.waitForSelector('text=Pack bag', { timeout: 5000 });

    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise(resolve => {
          navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
          setTimeout(resolve, 2000);
        });
      }
      return Boolean(reg.active);
    });
    if (!swReady) throw new Error('Service Worker did not activate');

    await phoneCtx.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('section[aria-label="Next task"] h1:has-text("Pack bag")', {
        timeout: 10000
      });
    } catch (err) {
      const diag = await page.evaluate(async () => {
        const cacheNames = await caches.keys();
        const cachedUrls = [];
        for (const name of cacheNames) {
          const c = await caches.open(name);
          const keys = await c.keys();
          cachedUrls.push(...keys.map(k => k.url));
        }
        return {
          url: location.href,
          controller: Boolean(navigator.serviceWorker.controller),
          text: document.body?.innerText?.slice(0, 300),
          cachedUrls
        };
      }).catch(() => ({}));
      throw new Error(
        `Offline reload check failed: ${err.message} | failedReqs=${JSON.stringify(failedReqs)} | errors=${JSON.stringify(errors)} | diag=${JSON.stringify(diag)}`
      );
    }
    await page.waitForSelector('text=1 of 7 days on time', { timeout: 5000 });

    await phoneCtx.close();

    if (errors.length > 0) {
      throw new Error(`Uncaught runtime page errors:\n${errors.join('\n')}`);
    }

    console.log('Phone E2E + offline test passed cleanly!');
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
