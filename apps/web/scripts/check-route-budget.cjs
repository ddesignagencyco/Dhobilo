const { spawn } = require('node:child_process');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { customerCookie } = require('../e2e/session.cjs');

const budgetKb = Number(process.env.ROUTE_JS_BUDGET_KB ?? 280);
const budgetBytes = budgetKb * 1024;
const baseUrl = process.env.BUDGET_BASE_URL ?? `http://127.0.0.1:${process.env.WEB_PORT ?? 3001}`;
const routes = ['/en/discovery', '/en/cart', '/en/checkout'];
const assetPattern = /<(?:script|link)\b[^>]*?(?:src|href)="(\/_next\/static\/[^"]+\.js)"[^>]*>/g;
const assetUrlPattern = /(?:src|href)="(\/_next\/static\/[^"]+\.js)"/;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer(timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/en/login`);
      if (response.status < 500) return;
    } catch {
      await sleep(500);
    }
  }
  throw new Error(`Web server did not become ready at ${baseUrl}`);
}

function stopServer(server) {
  if (!server || server.killed || server.exitCode !== null) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { stdio: 'ignore' });
  } else {
    server.kill('SIGTERM');
  }
}

async function jsBytesForRoute(route) {
  const response = await fetch(`${baseUrl}${route}`, { headers: { cookie: customerCookie() } });
  if (!response.ok) throw new Error(`${route} returned HTTP ${response.status}`);

  const html = await response.text();
  const scripts = new Set(
    Array.from(html.matchAll(assetPattern), (match) => match[0])
      .filter((tag) => !/\bnomodule\b/.test(tag))
      .map((tag) => assetUrlPattern.exec(tag)?.[1])
      .filter(Boolean),
  );
  let total = 0;
  const chunks = [];

  for (const src of scripts) {
    const asset = await fetch(`${baseUrl}${src}`);
    if (!asset.ok) throw new Error(`${src} returned HTTP ${asset.status}`);
    const gz = gzipSync(Buffer.from(await asset.arrayBuffer()), { level: 9 }).length;
    total += gz;
    chunks.push({ src, gz });
  }

  return { total, chunks: chunks.sort((a, b) => b.gz - a.gz) };
}

async function main() {
  const server = process.env.BUDGET_EXTERNAL === '1'
    ? null
    : spawn(process.execPath, [path.join(__dirname, '..', 'e2e', 'start-servers.cjs')], {
        env: { ...process.env, WEB_MODE: 'production' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

  if (server) {
    server.stdout.pipe(process.stdout);
    server.stderr.pipe(process.stderr);
  }

  try {
    await waitForServer();

    let failed = false;
    console.log(`Route JS budget: ${budgetKb} KB gzipped per route\n`);

    for (const route of routes) {
      const { total, chunks } = await jsBytesForRoute(route);
      const passed = total <= budgetBytes;
      if (!passed) failed = true;

      console.log(`${passed ? 'PASS' : 'FAIL'}  ${route.padEnd(20)} ${(total / 1024).toFixed(1).padStart(7)} KB gz`);
      for (const chunk of chunks.slice(0, Number(process.env.BUDGET_CHUNKS ?? 3))) {
        console.log(`        ${chunk.src.padEnd(60)} ${(chunk.gz / 1024).toFixed(1).padStart(7)} KB gz`);
      }
    }

    if (failed) {
      console.error(`\nOne or more routes exceed the ${budgetKb} KB gzipped JavaScript budget.`);
      process.exitCode = 1;
    }
  } finally {
    stopServer(server);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
