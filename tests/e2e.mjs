import { execSync, spawn } from 'child_process';
import fs from 'fs';
import { chromium } from 'playwright';

const PREVIEW_PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;

function getBrowserExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_EXECUTABLE_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome'
  ].filter(Boolean);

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
  const isWin = process.platform === 'win32';
  const server = spawn(
    isWin ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { stdio: 'pipe', shell: isWin }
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
    page.on('pageerror', err => errors.push(err.message));

    // 1. Home page on phone
    await page.goto(`${BASE_URL}/#/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1', { timeout: 10000 });
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    if (homeOverflow) throw new Error('Horizontal overflow on Home page');

    // Click main CTA "Try a task"
    await page.getByRole('button', { name: 'Try a task' }).first().click();
    await page.waitForSelector('text=Question 1 of 3', { timeout: 5000 });

    // Switch to Memory tab and start
    await page.getByRole('tab', { name: 'Memory' }).click();
    await page.getByRole('button', { name: 'Start memory' }).click();
    await page.waitForSelector('text=Watch carefully...', { timeout: 5000 });

    // 2. My Day: add task, edit, tick off, set wake time, reload to verify persistence
    await page.getByRole('button', { name: 'My Day' }).first().click();
    await page.waitForSelector('h1:has-text("My Day")', { timeout: 5000 });

    await page.fill('input[aria-label="Wake time"]', '07:00');
    await page.getByRole('button', { name: 'Add task' }).click();
    await page.fill('input[aria-label="Task name"]', 'Morning walk');
    await page.fill('input[id="new-task-time"]', '07:30');
    await page.getByRole('button', { name: 'Save task' }).click();
    await page.waitForSelector('text=Morning walk', { timeout: 5000 });

    // Tick off
    await page.getByRole('button', { name: 'Tick off Morning walk' }).click();

    // Reload browser and confirm task + wake time are still there
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('text=Morning walk', { timeout: 5000 });
    const wakeVal = await page.inputValue('input[aria-label="Wake time"]');
    if (wakeVal !== '07:00') {
      throw new Error(`Expected persisted wake time 07:00, got ${wakeVal}`);
    }

    // 3. Help and Privacy pages
    await page.getByRole('button', { name: 'Help' }).first().click();
    await page.waitForSelector('text=Android app setup (coming soon)', { timeout: 5000 });
    await page.getByRole('button', { name: 'Privacy' }).first().click();
    await page.waitForSelector('text=No camera or photos', { timeout: 5000 });

    const finalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    if (finalOverflow) throw new Error('Horizontal overflow detected on Privacy page');

    await phoneCtx.close();

    if (errors.length > 0) {
      throw new Error(`Uncaught runtime page errors:\n${errors.join('\n')}`);
    }

    console.log('Phone E2E passed cleanly!');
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
