const { spawn } = require('node:child_process');
const path = require('node:path');

const mode = process.env.WEB_MODE === 'development' ? 'development' : 'production';
const port = Number(process.env.WEB_PORT ?? 3001);
const apiPort = Number(process.env.WEB_API_PORT ?? 4101);
const apiBaseUrl = `http://127.0.0.1:${apiPort}/api/v1`;
const children = [];

function launch(command, args, env) {
  const child = spawn(command, args, {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.pipe(process.stdout);
  child.stderr.pipe(process.stderr);
  children.push(child);
  return child;
}

launch(process.execPath, [path.join(__dirname, 'mock-api.cjs'), String(apiPort)], {
  WEB_API_PORT: String(apiPort),
});

launch(process.execPath, [require.resolve('next/dist/bin/next'), mode === 'production' ? 'start' : 'dev', '--port', String(port)], {
  API_BASE_URL: apiBaseUrl,
  NEXT_TELEMETRY_DISABLED: '1',
  NODE_ENV: mode,
});

function stopAll() {
  for (const child of children) {
    if (child.killed || child.exitCode !== null) continue;
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }
}

process.on('SIGINT', () => {
  stopAll();
  process.exit(0);
});

process.on('SIGTERM', () => {
  stopAll();
  process.exit(0);
});
