const { customerCookie } = require('./e2e/session.cjs');

const baseUrl = process.env.LHCI_BASE_URL ?? 'http://127.0.0.1:3001';

module.exports = {
  ci: {
    collect: {
      startServerCommand: 'node e2e/start-servers.cjs',
      startServerReadyPattern: 'Ready (in|on)',
      startServerReadyTimeout: 120000,
      url: [`${baseUrl}/en/discovery`, `${baseUrl}/en/cart`, `${baseUrl}/en/checkout`],
      settings: {
        throttlingMethod: 'simulate',
        throttling: { rttMs: 300, throughputKbps: 700, cpuSlowdownMultiplier: 4 },
        formFactor: 'mobile',
        screenEmulation: { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false },
        extraHeaders: { cookie: customerCookie() },
      },
    },
    assert: {
      assertions: {
        interactive: ['error', { maxNumericValue: 3000 }],
        'categories:performance': ['warn', { minScore: 0.6 }],
        'categories:accessibility': ['error', { minScore: 0.8 }],
        'categories:best-practices': ['warn', { minScore: 0.8 }],
        'categories:seo': 'off',
        'resource-summary:script:size': ['warn', { maxNumericValue: 1300000 }],
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: '.lighthouseci-order',
    },
  },
};
